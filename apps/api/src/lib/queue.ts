import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';

export const NOTIFY_QUEUE = 'notify';

export type NotifyJob =
  | { kind: 'new-order'; orderId: string }
  | { kind: 'order-paid'; orderId: string }
  | { kind: 'refund-required'; orderId: string };

export function createNotifyQueue(connection: Redis): Queue<NotifyJob> {
  return new Queue<NotifyJob>(NOTIFY_QUEUE, {
    connection,
    defaultJobOptions: { attempts: 6, backoff: { type: 'exponential', delay: 2_000 }, removeOnComplete: 1000, removeOnFail: 5000 },
  });
}
