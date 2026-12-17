import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { setup, teardown } from './helpers.js';

describe('password hashing (#84)', () => {
  it('scrypt hashes verify, reject wrong passwords and are salted', async () => {
    const a = await hashPassword('correct horse'); const b = await hashPassword('correct horse');
    expect(a.startsWith('scrypt$16384$8$1$')).toBe(true);
    expect(a).not.toBe(b);
    expect(await verifyPassword('correct horse', a)).toEqual({ ok: true, needsRehash: false });
    expect((await verifyPassword('wrong horse', a)).ok).toBe(false);
    expect((await verifyPassword('x', 'garbage')).ok).toBe(false);
  });

  it('does not block the event loop while hashing', async () => {
    let ticks = 0;
    const timer = setInterval(() => { ticks++; }, 1);
    await Promise.all(Array.from({ length: 8 }, () => hashPassword('pw-pw-pw-pw')));
    clearInterval(timer);
    expect(ticks).toBeGreaterThan(5);
  });
});

describe('legacy bcrypt accounts are upgraded on login', () => {
  let app: FastifyInstance; let deps: Deps;
  beforeAll(async () => { ({ app, deps } = await setup()); });
  afterAll(() => teardown(app, deps));
  it('logs in with a bcrypt hash and rewrites it as scrypt', async () => {
    await deps.db.query(`INSERT INTO seller (email, password_hash, handle) VALUES ('old@example.com', $1, 'old_shop')`, [await bcrypt.hash('password123', 4)]);
    const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'old@example.com', password: 'password123' } });
    expect(login.statusCode).toBe(200);
    const h = (await deps.db.query(`SELECT password_hash FROM seller WHERE email = 'old@example.com'`)).rows[0].password_hash;
    expect(h.startsWith('scrypt$')).toBe(true);
    const again = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'old@example.com', password: 'password123' } });
    expect(again.statusCode).toBe(200);
    expect((await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'old@example.com', password: 'nope-nope' } })).statusCode).toBe(401);
  });
});
