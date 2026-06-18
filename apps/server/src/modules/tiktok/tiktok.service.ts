import { EventEmitter } from 'events';
import { TikTokRoomInfo } from './tiktok.types';
import { logger } from '../../utils/logger';
import { createZerodyConnection, getRecaptchaTokenViaBrowser } from './tiktok.zerody';

const log = logger.create('TikTokService');

export interface TikTokConnectionOptions {
  username: string;
  simulate?: boolean;
  fallbackToSimulation?: boolean;
  recaptchaToken?: string;
}

export class TikTokService extends EventEmitter {
  private zerodySockets: Map<string, any> = new Map();
  private simulateIntervals: Map<string, NodeJS.Timeout> = new Map();

  async connect(options: TikTokConnectionOptions): Promise<TikTokRoomInfo> {
    const { username, simulate, fallbackToSimulation, recaptchaToken } = options;

    this.disconnect(username);
    log.info(`Connecting to @${username}`, { simulate });

    if (simulate) {
      this.startSimulation(username);
      return { roomId: null, title: 'Simulation', status: 'live', viewerCount: 0, author: null };
    }

    // Try zerody.one connection
    try {
      const result = await createZerodyConnection(username, recaptchaToken || null);

      // Handle captcha-required / error response
      if ('error' in result) {
        log.warn(`Zerody requires captcha for @${username}, opening browser...`);
        this.emit('needs_captcha', { username });

        // Auto-open visible Chrome for user to solve reCAPTCHA
        const autoToken = await getRecaptchaTokenViaBrowser();
        if (autoToken) {
          log.info('Got fresh token, retrying connection...');
          const retry = await createZerodyConnection(username, autoToken);
          if ('socket' in retry && retry.socket) {
            const { socket: retrySocket, roomInfo: retryRoom } = retry;
            this.zerodySockets.set(username, retrySocket);

            // Bind events (same as primary path)
            retrySocket.on('chat', (msg: any) => { this.emit('chat', { userId: String(msg.userId || ''), username: String(msg.uniqueId || ''), displayName: String(msg.nickname || ''), avatarUrl: String(msg.profilePicture?.url || ''), comment: String(msg.comment || ''), timestamp: Date.now() }); });
            retrySocket.on('gift', (msg: any) => { this.emit('gift', { userId: String(msg.userId || ''), username: String(msg.uniqueId || ''), displayName: String(msg.nickname || ''), avatarUrl: String(msg.profilePicture?.url || ''), giftName: String(msg.giftName || ''), giftCount: Number(msg.count || 1), diamondCount: Number(msg.diamondCount || 0), timestamp: Date.now() }); });
            retrySocket.on('like', (msg: any) => { this.emit('like', { userId: String(msg.userId || ''), username: String(msg.uniqueId || ''), displayName: String(msg.nickname || ''), timestamp: Date.now() }); });
            retrySocket.on('follow', (msg: any) => { this.emit('follow', { userId: String(msg.userId || ''), username: String(msg.uniqueId || ''), displayName: String(msg.nickname || ''), timestamp: Date.now() }); });
            retrySocket.on('roomUser', (msg: any) => { this.emit('viewerCount', msg.viewerCount); });
            retrySocket.on('streamEnd', () => { this.emit('status', { username, status: 'ended' }); });
            retrySocket.on('disconnect', () => { this.emit('status', { username, status: 'ended' }); });

            this.emit('status', { username, status: 'live', roomId: retryRoom?.id || null });
            return {
              roomId: retryRoom?.id ? String(retryRoom.id) : null,
              title: retryRoom?.title || '',
              status: 'live',
              viewerCount: retryRoom?.userCount || 0,
              author: retryRoom?.author ? {
                id: String((retryRoom.author as any).id || ''),
                uniqueId: String((retryRoom.author as any).uniqueId || ''),
                nickname: String((retryRoom.author as any).nickname || ''),
                avatarUrl: String((retryRoom.author as any).profilePicture?.url || ''),
              } : null,
            };
          }
        }

        if (fallbackToSimulation) {
          log.warn(`Falling back to simulation for @${username}`);
          this.emit('fallback', { username, reason: 'captcha_required' });
          this.startSimulation(username);
          return { roomId: null, title: 'Simulation (fallback)', status: 'live', viewerCount: 0, author: null };
        }
        return { roomId: null, title: '', status: 'error', viewerCount: 0, author: null };
      }

      const { socket, roomInfo } = result;

      this.zerodySockets.set(username, socket);

      // Forward events from zerody.one to our internal events
      socket.on('chat', (msg: any) => {
        this.emit('chat', {
          userId: String(msg.userId || ''),
          username: String(msg.uniqueId || msg.nickname || ''),
          displayName: String(msg.nickname || msg.uniqueId || ''),
          avatarUrl: String(msg.profilePicture?.url || ''),
          comment: String(msg.comment || ''),
          timestamp: Date.now(),
        });
      });

      socket.on('gift', (msg: any) => {
        this.emit('gift', {
          userId: String(msg.userId || ''),
          username: String(msg.uniqueId || ''),
          displayName: String(msg.nickname || ''),
          avatarUrl: String(msg.profilePicture?.url || ''),
          giftName: String(msg.giftName || ''),
          giftCount: Number(msg.count || 1),
          diamondCount: Number(msg.diamondCount || 0),
          timestamp: Date.now(),
        });
      });

      socket.on('like', (msg: any) => {
        this.emit('like', {
          userId: String(msg.userId || ''),
          username: String(msg.uniqueId || ''),
          displayName: String(msg.nickname || ''),
          timestamp: Date.now(),
        });
      });

      socket.on('follow', (msg: any) => {
        this.emit('follow', {
          userId: String(msg.userId || ''),
          username: String(msg.uniqueId || ''),
          displayName: String(msg.nickname || ''),
          timestamp: Date.now(),
        });
      });

      socket.on('roomUser', (msg: any) => {
        this.emit('viewerCount', msg.viewerCount);
      });

      socket.on('streamEnd', () => {
        log.info(`Stream ended for @${username}`);
        this.emit('status', { username, status: 'ended' });
      });

      socket.on('tiktokDisconnected', (reason: string) => {
        log.warn(`TikTok disconnected for @${username}: ${reason}`);
        this.emit('status', { username, status: 'ended' });
      });

      socket.on('disconnect', () => {
        log.info(`Socket disconnected for @${username}`);
        this.emit('status', { username, status: 'ended' });
      });

      this.emit('status', { username, status: 'live', roomId: roomInfo?.id || null });

      const roomInfoResult: TikTokRoomInfo = {
        roomId: roomInfo?.id ? String(roomInfo.id) : null,
        title: roomInfo?.title || '',
        status: 'live',
        viewerCount: roomInfo?.userCount || 0,
        author: roomInfo?.author ? {
          id: String(roomInfo.author.id || ''),
          uniqueId: String(roomInfo.author.uniqueId || ''),
          nickname: String(roomInfo.author.nickname || ''),
          avatarUrl: String((roomInfo.author.profilePicture as any)?.url || ''),
        } : null,
      };

      return roomInfoResult;
    } catch (err: any) {
      log.error(`Zerody connection failed for @${username}: ${err.message}`);

      if (fallbackToSimulation) {
        log.warn(`Falling back to simulation for @${username}`);
        this.emit('fallback', { username, reason: err.message });
        this.startSimulation(username);
        return { roomId: null, title: 'Simulation (fallback)', status: 'live', viewerCount: 0, author: null };
      }

      return { roomId: null, title: '', status: 'error', viewerCount: 0, author: null };
    }
  }

