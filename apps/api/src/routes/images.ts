import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { requireSeller } from '../lib/auth.js';
import { MAX_IMAGE_BYTES, MAX_IMAGES_PER_SELLER, sniffImage } from '../lib/images.js';
import type { Deps } from '../app.js';

export async function imageRoutes(app: FastifyInstance, deps: Deps) {
  // Raw bytes for uploads; scoped to this plugin so other routes keep the 64 KB JSON limit.
  for (const type of ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream']) {
    app.addContentTypeParser(type, { parseAs: 'buffer', bodyLimit: MAX_IMAGE_BYTES }, (_req, body, done) => done(null, body));
  }

  app.post('/me/images', {
    bodyLimit: MAX_IMAGE_BYTES,
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: requireSeller(deps.cfg.sessionSecret),
  }, async (req, reply) => {
    const buf = req.body as Buffer;
    const mime = Buffer.isBuffer(buf) ? sniffImage(buf) : null;
    if (!mime) return reply.code(415).send({ error: 'unsupported_image' });
    const count = await deps.db.query<{ n: number }>('SELECT count(*)::int AS n FROM image WHERE seller_id = $1', [req.sellerId]);
    if ((count.rows[0]?.n ?? 0) >= MAX_IMAGES_PER_SELLER) return reply.code(422).send({ error: 'image_quota_reached' });
    const token = randomBytes(18).toString('base64url');
    await deps.db.query('INSERT INTO image (token, seller_id, mime, bytes) VALUES ($1,$2,$3,$4)', [token, req.sellerId, mime, buf]);
    return reply.code(201).send({ url: `${deps.cfg.publicWebUrl}/api/v1/public/images/${token}` });
  });

  app.get<{ Params: { token: string } }>('/public/images/:token', async (req, reply) => {
    if (!/^[\w-]{20,40}$/.test(req.params.token)) return reply.code(404).send({ error: 'not_found' });
    const r = await deps.db.query<{ mime: string; bytes: Buffer }>('SELECT mime, bytes FROM image WHERE token = $1', [req.params.token]);
    const img = r.rows[0];
    if (!img) return reply.code(404).send({ error: 'not_found' });
    // Tokens are immutable: browsers and the ingress may cache for a year.
    return reply
      .header('content-type', img.mime)
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('x-content-type-options', 'nosniff')
      .header('content-security-policy', "default-src 'none'")
      .send(img.bytes);
  });
}
