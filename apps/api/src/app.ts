import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { trace } from '@opentelemetry/api';
import { Redis } from 'ioredis';
import type { Queue } from 'bullmq';
import type { Config } from './config.js';
import type { Db } from './db.js';
import type { NotifyJob } from './lib/queue.js';
import type { TelegramClient } from './lib/telegram.js';
import type { StripeClient } from './lib/stripe.js';
import type { AiClient } from './lib/gemini.js';
import type { GitHubClient } from './lib/github.js';
import { authRoutes } from './routes/auth.js';
import { meRoutes } from './routes/me.js';
import { publicRoutes } from './routes/public.js';
import { webhookRoutes } from './routes/webhooks.js';
import { imageRoutes } from './routes/images.js';
import { FieldError } from './lib/validate.js';

export interface Deps {
  cfg: Config; db: Db; redis: Redis; notifyQueue: Queue<NotifyJob>;
  telegram: TelegramClient; stripe: StripeClient; ai: AiClient; github: GitHubClient;
}

declare module 'fastify' {
  interface FastifyInstance { apiRoutes: string[] }
}

export function logMixin() {
  const ctx = trace.getActiveSpan()?.spanContext();
  return ctx ? { trace_id: ctx.traceId, span_id: ctx.spanId } : {};
}

export async function buildApp(deps: Deps, opts: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logger === false ? false : {
      level: process.env.LOG_LEVEL ?? 'info',
      mixin: logMixin,
      // Never log cookies, auth headers or buyer contact details.
      redact: ['req.headers.cookie', 'req.headers.authorization', 'req.headers["stripe-signature"]', 'req.headers["x-telegram-bot-api-secret-token"]', '*.buyerPhone', '*.buyerName', '*.password'],
    },
    bodyLimit: 64 * 1024,
    trustProxy: true,
    ajv: { customOptions: { removeAdditional: false } },
  });
  // Record every route so a test can diff the running API against openapi.yaml.
  const routes: string[] = [];
  app.decorate('apiRoutes', routes);
  app.addHook('onRoute', (r) => {
    for (const m of [r.method].flat()) if (m !== 'HEAD' && r.url.startsWith('/api/v1')) routes.push(`${m} ${r.url}`);
  });
  await app.register(cookie);
  // Load-test generators on dev present a cluster-generated token and skip per-IP limits; never set in prod.
  const loadtest = deps.cfg.loadtestToken.length >= 24 ? deps.cfg.loadtestToken : null;
  await app.register(rateLimit, {
    global: false, redis: deps.redis, nameSpace: 'rl:',
    allowList: (req) => loadtest !== null && req.headers['x-loadtest-token'] === loadtest,
  });

  app.addHook('preHandler', async (req) => {
    if (req.sellerId) trace.getActiveSpan()?.setAttribute('user.id', req.sellerId);
  });

  // Validation errors name the offending field so the client can show the message under it.
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof FieldError) return reply.code(400).send({ error: 'invalid_field', field: err.field, message: err.message });
    const v = (err as { validation?: { instancePath?: string; params?: { missingProperty?: string } }[] }).validation?.[0];
    if (v) {
      const field = v.params?.missingProperty ?? v.instancePath?.split('/')[1] ?? 'body';
      return reply.code(400).send({ error: 'invalid_field', field, message: (err as Error).message });
    }
    return reply.send(err);
  });

  app.get('/healthz', async () => ({ ok: true }));
  app.get('/readyz', async (_req, reply) => {
    try {
      await deps.db.query('SELECT 1');
      await deps.redis.ping();
      return { ok: true };
    } catch {
      return reply.code(503).send({ ok: false });
    }
  });

  await app.register(async (api) => {
    await api.register((i) => authRoutes(i, deps));
    await api.register((i) => meRoutes(i, deps));
    await api.register((i) => publicRoutes(i, deps));
    await api.register((i) => webhookRoutes(i, deps));
    await api.register((i) => imageRoutes(i, deps));
  }, { prefix: '/api/v1' });

  return app;
}
