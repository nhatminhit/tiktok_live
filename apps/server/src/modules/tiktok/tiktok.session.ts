import { CookieJar } from 'tough-cookie';
import { logger } from '../../utils/logger';
import * as fs from 'fs';
import * as path from 'path';

const log = logger.create('TikTokSession');

const SESSION_DIR = process.env.SESSION_DIR || path.join(process.cwd(), 'sessions');
const SESSION_FILE = path.join(SESSION_DIR, 'tiktok-sessions.json');

/**
 * Represents a TikTok user session with cookies and metadata
 */
export interface TikTokUserSession {
  username: string;
  cookies: Record<string, string>;
  userAgent: string;
  createdAt: number;
  lastUsedAt: number;
  expiresAt?: number;
}

/**
 * Session manager for TikTok live connections
 * Handles cookie persistence, session expiration, and user agent management
 */
export class TikTokSessionManager {
  private sessions: Map<string, TikTokUserSession> = new Map();
  private cookieJars: Map<string, CookieJar> = new Map();

  constructor() {
    this.ensureSessionDir();
    this.loadSessions();
  }

  /**
   * Ensure the session directory exists
   */
  private ensureSessionDir(): void {
    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
      log.info(`Created session directory: ${SESSION_DIR}`);
    }
  }

  /**
   * Load sessions from disk
   */
  private loadSessions(): void {
    try {
      if (fs.existsSync(SESSION_FILE)) {
        const data = fs.readFileSync(SESSION_FILE, 'utf-8');
        const sessions: TikTokUserSession[] = JSON.parse(data);

        for (const session of sessions) {
          // Check if session is expired
          if (session.expiresAt && session.expiresAt < Date.now()) {
            log.info(`Session for @${session.username} expired, skipping`);
            continue;
          }

          this.sessions.set(session.username, session);
          this.cookieJars.set(session.username, this.createCookieJar(session.cookies));
        }

        log.info(`Loaded ${this.sessions.size} valid sessions from disk`);
      }
    } catch (err) {
      log.warn('Failed to load sessions from disk', err);
    }
  }

  /**
   * Save sessions to disk
   */
  private saveSessions(): void {
    try {
      const sessions = Array.from(this.sessions.values());
      fs.writeFileSync(SESSION_FILE, JSON.stringify(sessions, null, 2));
      log.debug(`Saved ${sessions.length} sessions to disk`);
    } catch (err) {
      log.error('Failed to save sessions to disk', err);
    }
  }

  /**
   * Create a CookieJar from cookie object
   */
  private createCookieJar(cookies: Record<string, string>): CookieJar {
    const jar = new CookieJar();
    for (const [name, value] of Object.entries(cookies)) {
      try {
        jar.setCookieSync(`${name}=${value}`, 'https://www.tiktok.com');
      } catch {
        // Ignore invalid cookies
      }
    }
    return jar;
  }

  /**
   * Get or create a session for a username
   */
  getSession(username: string): TikTokUserSession | null {
    return this.sessions.get(username) || null;
  }

  /**
   * Get the CookieJar for a username
   */
  getCookieJar(username: string): CookieJar | null {
    return this.cookieJars.get(username) || null;
  }

  /**
   * Create a new session from browser cookies
   */
  async createSessionFromBrowser(
    username: string,
    cookies: Array<{ name: string; value: string; domain?: string; path?: string; expires?: number; httpOnly?: boolean; secure?: boolean }>,
    userAgent: string
  ): Promise<TikTokUserSession> {
    const cookieObj: Record<string, string> = {};
    for (const cookie of cookies) {
      cookieObj[cookie.name] = cookie.value;
    }

    const session: TikTokUserSession = {
      username,
      cookies: cookieObj,
      userAgent,
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
      // Default session expiry: 7 days
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };

    this.sessions.set(username, session);
    this.cookieJars.set(username, this.createCookieJar(cookieObj));
    this.saveSessions();

    log.info(`Created new session for @${username}`);
    return session;
  }

  /**
   * Update an existing session with new cookies
   */
  async updateSession(
    username: string,
    cookies: Array<{ name: string; value: string; domain?: string; path?: string; expires?: number; httpOnly?: boolean; secure?: boolean }>
  ): Promise<TikTokUserSession | null> {
    const session = this.sessions.get(username);
    if (!session) {
      log.warn(`No session found for @${username} to update`);
      return null;
    }

    const cookieObj: Record<string, string> = {};
    for (const cookie of cookies) {
      cookieObj[cookie.name] = cookie.value;
    }

    session.cookies = cookieObj;
    session.lastUsedAt = Date.now();
    // Extend expiry by 7 days from last use
    session.expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;

    this.cookieJars.set(username, this.createCookieJar(cookieObj));
    this.saveSessions();

    log.info(`Updated session for @${username}`);
    return session;
  }

  /**
   * Delete a session
   */
  async deleteSession(username: string): Promise<void> {
    this.sessions.delete(username);
    this.cookieJars.delete(username);
    this.saveSessions();
    log.info(`Deleted session for @${username}`);
  }

  /**
   * Get all active sessions
   */
  getAllSessions(): TikTokUserSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions(): number {
    const now = Date.now();
    let removed = 0;

    for (const [username, session] of this.sessions.entries()) {
      if (session.expiresAt && session.expiresAt < now) {
        this.sessions.delete(username);
        this.cookieJars.delete(username);
        removed++;
        log.info(`Removed expired session for @${username}`);
      }
    }

    if (removed > 0) {
      this.saveSessions();
    }

    return removed;
  }

  /**
   * Get session statistics
   */
  getStats(): { total: number; active: number; expired: number } {
    const now = Date.now();
    let active = 0;
    let expired = 0;

    for (const session of this.sessions.values()) {
      if (session.expiresAt && session.expiresAt < now) {
        expired++;
      } else {
        active++;
      }
    }

    return {
      total: this.sessions.size,
      active,
      expired,
    };
  }
}

/**
 * Singleton instance
 */
export const sessionManager = new TikTokSessionManager();

/**
 * Generate realistic headers for TikTok requests
 */
export function generateTikTokHeaders(userAgent?: string): Record<string, string> {
  return {
    'User-Agent': userAgent || TIKTOK_USER_AGENT,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'Accept-Language': 'en-US,en;q=0.9,vi;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    'Sec-Ch-Ua': '"Google Chrome";v="125", "Chromium";v="125", "Not.A/Brand";v="24"',
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"Windows"',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-User': '?1',
    'Upgrade-Insecure-Requests': '1',
    'Referer': 'https://www.tiktok.com/',
  };
}

/**
 * Generate realistic headers for WebSocket connection
 */
export function generateWebSocketHeaders(userAgent?: string): Record<string, string> {
  return {
    'User-Agent': userAgent || TIKTOK_USER_AGENT,
    'Origin': 'https://www.tiktok.com',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    'Sec-WebSocket-Version': '13',
  };
}

/**
 * Default TikTok user agent
 */
export const TIKTOK_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

/**
 * Get cookies as header string for HTTP requests
 */
export function getCookieHeader(username: string): string | null {
  const jar = sessionManager.getCookieJar(username);
  if (!jar) return null;

  try {
    const cookies = jar.getCookiesSync('https://www.tiktok.com');
    if (cookies.length === 0) return null;

    return cookies.map(c => `${c.key}=${c.value}`).join('; ');
  } catch {
    return null;
  }
}