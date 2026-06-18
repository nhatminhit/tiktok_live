import { PrismaClient, Comment as PrismaComment, LiveSession } from '@prisma/client';
import { EventEmitter } from 'events';
import { TikTokComment, TikTokGift, TikTokLike, CommentData } from '@tlcr/shared';
import { filterComment, sanitizeDisplayName, FilterConfig } from './comment.filter';
import { parseBlockedWords } from '../../utils/helpers';
import { logger } from '../../utils/logger';
import { COMMENT_TYPES } from '../../config/constants';

const log = logger.create('CommentService');

export class CommentService extends EventEmitter {
  private prisma: PrismaClient;

  // Tracks the widgetKey of the currently active session, used for room-scoped emits
  currentWidgetKey: string | null = null;

  // Stats tracking (in-memory for current session)
  private statsMap: Map<string, SessionStats> = new Map();

  constructor(prisma: PrismaClient) {
    super();
    this.prisma = prisma;
  }

  /**
   * Process an incoming chat comment: filter, save to DB, emit events.
   */
  async handleChatComment(
    comment: TikTokComment,
    sessionId: string,
    filterConfig: FilterConfig
  ): Promise<PrismaComment | null> {
    const displayName = sanitizeDisplayName(comment.displayName || comment.username);

    // Run filter
    const filterResult = filterComment(comment.comment, filterConfig);
    if (!filterResult.passed) {
      log.debug(`Comment filtered: ${filterResult.reason}`, {
        username: comment.username,
        content: comment.comment,
      });
    }

    // Save to database
    let saved: PrismaComment;
    try {
      saved = await this.prisma.comment.create({
        data: {
          sessionId,
          username: comment.username,
          displayName,
          avatarUrl: comment.avatarUrl || '',
          content: comment.comment,
          commentType: COMMENT_TYPES.TEXT,
          filtered: !filterResult.passed,
          filterReason: filterResult.reason || null,
        },
      });
    } catch (err) {
      log.error('Failed to save comment', err);
      return null;
    }

    // Update session comment count
    try {
      await this.prisma.liveSession.update({
        where: { id: sessionId },
        data: { commentCount: { increment: 1 } },
      });
    } catch {
      // non-critical
    }

    // Update stats
    this.updateStats(sessionId, comment.username, COMMENT_TYPES.TEXT);

    // Emit event for the widget
    const commentData: CommentData = {
      id: saved.id,
      username: comment.username,
      displayName,
      avatarUrl: comment.avatarUrl || '',
      content: comment.comment,
      commentType: COMMENT_TYPES.TEXT,
      createdAt: saved.createdAt.getTime(),
    };

    // Emit as 'comment' event with filter status
    this.emit('comment', {
      ...commentData,
      filtered: !filterResult.passed,
      filterReason: filterResult.reason,
    });

    return saved;
  }

  /**
   * Process an incoming gift event.
   */
  async handleGiftComment(
    gift: TikTokGift,
    sessionId: string,
    filterConfig: FilterConfig
  ): Promise<PrismaComment | null> {
    const displayName = sanitizeDisplayName(gift.displayName || gift.username);
    const giftText = `Gift: ${gift.giftName} x${gift.giftCount}`;

    let saved: PrismaComment;
    try {
      saved = await this.prisma.comment.create({
        data: {
          sessionId,
          username: gift.username,
          displayName,
          avatarUrl: gift.avatarUrl || '',
          content: giftText,
          commentType: COMMENT_TYPES.GIFT,
          giftName: gift.giftName,
          giftCount: gift.giftCount,
        },
      });
    } catch (err) {
      log.error('Failed to save gift', err);
      return null;
    }

    this.updateStats(sessionId, gift.username, COMMENT_TYPES.GIFT);

    const commentData: CommentData = {
      id: saved.id,
      username: gift.username,
      displayName,
      avatarUrl: gift.avatarUrl || '',
      content: giftText,
      commentType: COMMENT_TYPES.GIFT,
      giftName: gift.giftName,
      giftCount: gift.giftCount,
      createdAt: saved.createdAt.getTime(),
    };

    this.emit('comment', commentData);
    return saved;
  }

  /**
   * Process a like event (lightweight, does not save to DB every time).
   */
  handleLike(likeData: TikTokLike, sessionId: string): void {
    this.updateStats(sessionId, likeData.username, COMMENT_TYPES.LIKE);
  }

