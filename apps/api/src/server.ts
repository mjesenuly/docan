import { buildApp } from './app.js';
import { createDeps } from './deps.js';

const deps = createDeps();
const app = await buildApp(deps);
await app.listen({ host: '0.0.0.0', port: deps.cfg.port });

// Register the Telegram webhook on boot (idempotent on Telegram's side). Failure must not block serving.
if (deps.cfg.externalMode === 'live' && deps.cfg.telegramToken && deps.cfg.telegramWebhookSecret) {
  deps.telegram.setWebhook(`${deps.cfg.publicWebUrl}/api/v1/webhooks/telegram`, deps.cfg.telegramWebhookSecret)
    .then(() => deps.telegram.configureProfile())
    .then(() => app.log.info('telegram webhook registered and bot profile configured'))
    .catch((err: Error) => app.log.warn({ err: err.message }, 'telegram webhook registration failed'));
}

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, async () => {
    // Graceful shutdown: stop accepting, drain in-flight requests, then close pools.
    await app.close();
    await deps.notifyQueue.close();
    await deps.db.end();
    deps.redis.disconnect();
    process.exit(0);
  });
}
