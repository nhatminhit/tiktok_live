import { SocketContext } from './socket.handler';
import { CommentData } from '@tlcr/shared';
import { logger } from '../utils/logger';

const log = logger.create('DashboardSocket');

/**
 * Setup event forwarding to dashboard sockets.
 * Only forwards stats/status — comments are routed through widget.socket.ts
 * to avoid duplicate events (dashboard clients also join widget room).
 */
export function setupDashboardSocket(context: SocketContext): void {
  const { commentService } = context;

  // Stats forwarding is handled via socket.handler.ts join:dashboard events
  // No direct 'comment' emit here to prevent duplicates with widget.socket.ts

  commentService.on('stats', (data: { sessionId: string; stats: Record<string, unknown> }) => {
    log.debug(`Stats update for session ${data.sessionId}`);
  });
}
