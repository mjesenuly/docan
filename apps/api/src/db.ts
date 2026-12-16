import pg from 'pg';

export type Db = pg.Pool;

export function createDb(url: string): Db {
  // Small per-pod pool: PgBouncer in front multiplexes connections across replicas.
  return new pg.Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10), idleTimeoutMillis: 10_000 });
}
