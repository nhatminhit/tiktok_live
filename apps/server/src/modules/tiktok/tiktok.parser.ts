import { TikTokRoomInfo } from './tiktok.types';
import { logger } from '../../utils/logger';
import { getCookieHeader } from './tiktok.session';

const log = logger.create('TikTokParser');

const TIKTOK_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ==================== CIRCUIT BREAKER ====================

type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime = 0;

  constructor(
    private failureThreshold = 5,
    private resetTimeout = 60000,
    private halfOpenMaxAttempts = 2
  ) {}

  canExecute(): boolean {
    if (this.state === 'CLOSED') return true;
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime >= this.resetTimeout) {
        this.state = 'HALF_OPEN';
        this.successCount = 0;
        return true;
      }
      return false;
    }
    return this.successCount < this.halfOpenMaxAttempts;
  }

  recordSuccess(): void {
    if (this.state === 'HALF_OPEN') {
      this.successCount++;
      if (this.successCount >= this.halfOpenMaxAttempts) {
        this.state = 'CLOSED';
        this.failureCount = 0;
        this.successCount = 0;
      }
    } else {
      this.failureCount = 0;
    }
  }

  recordFailure(): void {
    if (this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.lastFailureTime = Date.now();
      this.successCount = 0;
      return;
    }
    this.failureCount++;
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
      this.lastFailureTime = Date.now();
    }
  }

  getState(): CircuitState {
    return this.state;
  }
}

const httpCircuitBreaker = new CircuitBreaker();

// ==================== HTTP FETCH WITH RETRY ====================

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
  if (!httpCircuitBreaker.canExecute()) {
    throw new Error('Circuit breaker is OPEN for HTTP requests');
  }

  let lastError: Error | undefined;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 30000;
        log.warn(`HTTP 429 rate-limited, waiting ${waitMs}ms before retry`);
        await sleep(waitMs);
        httpCircuitBreaker.recordFailure();
        continue;
      }

      if (response.status >= 500) {
        httpCircuitBreaker.recordFailure();
        lastError = new Error(`HTTP ${response.status}`);
        if (attempt < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 500, 30000);
          log.warn(`HTTP ${response.status}, retrying in ${Math.round(delay)}ms`);
          await sleep(delay);
          continue;
        }
        throw lastError;
      }

      if (response.status >= 400) {
        throw new Error(`HTTP ${response.status} (not retryable)`);
      }

      httpCircuitBreaker.recordSuccess();
      return response;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('HTTP 4')) throw err;
      httpCircuitBreaker.recordFailure();
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 500, 30000);
        log.warn(`Network error, retrying in ${Math.round(delay)}ms`);
        await sleep(delay);
      }
    }
  }
  throw lastError ?? new Error('fetchWithRetry: all retries exhausted');
}

// ==================== HTTP FETCH ROOM INFO ====================

export async function fetchRoomInfo(username: string): Promise<TikTokRoomInfo> {
  const url = `https://www.tiktok.com/@${username}/live`;

  if (!httpCircuitBreaker.canExecute()) {
    log.warn(`HTTP circuit breaker OPEN for @${username}, skipping fetch`);
    return emptyRoom(username, 'error');
  }

  try {
    const cookieHeader = getCookieHeader(username);
    const headers: Record<string, string> = {
      'User-Agent': TIKTOK_USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      Referer: 'https://www.tiktok.com/',
    };
    if (cookieHeader) headers['Cookie'] = cookieHeader;

    const response = await fetchWithRetry(url, { headers, redirect: 'follow' });
    const html = await response.text();
    const parsed = parseRoomFromHTML(html, username);
    return validateRoomInfo(parsed) ?? emptyRoom(username, 'error');
  } catch (err) {
    log.error(`Failed to fetch room for @${username}`, err);
    return emptyRoom(username, 'error');
  }
}

// ==================== HTML PARSING ====================