  /**
   * Process a follow event (save to DB).
   */
  async handleFollow(
    followData: { username: string; displayName: string; avatarUrl?: string },
    sessionId: string
  ): Promise<PrismaComment | null> {
    const displayName = sanitizeDisplayName(followData.displayName || followData.username);

    let saved: PrismaComment;
    try {
      saved = await this.prisma.comment.create({
        data: {
          sessionId,
          username: followData.username,
          displayName,
          avatarUrl: followData.avatarUrl || '',
          content: `${displayName} followed!`,
          commentType: COMMENT_TYPES.FOLLOW,
        },
      });
    } catch (err) {
      log.error('Failed to save follow event', err);
      return null;
    }

    this.updateStats(sessionId, followData.username, COMMENT_TYPES.FOLLOW);

    const commentData: CommentData = {
      id: saved.id,
      username: followData.username,
      displayName,
      avatarUrl: followData.avatarUrl || '',
      content: `${displayName} followed!`,
      commentType: COMMENT_TYPES.FOLLOW,
      createdAt: saved.createdAt.getTime(),
    };

    this.emit('comment', commentData);
    return saved;
  }

  /**
   * Get comments for a session.
   */
  async getComments(
    sessionId: string,
    options: { limit?: number; offset?: number; type?: string } = {}
  ): Promise<PrismaComment[]> {
    const { limit = 50, offset = 0, type } = options;

    const where: Record<string, unknown> = { sessionId };
    if (type) where.commentType = type;

    return this.prisma.comment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Get stats for a session.
   */
  getStats(sessionId: string): SessionStats {
    return (
      this.statsMap.get(sessionId) || {
        commentCount: 0,
        giftCount: 0,
        likeCount: 0,
        followCount: 0,
        commentsPerMinute: 0,
        topCommenters: [],
        recentTimestamps: [],
      }
    );
  }

  /**
   * Build filter config from widget settings.
   */
  buildFilterConfig(widget: {
    filterSpam: boolean;
    filterLinks: boolean;
    filterMaxLen: number;
    blockedWords: string;
  }): FilterConfig {
    return {
      filterSpam: widget.filterSpam,
      filterLinks: widget.filterLinks,
      filterMaxLen: widget.filterMaxLen,
      blockedWords: parseBlockedWords(widget.blockedWords),
    };
  }

  /**
   * Get comment count from DB for a session.
   */
  async getCommentCount(sessionId: string): Promise<number> {
    return this.prisma.comment.count({ where: { sessionId } });
  }

  /**
   * Mark a comment as TTS played.
   */
  async markTTSPlayed(commentId: string): Promise<void> {
    try {
      await this.prisma.comment.update({
        where: { id: commentId },
        data: { ttsPlayed: true },
      });
    } catch {
      // non-critical
    }
  }

  private updateStats(
    sessionId: string,
    username: string,
    type: string
  ): void {
    let stats = this.statsMap.get(sessionId);
    if (!stats) {
      stats = {
        commentCount: 0,
        giftCount: 0,
        likeCount: 0,
        followCount: 0,
        commentsPerMinute: 0,
        topCommenters: [],
        recentTimestamps: [],
      };
      this.statsMap.set(sessionId, stats);
    }

    const now = Date.now();
    stats.recentTimestamps.push(now);

    // Keep only last 60 seconds of timestamps
    const oneMinuteAgo = now - 60000;
    stats.recentTimestamps = stats.recentTimestamps.filter((t) => t > oneMinuteAgo);
    stats.commentsPerMinute = stats.recentTimestamps.length;

    switch (type) {
      case 'text':
        stats.commentCount++;
        break;
      case 'gift':
        stats.giftCount++;
        break;
      case 'like':
        stats.likeCount++;
        break;
      case 'follow':
        stats.followCount++;
        break;
    }

    // Update top commenters
    const existing = stats.topCommenters.find((c) => c.username === username);
    if (existing) {
      existing.count++;
    } else {
      stats.topCommenters.push({ username, count: 1 });
    }
    stats.topCommenters.sort((a, b) => b.count - a.count);
    stats.topCommenters = stats.topCommenters.slice(0, 10);

    this.emit('stats', { sessionId, stats });
  }

  /**
   * Cleanup stats for a ended session.
   */
  clearStats(sessionId: string): void {
    this.statsMap.delete(sessionId);
  }
}

export interface SessionStats {
  commentCount: number;
  giftCount: number;
  likeCount: number;
  followCount: number;
  commentsPerMinute: number;
  topCommenters: Array<{ username: string; count: number }>;
  recentTimestamps: number[];
}
