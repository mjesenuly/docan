import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { requireSeller } from '../lib/auth.js';
import { shopKey } from '../lib/cache.js';
import { decideOrder, type SellerOrderStatus } from '../lib/orders.js';
import { expireOpenCheckouts } from '../lib/checkout-close.js';
import { KASPI_LINK, NON_BLANK } from '../lib/validate.js';
import type { Deps } from '../app.js';

const productBody = { type: 'object', additionalProperties: false, properties: {
  title: { type: 'string', minLength: 1, maxLength: 120, pattern: NON_BLANK }, priceKzt: { type: 'integer', minimum: 1, maximum: 100000000 },
  description: { type: 'string', maxLength: 1000 }, imageUrl: { type: 'string', format: 'uri', pattern: '^https?://', maxLength: 500 }, isActive: { type: 'boolean' },
  stock: { anyOf: [{ type: 'null' }, { type: 'integer', minimum: 0, maximum: 100000 }] } } };

interface ProductBody { title?: string; priceKzt?: number; description?: string; imageUrl?: string; isActive?: boolean; stock?: number | null }

export async function meRoutes(app: FastifyInstance, deps: Deps) {
  const { db, redis } = deps;
  app.addHook('preHandler', requireSeller(deps.cfg.sessionSecret));
  const invalidate = async (sellerId: string) => {
    const r = await db.query<{ handle: string }>('SELECT handle FROM seller WHERE id = $1', [sellerId]);
    if (r.rows[0]) await redis.del(shopKey(r.rows[0].handle)).catch(() => undefined);
  };

  app.get('/me', async (req) => {
    const r = await db.query('SELECT id, email, handle, display_name, bio, kaspi_link, avatar_url, telegram_chat_id IS NOT NULL AS telegram_connected FROM seller WHERE id = $1', [req.sellerId]);
    const s = r.rows[0];
    return { id: s.id, email: s.email, handle: s.handle, displayName: s.display_name, bio: s.bio, kaspiLink: s.kaspi_link, avatarUrl: s.avatar_url, telegramConnected: s.telegram_connected };
  });

  app.patch<{ Body: { displayName?: string; bio?: string; kaspiLink?: string | null; avatarUrl?: string | null } }>('/me', {
    schema: { body: { type: 'object', additionalProperties: false, properties: {
      displayName: { type: 'string', minLength: 1, maxLength: 80, pattern: NON_BLANK }, bio: { type: 'string', maxLength: 300 },
      kaspiLink: { anyOf: [{ type: 'string', pattern: KASPI_LINK, maxLength: 300 }, { type: 'null' }] },
      avatarUrl: { anyOf: [{ type: 'string', format: 'uri', pattern: '^https?://', maxLength: 500 }, { type: 'null' }] } } } },
  }, async (req, reply) => {
    const b = req.body;
    await db.query(`UPDATE seller SET display_name = COALESCE($2, display_name), bio = COALESCE($3, bio),
      kaspi_link = CASE WHEN $5 THEN $4 ELSE kaspi_link END,
      avatar_url = CASE WHEN $7 THEN $6 ELSE avatar_url END WHERE id = $1`,
      [req.sellerId, b.displayName ?? null, b.bio ?? null, b.kaspiLink ?? null, 'kaspiLink' in b, b.avatarUrl ?? null, 'avatarUrl' in b]);
    await invalidate(req.sellerId!);
    return reply.code(204).send();
  });

  app.get('/me/products', async (req) => {
    const r = await db.query('SELECT id, title, price_kzt, description, image_url, is_active, stock FROM product WHERE seller_id = $1 ORDER BY id', [req.sellerId]);
    return r.rows.map((p) => ({ id: p.id, title: p.title, priceKzt: p.price_kzt, description: p.description, imageUrl: p.image_url, isActive: p.is_active, stock: p.stock }));
  });

  app.post<{ Body: ProductBody }>('/me/products', { schema: { body: { ...productBody, required: ['title', 'priceKzt'] } } }, async (req, reply) => {
    const count = await db.query<{ n: string }>('SELECT count(*) AS n FROM product WHERE seller_id = $1', [req.sellerId]);
    if (Number(count.rows[0]?.n) >= 50) return reply.code(422).send({ error: 'product_limit_reached' });
    const b = req.body;
    const r = await db.query<{ id: string }>('INSERT INTO product (seller_id, title, price_kzt, description, image_url, stock) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [req.sellerId, b.title, b.priceKzt, b.description ?? '', b.imageUrl ?? null, b.stock ?? null]);
    await invalidate(req.sellerId!);
    return reply.code(201).send({ id: r.rows[0]!.id });
  });

  app.patch<{ Params: { id: string }; Body: ProductBody }>('/me/products/:id', { schema: { body: productBody } }, async (req, reply) => {
    const b = req.body;
    const r = await db.query(`UPDATE product SET title = COALESCE($3,title), price_kzt = COALESCE($4,price_kzt), description = COALESCE($5,description),
      image_url = COALESCE($6,image_url), is_active = COALESCE($7,is_active),
      stock = CASE WHEN $9 THEN $8::int ELSE stock END WHERE id = $1 AND seller_id = $2`,
      [req.params.id, req.sellerId, b.title ?? null, b.priceKzt ?? null, b.description ?? null, b.imageUrl ?? null, b.isActive ?? null, b.stock ?? null, 'stock' in b]);
    if (!r.rowCount) return reply.code(404).send({ error: 'not_found' });
    await invalidate(req.sellerId!);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string }; Body: { notes?: string } }>('/me/products/:id/describe', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', additionalProperties: false, properties: { notes: { type: 'string', maxLength: 500 } } } },
  }, async (req, reply) => {
    const r = await db.query<{ title: string; price_kzt: number }>('SELECT title, price_kzt FROM product WHERE id = $1 AND seller_id = $2', [req.params.id, req.sellerId]);
    const p = r.rows[0];
    if (!p) return reply.code(404).send({ error: 'not_found' });
    return deps.ai.describeProduct({ title: p.title, priceKzt: p.price_kzt, notes: req.body?.notes });
  });

  app.get('/me/orders', async (req) => {
    const r = await db.query(`SELECT o.id, o.number, o.public_token, o.buyer_name, o.buyer_phone, o.quantity, o.amount_kzt, o.status, o.created_at, p.title
      FROM orders o JOIN product p ON p.id = o.product_id WHERE o.seller_id = $1 ORDER BY o.created_at DESC LIMIT 100`, [req.sellerId]);
    return r.rows.map((o) => ({ id: o.id, number: o.number, token: o.public_token, buyerName: o.buyer_name, buyerPhone: o.buyer_phone, quantity: o.quantity,
      amountKzt: o.amount_kzt, status: o.status, productTitle: o.title, createdAt: o.created_at }));
  });

  app.post<{ Params: { id: string }; Body: { status: SellerOrderStatus } }>('/me/orders/:id/status', {
    schema: { body: { type: 'object', required: ['status'], additionalProperties: false, properties: { status: { type: 'string', enum: ['accepted', 'declined', 'paid', 'cancelled'] } } } },
  }, async (req, reply) => {
    const res = await decideOrder(db, req.sellerId!, req.params.id, req.body.status);
    if ('error' in res) return reply.code(res.error === 'not_found' ? 404 : 409).send({ error: res.error });
    if (res.order.status === 'paid' || res.order.status === 'cancelled') await expireOpenCheckouts(deps, res.order.id, req.log);
    if (res.order.status === 'declined' || res.order.status === 'cancelled') await invalidate(req.sellerId!);
    return { id: res.order.id, number: res.order.number, status: res.order.status };
  });

  app.post('/me/telegram-link', async (req) => {
    const token = randomBytes(12).toString('base64url');
    await db.query('UPDATE seller SET telegram_link_token = $2 WHERE id = $1', [req.sellerId, token]);
    return { url: `https://t.me/${deps.cfg.telegramBotUsername}?start=${token}` };
  });

  app.get('/me/stats', async (req) => {
    const [clicks, orders] = await Promise.all([
      db.query<{ n: string }>(`SELECT count(*) AS n FROM click WHERE seller_id = $1 AND created_at > now() - interval '7 days'`, [req.sellerId]),
      db.query<{ status: string; n: string }>('SELECT status, count(*) AS n FROM orders WHERE seller_id = $1 GROUP BY status', [req.sellerId]),
    ]);
    return { clicks7d: Number(clicks.rows[0]?.n ?? 0), ordersByStatus: Object.fromEntries(orders.rows.map((r) => [r.status, Number(r.n)])) };
  });
}
