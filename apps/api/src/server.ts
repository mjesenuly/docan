import { buildApp } from './app.js';
import { createDeps } from './deps.js';

const deps = createDeps();
const app = await buildApp(deps);
await app.listen({ host: '0.0.0.0', port: deps.cfg.port });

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
