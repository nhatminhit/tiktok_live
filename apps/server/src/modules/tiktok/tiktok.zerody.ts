/**
 * zerody.one TikTok Chat Reader — Socket.IO client.
 *
 * Flow:
 *   1. User solves reCAPTCHA on https://tiktok-chat-reader.zerody.one/
 *   2. User copies the reCAPTCHA response token (or bypass token)
 *   3. Pastes into dashboard → server calls createZerodyConnection()
 *   4. Server connects to zerody.one Socket.IO, emits setUniqueId with token
 *   5. On tiktokConnected → returns live socket + roomInfo
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const socketIo = require('socket.io-client');

import { logger } from '../../utils/logger';

const log = logger.create('Zerody');

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ZERODY_URL = 'https://tiktok-chat-reader.zerody.one';

const CONNECTION_TIMEOUT_MS = 20_000;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ZerodySuccess {
  socket: any;           // socket.io-client Socket — caller attaches event listeners
  roomInfo: {
    id: string | null;
    title: string;
    userCount: number;
    author: Record<string, unknown> | null;
    [key: string]: unknown;
  };
}

export interface ZerodyCaptchaRequired {
  error: 'captcha_required';
}

export type ZerodyResult = ZerodySuccess | ZerodyCaptchaRequired;

// ---------------------------------------------------------------------------
// createZerodyConnection
// ---------------------------------------------------------------------------

/**
 * Connect to zerody.one TikTok Chat Reader backend via Socket.IO.
 *
 * @param username   - TikTok username (without @)
 * @param recaptchaToken - reCAPTCHA v2 response token obtained from the frontend.
 *                         Pass `null` when zerody.one has reCAPTCHA disabled.
 * @returns `{ socket, roomInfo }` on success, or `{ error: 'captcha_required' }`
 *          if the token is invalid / missing.
 *
 * The returned socket is already connected and joined to the TikTok room.
 * Caller should attach listeners for `chat`, `gift`, `like`, `follow`, `roomUser`,
 * `streamEnd`, `member`, etc. — all events are forwarded by the zerody.one server.
 *
 * Caller MUST call `socket.disconnect()` when done.
 */
export function createZerodyConnection(
  username: string,
  recaptchaToken: string | null,
): Promise<ZerodyResult> {
  return new Promise((resolve) => {
    log.info(`Connecting to @${username} via zerody.one`);

    // ------------------------------------------------------------------
    // 1. Create Socket.IO connection (websocket only, no long-polling)
    // ------------------------------------------------------------------
    const socket = socketIo(ZERODY_URL, {
      transports: ['websocket'],
      reconnection: false,
      timeout: CONNECTION_TIMEOUT_MS,
    });

    // ------------------------------------------------------------------
    // 2. Timeout guard — if nothing happens in 20 s, abort
    // ------------------------------------------------------------------
    const timer = setTimeout(() => {
      log.warn(`Connection timed out for @${username} after ${CONNECTION_TIMEOUT_MS}ms`);
      socket.removeAllListeners();
      socket.disconnect();
      resolve({ error: 'captcha_required' }); // ambiguous, but safest fallback
    }, CONNECTION_TIMEOUT_MS);

    const clearTimeoutAndRemoveListeners = () => {
      clearTimeout(timer);
      socket.removeAllListeners();
    };

    // ------------------------------------------------------------------
    // 3. On TCP/WebSocket connect → emit setUniqueId to join TikTok room
    // ------------------------------------------------------------------
    socket.on('connect', () => {
      log.info(`Socket connected to ${ZERODY_URL}, requesting @${username}`);

      const options: Record<string, unknown> = {
        enableExtendedGiftInfo: true,
      };

      // reCAPTCHA token — zerody.one verifies this server-side via Google API.
      // If RECAPTCHA_SECRET_KEY is not set on zerody, the field is simply ignored.
      if (recaptchaToken) {
        options.recaptchaToken = recaptchaToken;
      }

      // zerody.one expects: emit('setUniqueId', uniqueId, options)
      socket.emit('setUniqueId', username, options);
    });

    // ------------------------------------------------------------------
    // 4. tiktokConnected → success — return the live socket + room metadata
    // ------------------------------------------------------------------
    socket.on('tiktokConnected', (state: any) => {
      clearTimeoutAndRemoveListeners();
      const roomInfo = state?.roomInfo ?? state;
      log.info(`TikTok connected for @${username}`, {
        roomId: roomInfo?.id ?? 'unknown',
        title: roomInfo?.title ?? '',
      });
      resolve({ socket, roomInfo });
    });

    // ------------------------------------------------------------------
    // 5. tiktokDisconnected → determine if it's a captcha issue
    // ------------------------------------------------------------------
    socket.on('tiktokDisconnected', (reason: string) => {
      clearTimeoutAndRemoveListeners();
      socket.disconnect();

      log.warn(`tiktokDisconnected for @${username}: ${reason}`);

      if (reason && reason.toLowerCase().includes('recaptcha')) {
        resolve({ error: 'captcha_required' });
      } else {
        // Non-captcha disconnect (user not live, invalid username, etc.)
        // Resolve as captcha_required so the frontend shows a meaningful hint;
        // alternatively we could introduce a separate error union member.
        resolve({ error: 'captcha_required' });
      }
    });

    // ------------------------------------------------------------------
    // 6. Transport-level errors → abort
    // ------------------------------------------------------------------
    socket.on('connect_error', (err: Error) => {
      clearTimeoutAndRemoveListeners();
      log.error(`connect_error for @${username}: ${err.message}`);
      socket.disconnect();
      resolve({ error: 'captcha_required' });
    });

    socket.on('error', (err: Error) => {
      log.error(`Socket error for @${username}: ${err.message}`);
      // Do NOT resolve here — other handlers may still fire.
    });
  });
}

