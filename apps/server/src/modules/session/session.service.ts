import { PrismaClient, LiveSession, Widget } from '@prisma/client';
import { TikTokService } from '../tiktok/tiktok.service';
import { CommentService } from '../comment/comment.service';
import { WidgetService } from '../widget/widget.service';
import { getTTSService, TTSService } from '../tts/tts.service';
import { extractUsernameFromUrl } from '../../utils/helpers';
import { logger } from '../../utils/logger';

const log = logger.create('SessionService');

export class SessionService {
  private prisma: PrismaClient;
  private tiktok: TikTokService;
  private comments: CommentService;
  private widgets: WidgetService;
  private tts: TTSService | null = null;
  private activeSessions: Map<string, LiveSession> = new Map(); // widgetId -> session

  constructor(
    prisma: PrismaClient,
    tiktok: TikTokService,
    comments: CommentService,
    widgets: WidgetService
  ) {
    this.prisma = prisma;
    this.tiktok = tiktok;
    this.comments = comments;
    this.widgets = widgets;
  }

  /**
   * Initialize the TTS service singleton.
   */
  async initTTS(): Promise<void> {
    this.tts = await getTTSService();
  }

  /**
   * Start a live session: connect to TikTok and begin receiving comments.
   */
  async connect(userId: string, tiktokUrl: string, simulate = false, options?: { recaptchaToken?: string; fallbackToSimulation?: boolean }): Promise<LiveSession> {
    const widget = await this.prisma.widget.findUnique({ where: { userId } });
    if (!widget) throw new Error('Widget not found');

    // Stop existing session if any
    await this.disconnect(userId);

    const username = extractUsernameFromUrl(tiktokUrl);

    // Create session record
    const session = await this.prisma.liveSession.create({
      data: {
        widgetId: widget.id,
        tiktokUsername: username,
        status: 'connecting',
      },
    });

    this.activeSessions.set(widget.id, session);

    // Update widget status
    await this.widgets.updateStatus(userId, 'connecting');
    await this.widgets.updateRoomInfo(widget.widgetKey, {
      tiktokUsername: username,
      tiktokRoomId: null,
    });

    // Connect to TikTok
    try {
      const roomInfo = await this.tiktok.connect({
        username,
        sessionId: undefined,
        simulate,
        recaptchaToken: options?.recaptchaToken,
        fallbackToSimulation: options?.fallbackToSimulation,
      });

      if (roomInfo.status === 'error' && !simulate) {
        // Even if room info fails, the WS connection might work
        log.warn('Room info fetch returned error, but WS may still connect');
      }

      if (roomInfo.roomId) {
        await this.prisma.liveSession.update({
          where: { id: session.id },
          data: { roomId: roomInfo.roomId },
        });
        await this.widgets.updateRoomInfo(widget.widgetKey, {
          tiktokUsername: username,
          tiktokRoomId: roomInfo.roomId,
        });
      }
    } catch (err) {
      log.error('Failed to connect to TikTok', err);
      await this.prisma.liveSession.update({
        where: { id: session.id },
        data: { status: 'error' },
      });
      await this.widgets.updateStatus(userId, 'idle');
      throw err;
    }

    // Wire up TikTok events
    this.comments.currentWidgetKey = widget.widgetKey;
    const filterConfig = this.comments.buildFilterConfig(widget);

    const handleChat = async (data: {
      userId: string;
      username: string;
      displayName: string;
      avatarUrl: string;
      comment: string;
      timestamp: number;
    }) => {
      const currentSession = this.activeSessions.get(widget.id);
      if (!currentSession) return;

      const saved = await this.comments.handleChatComment(
        {
          userId: data.userId,
          username: data.username,
          displayName: data.displayName,
          avatarUrl: data.avatarUrl,
          comment: data.comment,
          timestamp: data.timestamp,
        },
        currentSession.id,
        filterConfig
      );

      // TTS for comments that passed filter
      if (saved && !saved.filtered && widget.ttsEnabled && this.tts) {
        this.tts.enqueue({
          id: saved.id,
          content: data.comment,
          displayName: data.displayName,
          ttsReadName: widget.ttsReadName,
          ttsPrefix: widget.ttsPrefix,
          voice: widget.ttsVoice,
          speed: widget.ttsSpeed,
          volume: widget.ttsVolume,
        });
      }
    };

    const handleGift = async (data: {
      userId: string;
      username: string;
      displayName: string;
      avatarUrl: string;
      giftName: string;
      giftCount: number;
      diamondCount: number;
      timestamp: number;
    }) => {
      const currentSession = this.activeSessions.get(widget.id);
      if (!currentSession) return;

      await this.comments.handleGiftComment(
        {
          userId: data.userId,
          username: data.username,
          displayName: data.displayName,
          avatarUrl: data.avatarUrl,
          giftName: data.giftName,
          giftCount: data.giftCount,
          diamondCount: data.diamondCount,
          timestamp: data.timestamp,
        },
        currentSession.id,
        filterConfig
      );
    };

    const handleLike = (data: { userId: string; username: string; displayName: string; timestamp: number }) => {
      const currentSession = this.activeSessions.get(widget.id);
      if (!currentSession) return;
      this.comments.handleLike(data, currentSession.id);
    };

    const handleFollow = (data: { userId: string; username: string; displayName: string; timestamp: number }) => {
      const currentSession = this.activeSessions.get(widget.id);
      if (!currentSession) return;
      this.comments.handleFollow(
        { username: data.username, displayName: data.displayName },
        currentSession.id
      );
    };

    const handleStatus = async (status: { username: string; status: string; roomId?: string }) => {
      if (status.status === 'live') {
        await this.prisma.liveSession.update({
          where: { id: session.id },
          data: {
            status: 'live',
            startedAt: new Date(),
            roomId: status.roomId || undefined,
          },
        });
        await this.widgets.updateStatus(userId, 'live');
        log.info(`Session ${session.id} is now live for @${username}`);
      } else if (status.status === 'ended') {
        await this.endSession(widget.id);
      }
    };

    // Register event listeners
    this.tiktok.on('chat', handleChat);
    this.tiktok.on('gift', handleGift);
    this.tiktok.on('like', handleLike);
    this.tiktok.on('follow', handleFollow);
    this.tiktok.on('status', handleStatus);

    // Store cleanup function
    (session as unknown as Record<string, unknown>)['_cleanup'] = () => {
      this.tiktok.off('chat', handleChat);
      this.tiktok.off('gift', handleGift);
      this.tiktok.off('like', handleLike);
      this.tiktok.off('follow', handleFollow);
      this.tiktok.off('status', handleStatus);
    };

    return session;
  }

