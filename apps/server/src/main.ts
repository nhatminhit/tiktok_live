import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { PrismaClient } from '@prisma/client';
import { env } from './config/env';
import { logger } from './utils/logger';

import { TikTokService } from './modules/tiktok/tiktok.service';
import { CommentService } from './modules/comment/comment.service';
import { WidgetService } from './modules/widget/widget.service';
import { SessionService } from './modules/session/session.service';
import { AuthService } from './modules/auth/auth.service';
import { getTTSService } from './modules/tts/tts.service';

import { setupSocketIO } from './socket/socket.handler';

const log = logger.create('Main');

async function bootstrap(): Promise<void> {
  const prisma = new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  await prisma.$connect();
  log.info('Database connected');

  const app = Fastify({ logger: false, bodyLimit: 10 * 1024 * 1024 });

  await app.register(cors, { origin: true, credentials: true });
  await app.register(jwt, { secret: env.JWT_SECRET });

  // Services
  const tiktokService = new TikTokService();
  const commentService = new CommentService(prisma);
  const widgetService = new WidgetService(prisma);

  let ttsService;
  try {
    ttsService = await getTTSService();
    log.info('TTS service ready');
  } catch {
    ttsService = null;
  }

  const sessionService = new SessionService(prisma, tiktokService, commentService, widgetService);
  if (ttsService) await sessionService.initTTS();

  const jwtHelpers = {
    sign: (payload: Record<string, unknown>, options?: { expiresIn?: string }) =>
      app.jwt.sign(payload, options as any),
    verify: (token: string) => app.jwt.verify(token) as Record<string, unknown>,
  };

  const authService = new AuthService(prisma, jwtHelpers);

  // Auth middleware
  const requireAuth = async (request: any, reply: any) => {
    try {
      const h = request.headers.authorization;
      if (!h?.startsWith('Bearer ')) return reply.status(401).send({ success: false, error: 'Not authenticated' });
      const user = await authService.getUserFromToken(h.substring(7));
      if (!user) return reply.status(401).send({ success: false, error: 'Invalid token' });
      request.userId = user.id;
      request.user = user;
    } catch {
      return reply.status(401).send({ success: false, error: 'Auth failed' });
    }
  };

  // ============ ROUTES (BEFORE ready) ============

  // Health
  app.get('/api/health', async () => ({
    success: true,
    data: { status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() },
  }));

  // Auth
  app.post('/api/auth/register', async (req: any, reply: any) => {
    try {
      const { email, password, name } = req.body || {};
      if (!email || !password) return reply.status(400).send({ success: false, error: 'Email and password required' });
      return { success: true, data: await authService.register(email, password, name || '') };
    } catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  app.post('/api/auth/login', async (req: any, reply: any) => {
    try {
      const { email, password } = req.body || {};
      if (!email || !password) return reply.status(400).send({ success: false, error: 'Email and password required' });
      return { success: true, data: await authService.login(email, password) };
    } catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  app.post('/api/auth/demo', async (_req: any, reply: any) => {
    try { return { success: true, data: await authService.demoLogin() }; }
    catch (err: any) { return reply.status(500).send({ success: false, error: err.message }); }
  });

  app.get('/api/auth/me', { preHandler: [requireAuth] }, async (req: any) => ({
    success: true, data: { user: req.user },
  }));

  // Widget page (public)
  app.get('/widget/:widgetKey', async (req: any, reply: any) => {
    const { widgetKey } = req.params as any;
    const widget = await widgetService.getWidgetByKey(widgetKey);
    if (!widget) return reply.status(404).type('text/html').send('<html><body style="background:#1a1a2e;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh"><h1>404 - Widget not found</h1></body></html>');
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || `localhost:${env.PORT}`;
    return reply.type('text/html').send(widgetService.renderWidgetPage(widget, `${proto}://${host}`));
  });

  app.get('/api/config/voices', async () => {
    const { TTS_VOICES } = await import('./modules/tts/tts.voices');
    return { success: true, data: TTS_VOICES };
  });

  // TTS Test (returns audio buffer as base64)
  app.post('/api/tts/test', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try {
      const { text, voice, speed, volume } = req.body || {};
      if (!text || !ttsService) {
        return reply.status(400).send({ success: false, error: 'TTS not available' });
      }
      const audio = await ttsService.generateAudio(text, voice || 'vi-VN-HoaiMyNeural', speed || 1.0);
      if (!audio) {
        return reply.status(500).send({ success: false, error: 'TTS generation failed' });
      }
      return { success: true, data: { audioBase64: audio.toString('base64') } };
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // Protected: Widget
  app.get('/api/widget', { preHandler: [requireAuth] }, async (req: any) => ({
    success: true, data: await widgetService.getOrCreateWidget(req.userId),
  }));

  app.put('/api/widget', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try { return { success: true, data: await widgetService.updateWidget(req.userId, req.body) }; }
    catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  app.post('/api/widget/regenerate', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try { return { success: true, data: await widgetService.regenerateKey(req.userId) }; }
    catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  // Protected: Session
  app.post('/api/session/connect', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try {
      const { url, simulate, recaptchaToken, fallbackToSimulation } = req.body || {};
      if (!url && !simulate) return reply.status(400).send({ success: false, error: 'URL required' });
      const s = await sessionService.connect(req.userId, url || 'demo', simulate || false, { recaptchaToken, fallbackToSimulation });
      return { success: true, data: { sessionId: s.id, status: s.status, tiktokUsername: s.tiktokUsername } };
    } catch (err: any) { return reply.status(500).send({ success: false, error: err.message }); }
  });

  app.post('/api/session/disconnect', { preHandler: [requireAuth] }, async (req: any) => {
    await sessionService.disconnect(req.userId);
    return { success: true, data: { status: 'disconnected' } };
  });

  app.get('/api/session/current', { preHandler: [requireAuth] }, async (req: any) => ({
    success: true, data: await sessionService.getCurrentSession(req.userId),
  }));

  app.get('/api/session/history', { preHandler: [requireAuth] }, async (req: any) => {
    const q = req.query as any;
    return { success: true, data: await sessionService.getHistory(req.userId, { limit: parseInt(q.limit || '20'), offset: parseInt(q.offset || '0') }) };
  });

  app.post('/api/session/test-comment', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try { sessionService.submitTestComment(req.userId, req.body); return { success: true }; }
    catch (err: any) { return reply.status(500).send({ success: false, error: err.message }); }
  });

  app.post('/api/session/test-gift', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try { sessionService.submitTestGift(req.userId, req.body); return { success: true }; }
    catch (err: any) { return reply.status(500).send({ success: false, error: err.message }); }
  });

  // Protected: Comments
  app.get('/api/comments', { preHandler: [requireAuth] }, async (req: any) => {
    const q = req.query as any;
    let sid = q.sessionId;
    if (!sid) { const s = await sessionService.getCurrentSession(req.userId); if (!s) return { success: true, data: [] }; sid = s.id; }
    return { success: true, data: await commentService.getComments(sid, { limit: parseInt(q.limit || '50'), offset: parseInt(q.offset || '0'), type: q.type }) };
  });

  app.get('/api/comments/stats', { preHandler: [requireAuth] }, async (req: any) => {
    const s = await sessionService.getCurrentSession(req.userId);
    if (!s) return { success: true, data: { commentCount: 0, giftCount: 0, likeCount: 0, followCount: 0, commentsPerMinute: 0, topCommenters: [] } };
    return { success: true, data: commentService.getStats(s.id) };
  });

  // Protected: Config
  app.get('/api/config', { preHandler: [requireAuth] }, async (req: any) => ({
    success: true, data: await widgetService.getOrCreateWidget(req.userId),
  }));

  app.put('/api/config', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try { return { success: true, data: await widgetService.updateWidget(req.userId, req.body) }; }
    catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  app.put('/api/config/tts', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try {
      const b = req.body || {};
      const d: Record<string, unknown> = {};
      if (b.ttsEnabled !== undefined) d.ttsEnabled = b.ttsEnabled;
      if (b.ttsVoice !== undefined) d.ttsVoice = b.ttsVoice;
      if (b.ttsSpeed !== undefined) d.ttsSpeed = Math.max(0.5, Math.min(2.0, b.ttsSpeed));
      if (b.ttsVolume !== undefined) d.ttsVolume = Math.max(0, Math.min(1.0, b.ttsVolume));
      if (b.ttsReadName !== undefined) d.ttsReadName = b.ttsReadName;
      if (b.ttsPrefix !== undefined) d.ttsPrefix = b.ttsPrefix;
      return { success: true, data: await widgetService.updateWidget(req.userId, d) };
    } catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  app.put('/api/config/filter', { preHandler: [requireAuth] }, async (req: any, reply: any) => {
    try {
      const b = req.body || {};
      const d: Record<string, unknown> = {};
      if (b.filterSpam !== undefined) d.filterSpam = b.filterSpam;
      if (b.filterLinks !== undefined) d.filterLinks = b.filterLinks;
      if (b.filterMaxLen !== undefined) d.filterMaxLen = Math.max(10, Math.min(1000, b.filterMaxLen));
      if (b.blockedWords !== undefined) d.blockedWords = b.blockedWords;
      return { success: true, data: await widgetService.updateWidget(req.userId, d) };
    } catch (err: any) { return reply.status(400).send({ success: false, error: err.message }); }
  });

  // ============ READY + SOCKET.IO + LISTEN ============

  await app.ready();

  // Attach Socket.IO to Fastify's underlying http.Server
  setupSocketIO(app.server as any, prisma, commentService, sessionService, ttsService);

  await app.listen({ port: env.PORT, host: env.HOST });
  log.info(`Server: http://${env.HOST}:${env.PORT}`);
  log.info(`Health: http://localhost:${env.PORT}/api/health`);

  process.on('SIGINT', async () => {
    tiktokService.disconnectAll();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  });
}

bootstrap().catch((err) => { console.error('Fatal:', err); process.exit(1); });
