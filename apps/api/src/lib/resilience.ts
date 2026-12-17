/** Resilience primitives for every outbound third-party call. */

export class CircuitOpenError extends Error {
  constructor(name: string) {
    super(`circuit ${name} is open`);
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface BreakerOptions {
  failureThreshold: number;
  resetAfterMs: number;
  now?: () => number;
}

export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  constructor(public readonly name: string, private opts: BreakerOptions) {}

  get state(): 'closed' | 'open' | 'half-open' {
    if (this.failures < this.opts.failureThreshold) return 'closed';
    const now = (this.opts.now ?? Date.now)();
    return now - this.openedAt >= this.opts.resetAfterMs ? 'half-open' : 'open';
  }

  async exec<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') throw new CircuitOpenError(this.name);
    try {
      const result = await fn();
      this.failures = 0;
      return result;
    } catch (err) {
      this.failures += 1;
      if (this.failures >= this.opts.failureThreshold) this.openedAt = (this.opts.now ?? Date.now)();
      throw err;
    }
  }
}

/** Exponential backoff with full jitter: random in [0, base * 2^attempt], capped. */
export function backoffDelay(attempt: number, baseMs = 200, capMs = 5_000, rand = Math.random): number {
  return Math.floor(rand() * Math.min(capMs, baseMs * 2 ** attempt));
}

export function isRetryable(err: unknown): boolean {
  if (err instanceof CircuitOpenError) return false;
  if (err instanceof HttpError) return err.status === 429 || err.status >= 500;
  return true; // network errors and timeouts
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { retries: number; baseMs?: number; sleep?: (ms: number) => Promise<void> } = { retries: 2 },
): Promise<T> {
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= opts.retries || !isRetryable(err)) throw err;
      await sleep(backoffDelay(attempt, opts.baseMs));
    }
  }
}

/** fetch with a hard timeout; non-2xx responses become HttpError. */
export async function fetchJson<T>(url: string, init: RequestInit & { timeoutMs: number }): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(init.timeoutMs) });
  const text = await res.text();
  if (!res.ok) {
    // Only the provider's error type/code goes into the message — never the body, which may echo input.
    let detail = '';
    try {
      const e = (JSON.parse(text) as { error?: { type?: unknown; code?: unknown; status?: unknown } }).error;
      detail = [e?.type, e?.code, e?.status].filter((v) => typeof v === 'string' && /^[\w.-]{1,60}$/.test(v)).join('/');
    } catch { /* not JSON */ }
    throw new HttpError(res.status, `${new URL(url).host} responded ${res.status}${detail ? ` (${detail})` : ''}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

/** One guarded call: breaker around retries around a timed request. */
export function guarded<T>(breaker: CircuitBreaker, fn: () => Promise<T>, retries = 2): Promise<T> {
  return breaker.exec(() => withRetry(fn, { retries }));
}
