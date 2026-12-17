import { Worker } from 'bullmq';
import { createDeps } from './deps.js';
import { NOTIFY_QUEUE, type NotifyJob } from './lib/queue.js';
import { handleNotify } from './notify.js';
import { flushClicks } from './lib/clicks.js';

const deps = createDeps();
const worker = new Worker<NotifyJob>(NOTIFY_QUEUE, (job) => handleNotify(deps, job.data), { connection: deps.redis, concurrency: 10 });
const log = (o: object) => process.stdout.write(JSON.stringify({ time: Date.now(), ...o }) + '\n');
worker.on('completed', (job, res) => log({ level: 30, msg: 'notify done', job: job.id, result: res }));
worker.on('failed', (job, err) => log({ level: 40, msg: 'notify failed', job: job?.id, attempts: job?.attemptsMade, err: err.message }));

// Batch-write buffered clicks every 2 s (see lib/clicks.ts).
let flushing = false;
const flushTimer = setInterval(async () => {
  if (flushing) return;
  flushing = true;
  try {
    let n: number;
    do { n = await flushClicks(deps.db, deps.redis); } while (n >= 2000);
  } catch (err) {
    log({ level: 40, msg: 'click flush failed', err: (err as Error).message });
  } finally { flushing = false; }
}, 2000);

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, async () => {
    clearInterval(flushTimer);
    await flushClicks(deps.db, deps.redis).catch(() => 0);
    await worker.close();
    await deps.db.end();
    deps.redis.disconnect();
    process.exit(0);
  });
}
