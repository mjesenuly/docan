import type { Redis } from 'ioredis';

export const shopKey = (handle: string) => `shop:v2:${handle}`;

export async function cached<T>(redis: Redis, key: string, ttlSec: number, load: () => Promise<T | null>): Promise<{ value: T | null; hit: boolean }> {
  try {
    const raw = await redis.get(key);
    if (raw) return { value: JSON.parse(raw) as T, hit: true };
  } catch {
    // Redis down: serve from the database instead of failing the page.
  }
  const value = await load();
  if (value !== null) await redis.set(key, JSON.stringify(value), 'EX', ttlSec).catch(() => undefined);
  return { value, hit: false };
}

/** Drops a seller's cached public shop (after product, profile or stock changes). */
export async function invalidateSeller(db: { query: (sql: string, params: unknown[]) => Promise<{ rows: { handle: string }[] }> }, redis: Redis, sellerId: string): Promise<void> {
  const r = await db.query('SELECT handle FROM seller WHERE id = $1', [sellerId]);
  if (r.rows[0]) await redis.del(shopKey(r.rows[0].handle)).catch(() => undefined);
}
