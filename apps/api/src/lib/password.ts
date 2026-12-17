import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import bcrypt from 'bcryptjs';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;

// Native scrypt runs in the libuv thread pool, so hashing never blocks the event loop
// (bcryptjs computed in pure JS on the main thread and stalled every request on the pod).
const N = 16384, r = 8, p = 1, LEN = 32;
const opts = { N, r, p, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, LEN, opts);
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

/** Verifies scrypt hashes and legacy bcrypt hashes. `needsRehash` = legacy format, upgrade after a successful login. */
export async function verifyPassword(pw: string, stored: string): Promise<{ ok: boolean; needsRehash: boolean }> {
  if (stored.startsWith('scrypt$')) {
    const [, n, rr, pp, salt, key] = stored.split('$');
    const expected = Buffer.from(key ?? '', 'base64');
    if (!n || !rr || !pp || !salt || expected.length === 0) return { ok: false, needsRehash: false };
    const got = await scrypt(pw, Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(rr), p: Number(pp), maxmem: 64 * 1024 * 1024 });
    return { ok: got.length === expected.length && timingSafeEqual(got, expected), needsRehash: false };
  }
  if (stored.startsWith('$2')) return { ok: await bcrypt.compare(pw, stored), needsRehash: true };
  return { ok: false, needsRehash: false };
}
