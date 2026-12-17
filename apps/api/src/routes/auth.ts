import type { FastifyInstance } from 'fastify';
import { issueSession, SESSION_COOKIE } from '../lib/auth.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import type { Deps } from '../app.js';

const HANDLE = '^[a-z0-9_]{3,30}$';
const EMAIL = '^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$';

export async function authRoutes(app: FastifyInstance, deps: Deps) {
  const cookieOpts = { path: '/', httpOnly: true, sameSite: 'lax' as const, secure: deps.cfg.env === 'production', maxAge: 7 * 24 * 3600 };
  const authLimit = { rateLimit: { max: 10, timeWindow: '1 minute' } };

  app.post<{ Body: { email: string; password: string; handle: string; ref?: string } }>('/auth/signup', {
    config: authLimit,
    schema: { body: { type: 'object', required: ['email', 'password', 'handle'], additionalProperties: false, properties: {
      email: { type: 'string', pattern: EMAIL, maxLength: 200 }, password: { type: 'string', minLength: 8, maxLength: 200 },
      handle: { type: 'string', pattern: HANDLE }, ref: { type: 'string', maxLength: 30 } } } },
  }, async (req, reply) => {
    const { email, password, handle, ref } = req.body;
    const hash = await hashPassword(password);
    const r = await deps.db.query<{ id: string }>(
      `INSERT INTO seller (email, password_hash, handle, display_name, referred_by_handle) VALUES (lower($1), $2, $3, $3, $4)
       ON CONFLICT DO NOTHING RETURNING id`, [email, hash, handle, ref ?? null]);
    const id = r.rows[0]?.id;
    if (!id) return reply.code(409).send({ error: 'email_or_handle_taken' });
    reply.setCookie(SESSION_COOKIE, await issueSession(deps.cfg.sessionSecret, id), cookieOpts);
    return reply.code(201).send({ id, handle });
  });

  app.post<{ Body: { email: string; password: string } }>('/auth/login', {
    config: authLimit,
    schema: { body: { type: 'object', required: ['email', 'password'], additionalProperties: false, properties: {
      email: { type: 'string', maxLength: 200 }, password: { type: 'string', maxLength: 200 } } } },
  }, async (req, reply) => {
    const r = await deps.db.query<{ id: string; handle: string; password_hash: string }>('SELECT id, handle, password_hash FROM seller WHERE email = lower($1)', [req.body.email]);
    const s = r.rows[0];
    const v = s ? await verifyPassword(req.body.password, s.password_hash) : { ok: false, needsRehash: false };
    if (!s || !v.ok) return reply.code(401).send({ error: 'invalid_credentials' });
    if (v.needsRehash) await deps.db.query('UPDATE seller SET password_hash = $2 WHERE id = $1', [s.id, await hashPassword(req.body.password)]);
    reply.setCookie(SESSION_COOKIE, await issueSession(deps.cfg.sessionSecret, s.id), cookieOpts);
    return { id: s.id, handle: s.handle };
  });

  app.post('/auth/logout', async (_req, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(204).send();
  });
}
