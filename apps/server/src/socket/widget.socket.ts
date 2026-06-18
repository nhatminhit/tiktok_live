import { SocketContext } from './socket.handler';
import { CommentData } from '@tlcr/shared';
import { logger } from '../utils/logger';

const log = logger.create('WidgetSocket');

/**
 * Single emitter for ALL comment events.
 * No other file should emit 'comment' to prevent duplicates.
 */
export function setupWidgetSocket(context: SocketContext): void {
  const { io, commentService, ttsService } = context;

  // Single global 'comment' emit — all clients (widget + dashboard) receive once
  commentService.on('comment', (data: CommentData & { filtered?: boolean }) => {
    io.emit('comment', data);
  });

  // TTS audio only goes to the widget room
  if (ttsService) {
    ttsService.on('audio', (audioData: { id: string; buffer: Buffer; voice: string }) => {
      const widgetKey = commentService.currentWidgetKey;
      if (widgetKey) {
        io.to(`widget:${widgetKey}`).emit('tts:audio', audioData.buffer);
      }
    });
  }
}