  /**
   * Disconnect from TikTok and end the session.
   */
  async disconnect(userId: string): Promise<void> {
    const widget = await this.prisma.widget.findUnique({ where: { userId } });
    if (!widget) return;

    const session = this.activeSessions.get(widget.id);
    if (session) {
      // Cleanup event listeners
      const cleanup = (session as unknown as Record<string, unknown>)['_cleanup'] as (() => void) | undefined;
      if (cleanup) cleanup();

      await this.tiktok.disconnect(widget.tiktokUsername || '');
      await this.endSession(widget.id);
    }
  }

  /**
   * Get the current active session for a user.
   */
  async getCurrentSession(userId: string): Promise<LiveSession | null> {
    const widget = await this.prisma.widget.findUnique({ where: { userId } });
    if (!widget) return null;

    const session = this.activeSessions.get(widget.id);
    if (!session) return null;

    // Fetch fresh data from DB
    return this.prisma.liveSession.findUnique({ where: { id: session.id } });
  }

  /**
   * Get session history for a user.
   */
  async getHistory(
    userId: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<LiveSession[]> {
    const widget = await this.prisma.widget.findUnique({ where: { userId } });
    if (!widget) return [];

    const { limit = 20, offset = 0 } = options;

    return this.prisma.liveSession.findMany({
      where: { widgetId: widget.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: { _count: { select: { comments: true } } },
    });
  }

  /**
   * Simulate: accept a test comment via API.
   */
  submitTestComment(
    userId: string,
    comment: { username: string; displayName: string; avatarUrl: string; content: string }
  ): void {
    const widget = this.activeSessions.keys().next().value;
    // Find the right active session for this user's widget
    // For simplicity, emit to the TikTok service which broadcasts
    this.tiktok.submitComment('', comment);
  }

  submitTestGift(
    userId: string,
    gift: {
      username: string;
      displayName: string;
      avatarUrl: string;
      giftName: string;
      giftCount: number;
      diamondCount: number;
    }
  ): void {
    this.tiktok.submitGift('', gift);
  }

  private async endSession(widgetId: string): Promise<void> {
    const session = this.activeSessions.get(widgetId);
    if (!session) return;

    // Cleanup TikTok event listeners to prevent memory leaks
    const cleanup = (session as unknown as Record<string, unknown>)['_cleanup'] as (() => void) | undefined;
    if (cleanup) cleanup();

    // Clear widgetKey since session is ending
    this.comments.currentWidgetKey = null;

    try {
      await this.prisma.liveSession.update({
        where: { id: session.id },
        data: {
          status: 'ended',
          endedAt: new Date(),
        },
      });
    } catch {
      // Session may already be ended
    }

    this.comments.clearStats(session.id);
    this.activeSessions.delete(widgetId);

    // Update widget status
    const widget = await this.prisma.widget.findUnique({ where: { id: widgetId } });
    if (widget) {
      await this.widgets.updateStatusByKey(widget.widgetKey, 'idle');
    }

    log.info(`Session ${session.id} ended`);
  }
}
