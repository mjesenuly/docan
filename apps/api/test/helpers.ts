import { Redis } from 'ioredis';
import type { FastifyInstance } from 'fastify';
import { buildApp, type Deps } from '../src/app.js';
import { createDb } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { createNotifyQueue } from '../src/lib/queue.js';
import { createTelegram } from '../src/lib/telegram.js';
import { createStripe } from '../src/lib/stripe.js';
import { createAi } from '../src/lib/gemini.js';
import { loadConfig } from '../src/config.js';
import { createGitHub } from '../src/lib/github.js';

export async function setup(): Promise<{ app: FastifyInstance; deps: Deps }> {
  process.env.NODE_ENV = 'test';
  process.env.EXTERNAL_MODE = 'mock';
  process.env.DATABASE_URL ??= 'postgres://docan:docan@localhost:5432/docan_test';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  process.env.TELEGRAM_WEBHOOK_SECRET = 'tg-secret';
  process.env.DEV_CHAT_IDS = '9001';
  const cfg = loadConfig();
  const db = createDb(cfg.databaseUrl);
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate(db);
  const redis = new Redis(cfg.redisUrl, { maxRetriesPerRequest: null });
  await redis.flushdb();
  const deps: Deps = { cfg, db, redis, notifyQueue: createNotifyQueue(redis), telegram: createTelegram(cfg), stripe: createStripe(cfg), ai: createAi(cfg), github: createGitHub(cfg) };
  return { app: await buildApp(deps, { logger: false }), deps };
}

export async function teardown(app: FastifyInstance, deps: Deps) {
  await app.close();
  await deps.notifyQueue.close();
  await deps.db.end();
  deps.redis.disconnect();
}

export async function signup(app: FastifyInstance, handle: string): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/signup', payload: { email: `${handle}@example.com`, password: 'password123', handle } });
  if (res.statusCode !== 201) throw new Error(`signup failed ${res.statusCode} ${res.body}`);
  const c = res.cookies.find((x) => x.name === 'docan_session');
  return `docan_session=${c!.value}`;
}