  disconnect(username: string): void {
    const socket = this.zerodySockets.get(username);
    if (socket) {
      try { socket.disconnect(); } catch { /* ignore */ }
      this.zerodySockets.delete(username);
      log.info(`Disconnected zerody from @${username}`);
    }

    const interval = this.simulateIntervals.get(username);
    if (interval) {
      clearInterval(interval);
      this.simulateIntervals.delete(username);
      log.info(`Stopped simulation for @${username}`);
    }
  }

  disconnectAll(): void {
    for (const [username] of this.zerodySockets) {
      this.disconnect(username);
    }
    for (const [username] of this.simulateIntervals) {
      this.disconnect(username);
    }
  }

  isConnected(username: string): boolean {
    return (
      this.zerodySockets.has(username) ||
      this.simulateIntervals.has(username)
    );
  }

  submitComment(
    username: string,
    comment: { username: string; displayName: string; avatarUrl: string; content: string },
  ): void {
    this.emit('chat', {
      userId: `sim_${Date.now()}`,
      username: comment.username,
      displayName: comment.displayName || comment.username,
      avatarUrl: comment.avatarUrl || '',
      comment: comment.content,
      timestamp: Date.now(),
    });
  }

  submitGift(
    username: string,
    gift: { username: string; displayName: string; avatarUrl: string; giftName: string; giftCount: number; diamondCount: number },
  ): void {
    this.emit('gift', {
      userId: `sim_${Date.now()}`,
      username: gift.username,
      displayName: gift.displayName || gift.username,
      avatarUrl: gift.avatarUrl || '',
      giftName: gift.giftName,
      giftCount: gift.giftCount,
      diamondCount: gift.diamondCount || gift.giftCount,
      timestamp: Date.now(),
    });
  }

