import { Server, Socket } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import { CommentService } from '../modules/comment/comment.service';
import { SessionService } from '../modules/session/session.service';
import { TTSService } from '../modules/tts/tts.service';
import { setupDashboardSocket } from './dashboard.socket';
import { setupWidgetSocket } from './widget.socket';
import { logger } from '../utils/logger';

const log = logger.create('SocketHandler');

export interface SocketContext {
  prisma: PrismaClient;
  commentService: CommentService;
  sessionService: SessionService;
  ttsService: TTSService | null;
  io: Server;
}

export function setupSocketIO(
  httpServer: any,
  prisma: PrismaClient,
  commentService: CommentService,
  sessionService: SessionService,
  ttsService: TTSService | null
): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 30000,
    pingInterval: 10000,
  });

  const context: SocketContext = {
    prisma,
    commentService,
    sessionService,
    ttsService,
    io,
  };

  // Main namespace
  io.on('connection', (socket: Socket) => {
    log.info(`Socket connected: ${socket.id}`);

    socket.on('join:dashboard', (userId: string) => {
      const room = `dashboard:${userId}`;
      socket.join(room);
      log.debug(`Socket ${socket.id} joined ${room}`);
    });

    socket.on('leave:dashboard', (userId: string) => {
      socket.leave(`dashboard:${userId}`);
    });

    socket.on('join:widget', (widgetKey: string) => {
      const room = `widget:${widgetKey}`;
      socket.join(room);
      log.debug(`Socket ${socket.id} joined ${room}`);
    });

    socket.on('leave:widget', (widgetKey: string) => {
      socket.leave(`widget:${widgetKey}`);
    });

    socket.on('disconnect', () => {
      log.debug(`Socket disconnected: ${socket.id}`);
    });
  });

  // Setup sub-handlers
  setupDashboardSocket(context);
  setupWidgetSocket(context);

  log.info('Socket.IO initialized');
  return io;
}
