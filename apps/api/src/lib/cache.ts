import type { Redis } from 'ioredis';

export const shopKey = (handle: string) => `shop:v1:${handle}`;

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