function parseRoomFromHTML(html: string, username: string): TikTokRoomInfo {
  try {
    if (!html || typeof html !== 'string') {
      return emptyRoom(username, 'error');
    }

    const sigiMatch = html.match(/<script\s+id="SIGI_STATE"[^>]*>(.*?)<\/script>/s);
    const universalMatch = html.match(
      /<script\s+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s
    );

    if (sigiMatch) {
      try {
        const parsed = JSON.parse(sigiMatch[1]);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const sigiResult = extractFromSigiState(parsed, username);
          if (sigiResult) return sigiResult;
        }
      } catch { log.debug('Failed to parse SIGI_STATE'); }
    }

    if (universalMatch) {
      try {
        const parsed = JSON.parse(universalMatch[1]);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const userData = extractUserData(parsed, username);
          if (userData) return extractRoomInfo(parsed, userData);
        }
      } catch { log.debug('Failed to parse __UNIVERSAL_DATA_FOR_REHYDRATION__'); }
    }

    const roomIdMatch = html.match(/"roomId"\s*:\s*"(\d+)"/);
    if (roomIdMatch) {
      return { roomId: roomIdMatch[1], title: '', status: 'ended', viewerCount: 0, author: { id: '', uniqueId: username, nickname: username, avatarUrl: '' } };
    }

    return emptyRoom(username, 'not_found');
  } catch (err) {
    log.error(`parseRoomFromHTML failed for @${username}`, err);
    return emptyRoom(username, 'error');
  }
}

function extractFromSigiState(sigi: Record<string, unknown>, _username: string): TikTokRoomInfo | null {
  const liveRoom = sigi['LiveRoom'] as Record<string, unknown> | undefined;
  if (!liveRoom || typeof liveRoom !== 'object') return null;

  const userInfo = liveRoom['liveRoomUserInfo'] as Record<string, unknown> | undefined;
  if (!userInfo || typeof userInfo !== 'object') return null;

  const user = userInfo['user'] as Record<string, unknown> | undefined;
  const liveRoomData = userInfo['liveRoom'] as Record<string, unknown> | undefined;
  if (!user || typeof user !== 'object') return null;

  const roomId = safeString(user['roomId'] || '');
  if (!roomId) return null;

  let title = '';
  let viewerCount = 0;
  let roomStatus = 0;

  if (liveRoomData && typeof liveRoomData === 'object') {
    title = safeString(liveRoomData['title'] || '');
    const parsedStatus = Number(liveRoomData['status']);
    roomStatus = Number.isFinite(parsedStatus) ? parsedStatus : 0;
    const roomStats = liveRoomData['liveRoomStats'] as Record<string, unknown> | undefined;
    if (roomStats && typeof roomStats === 'object') {
      const viewerVal = Number(roomStats['userCountStr'] || roomStats['userCount'] || 0);
      viewerCount = Number.isFinite(viewerVal) && viewerVal >= 0 ? viewerVal : 0;
    }
  }

  const liveRoomStatus = liveRoom['liveRoomStatus'];
  if (typeof liveRoomStatus === 'number') roomStatus = liveRoomStatus;

  const isLive = roomStatus === 2;

  return {
    roomId,
    title,
    status: isLive ? 'live' : 'ended',
    viewerCount,
    author: {
      id: safeString(user['id'] || ''),
      uniqueId: safeString(user['uniqueId'] || ''),
      nickname: safeString(user['nickname'] || ''),
      avatarUrl: safeString(user['avatarLarger'] || user['avatarMedium'] || user['avatarThumb'] || ''),
    },
  };
}

function extractUserData(data: Record<string, unknown>, username: string): Record<string, unknown> | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

  const paths = [
    ['__DEFAULT_SCOPE__', 'webapp.user-detail', 'userInfo'],
    ['__DEFAULT_SCOPE__', 'webapp.live-detail', 'user'],
    ['UserModule', 'users', username],
  ];

  for (const path of paths) {
    let current: unknown = data;
    let valid = true;
    for (const key of path) {
      if (current && typeof current === 'object' && !Array.isArray(current) && Object.prototype.hasOwnProperty.call(current, key)) {
        current = (current as Record<string, unknown>)[key];
      } else {
        valid = false;
        break;
      }
    }
    if (valid && current && typeof current === 'object' && !Array.isArray(current)) {
      return current as Record<string, unknown>;
    }
  }
  return null;
}

