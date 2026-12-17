import type { Redis } from 'ioredis';
import type { Db } from '../db.js';

/**
 * Click tracking is the highest-volume write (every shop view). It is buffered in Redis and
 * written to Postgres in batches by the worker, so it never holds a DB connection on the request path.
 */
export const CLICK_BUFFER = 'clicks:buffer';

export interface ClickRecord { handle: string; target: string; utmSource: string | null; utmCampaign: string | null; at: string }

export async function enqueueClick(db: Db, redis: Redis, c: Omit<ClickRecord, 'at'>): Promise<void> {
  const rec: ClickRecord = { ...c, at: new Date().toISOString() };
  try {
    await redis.rpush(CLICK_BUFFER, JSON.stringify(rec));
  } catch {
    // Redis unavailable: fall back to a direct insert rather than losing the click.
    await insertClicks(db, [rec]);
  }
}

export async function insertClicks(db: Db, recs: ClickRecord[]): Promise<number> {
  if (!recs.length) return 0;
  const r = await db.query(
    `INSERT INTO click (seller_id, target, utm_source, utm_campaign, created_at)
     SELECT s.id, x.target, x.src, x.camp, x.at
     FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::timestamptz[]) AS x(handle, target, src, camp, at)
     JOIN seller s ON s.handle = x.handle`,
    [recs.map((r) => r.handle), recs.map((r) => r.target), recs.map((r) => r.utmSource), recs.map((r) => r.utmCampaign), recs.map((r) => r.at)]);
  return r.rowCount ?? 0;
}

/** Moves up to `max` buffered clicks into Postgres in one statement. Returns how many were written. */
export async function flushClicks(db: Db, redis: Redis, max = 2000): Promise<number> {
  const res = await redis.multi().lrange(CLICK_BUFFER, 0, max - 1).ltrim(CLICK_BUFFER, max, -1).exec();
  const raw = (res?.[0]?.[1] as string[] | undefined) ?? [];
  const recs = raw.flatMap((s) => { try { return [JSON.parse(s) as ClickRecord]; } catch { return []; } });
  return insertClicks(db, recs);
}