// ---------------------------------------------------------------------------
// getRecaptchaToken — opens visible browser for user to solve CAPTCHA
// ---------------------------------------------------------------------------

/**
 * Launch a VISIBLE Chrome window on zerody.one.
 * User clicks the reCAPTCHA checkbox → token auto-extracted → returned.
 * Automatically called when connect() fails with captcha_required.
 */
export async function getRecaptchaTokenViaBrowser(): Promise<string | null> {
  const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

  let browser: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const puppeteer = require('puppeteer-extra');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const StealthPlugin = require('puppeteer-extra-plugin-stealth');
    puppeteer.use(StealthPlugin());

    log.info('Opening visible Chrome for reCAPTCHA solve...');
    browser = await puppeteer.launch({
      headless: false,
      executablePath: CHROME,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled'],
      defaultViewport: { width: 1280, height: 800 },
      protocolTimeout: 60000,
    });

    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });

    log.info('Navigating to zerody.one...');
    await page.goto('https://tiktok-chat-reader.zerody.one/', {
      waitUntil: 'networkidle2',
      timeout: 30000,
    });

    log.info('Waiting for user to solve reCAPTCHA (max 60s)...');
    log.info('=> Please click the reCAPTCHA checkbox in the browser window');

    // Poll for token — user clicks reCAPTCHA in visible browser
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 2000));

      const token = await page.evaluate(() => {
        const el = document.querySelector('textarea[name="g-recaptcha-response"]');
        return (el as HTMLTextAreaElement)?.value || null;
      });

      if (token && token.length > 50) {
        log.info(`reCAPTCHA token obtained (${token.length} chars)`);
        await browser.close();
        return token;
      }
    }

    log.warn('reCAPTCHA solve timed out');
    await browser.close();
    return null;
  } catch (err: any) {
    log.error('Failed to get reCAPTCHA token', err.message);
    if (browser) {
      try { await browser.close(); } catch { /* ignore */ }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// isZerodyAvailable
// ---------------------------------------------------------------------------

/**
 * Lightweight health check — hits zerody.one's public /recaptcha-config endpoint.
 * Returns `true` if the server responds HTTP 200.
 */
export async function isZerodyAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${ZERODY_URL}/recaptcha-config`, {
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
