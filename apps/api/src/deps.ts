import { Redis } from 'ioredis';
import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { createNotifyQueue } from './lib/queue.js';
import { createTelegram } from './lib/telegram.js';
import { createStripe } from './lib/stripe.js';
import { createAi } from './lib/gemini.js';
import { createGitHub } from './lib/github.js';
import type { Deps } from './app.js';

export function createDeps(): Deps {
  const cfg = loadConfig();
  const redis = new Redis(cfg.redisUrl, { maxRetriesPerRequest: null });
  return {
    cfg, redis, db: createDb(cfg.databaseUrl), notifyQueue: createNotifyQueue(redis),
    telegram: createTelegram(cfg), stripe: createStripe(cfg), ai: createAi(cfg), github: createGitHub(cfg),
  };
}