  submitStatus(username: string, status: string): void {
    this.emit('status', { username, status });
  }

  private startSimulation(username: string): void {
    const sampleComments = [
      'Hello everyone!', 'TikTok Live is awesome!', 'Love this stream',
      'So entertaining!', 'First time here, love it', 'Keep it up!',
      'Hello from Vietnam', 'This is so cool', 'Amazing content',
      "Let's goooo", 'Wow nice!', 'Good vibes only', 'Greetings from Hanoi!',
      'Tuyệt vời!', 'Hay quá!', 'Cảm ơn bạn!', 'Xin chào!', 'Tuyệt hảo!',
    ];
    const sampleNames = ['User123', 'CoolViewer', 'LiveFan', 'StreamLover', 'TikTokKing', 'NightOwl', 'MorningStar', 'SunnyDay'];
    const sampleGifts = [
      { giftName: 'Rose', diamondCount: 1 }, { giftName: 'Heart', diamondCount: 5 },
      { giftName: 'Star', diamondCount: 10 }, { giftName: 'Lion', diamondCount: 50 },
      { giftName: 'Universe', diamondCount: 100 },
    ];

    const pickName = () => sampleNames[Math.floor(Math.random() * sampleNames.length)];

    const sendRandom = () => {
      const delay = 3000 + Math.random() * 5000;
      const timeout = setTimeout(() => {
        if (!this.simulateIntervals.has(username)) return;

        const name = pickName();
        const userId = `sim_${Date.now()}`;
        const base = { userId, username: name.toLowerCase().replace(/\s/g, '_'), displayName: name, avatarUrl: '', timestamp: Date.now() };

        if (Math.random() < 0.05) {
          const gift = sampleGifts[Math.floor(Math.random() * sampleGifts.length)];
          this.emit('gift', { ...base, giftName: gift.giftName, giftCount: 1, diamondCount: gift.diamondCount });
        } else if (Math.random() < 0.15) {
          this.emit('like', { userId: base.userId, username: base.username, displayName: base.displayName, timestamp: base.timestamp });
        } else if (Math.random() < 0.03) {
          this.emit('follow', { userId: base.userId, username: base.username, displayName: base.displayName, timestamp: base.timestamp });
        } else {
          this.emit('chat', { ...base, comment: sampleComments[Math.floor(Math.random() * sampleComments.length)] });
        }

        sendRandom();
      }, delay);
      this.simulateIntervals.set(username, timeout);
    };

    this.emit('status', { username, status: 'live', roomId: 'simulated' });
    sendRandom();
  }

  getStats(): { connectedUsers: string[]; simulatedUsers: string[] } {
    return {
      connectedUsers: Array.from(this.zerodySockets.keys()),
      simulatedUsers: Array.from(this.simulateIntervals.keys()),
    };
  }
}