function safeString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  try { return String(value); } catch { return ''; }
}

function extractRoomInfo(fullData: Record<string, unknown>, userData: Record<string, unknown>): TikTokRoomInfo {
  if (!fullData || typeof fullData !== 'object' || Array.isArray(fullData)) return emptyRoom('', 'error');
  if (!userData || typeof userData !== 'object' || Array.isArray(userData)) return emptyRoom('', 'error');

  const user = userData as Record<string, unknown>;
  const sigiUser = (user['user'] as Record<string, unknown>) || user;

  const id = safeString(sigiUser['id'] || user['id'] || '');
  const uniqueId = safeString(sigiUser['uniqueId'] || user['uniqueId'] || '');
  const nickname = safeString(sigiUser['nickname'] || user['nickname'] || '');
  const avatar = safeString(sigiUser['avatarLurl'] || sigiUser['avatarMedium'] || sigiUser['avatarThumb'] || '');

  let isLive = false;
  let roomId: string | null = null;
  let viewerCount = 0;
  let title = '';

  const liveDetail = findNested(fullData, ['__DEFAULT_SCOPE__', 'webapp.live-detail']);
  if (liveDetail && typeof liveDetail === 'object' && !Array.isArray(liveDetail)) {
    const ld = liveDetail as Record<string, unknown>;
    const room = (ld['room'] as Record<string, unknown>) || {};
    roomId = room['id'] != null ? String(room['id']) : null;
    title = room['title'] != null ? String(room['title']) : '';
    const parsedViewer = Number(room['userCount']);
    viewerCount = Number.isFinite(parsedViewer) && parsedViewer >= 0 ? parsedViewer : 0;
    const statusStr = Number(room['status']);
    isLive = Number.isFinite(statusStr) && statusStr === 2;
  }

  if (!roomId) {
    try {
      const roomMatch = JSON.stringify(fullData).match(/"roomId"\s*:\s*"(\d+)"/);
      if (roomMatch) roomId = roomMatch[1];
    } catch {}
  }

  return { roomId, title, status: isLive ? 'live' : roomId ? 'ended' : 'not_found', viewerCount, author: { id, uniqueId, nickname, avatarUrl: avatar } };
}

function findNested(obj: Record<string, unknown>, path: string[]): unknown {
  let current: unknown = obj;
  for (const key of path) {
    if (current && typeof current === 'object' && key in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[key];
    } else {
      return undefined;
    }
  }
  return current;
}

function emptyRoom(username: string, status: TikTokRoomInfo['status']): TikTokRoomInfo {
  return { roomId: null, title: '', status, viewerCount: 0, author: null };
}

// ==================== VALIDATION ====================

const VALID_STATUSES: ReadonlySet<string> = new Set(['live', 'ended', 'not_found', 'error']);

export function validateRoomInfo(input: unknown): TikTokRoomInfo | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const obj = input as Record<string, unknown>;

  if (obj.roomId != null && typeof obj.roomId !== 'string') return null;
  if (typeof obj.status !== 'string' || !VALID_STATUSES.has(obj.status)) return null;
  if (typeof obj.viewerCount !== 'number' || !Number.isFinite(obj.viewerCount) || obj.viewerCount < 0) return null;
  if (obj.title != null && typeof obj.title !== 'string') return null;

  if (obj.author != null) {
    if (typeof obj.author !== 'object' || Array.isArray(obj.author)) return null;
    const author = obj.author as Record<string, unknown>;
    for (const field of ['id', 'uniqueId', 'nickname', 'avatarUrl'] as const) {
      if (typeof author[field] !== 'string') return null;
    }
  }

  return {
    roomId: (obj.roomId as string) ?? null,
    title: (obj.title as string) ?? '',
    status: obj.status as TikTokRoomInfo['status'],
    viewerCount: obj.viewerCount as number,
    author: obj.author as TikTokRoomInfo['author'],
  };
}

// ==================== RATE LIMIT STATUS ====================

export function getRateLimitStatus(): { httpCircuitState: CircuitState } {
  return {
    httpCircuitState: httpCircuitBreaker.getState(),
  };
}
