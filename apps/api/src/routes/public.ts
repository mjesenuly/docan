import type { FastifyInstance } from 'fastify';
import { cached, invalidateSeller, shopKey } from '../lib/cache.js';
import { createOrder, publicOrder, type OrderRow } from '../lib/orders.js';
import { enqueueClick } from '../lib/clicks.js';
import { FieldError, NON_BLANK, normalizeKzPhone } from '../lib/validate.js';
import type { Deps } from '../app.js';

interface Shop {
  handle: string; displayName: string; bio: string; kaspiLink: string | null; avatarUrl: string | null;
  links: { id: string; title: string; url: string }[];
  products: { id: string; title: string; priceKzt: number; description: string; imageUrl: string | null; stock: number | null; inStock: boolean }[];
}

export async function loadShop(deps: Deps, handle: string): Promise<Shop | null> {
  const s = await deps.db.query('SELECT id, handle, display_name, bio, kaspi_link, avatar_url FROM seller WHERE handle = $1', [handle]);
  const seller = s.rows[0];
  if (!seller) return null;
  const [links, products] = await Promise.all([
    deps.db.query('SELECT id, title, url FROM link WHERE seller_id = $1 ORDER BY position, id', [seller.id]),
    deps.db.query('SELECT id, title, price_kzt, description, image_url, stock FROM product WHERE seller_id = $1 AND is_active ORDER BY id', [seller.id]),
  ]);
  return {
    handle: seller.handle, displayName: seller.display_name, bio: seller.bio, kaspiLink: seller.kaspi_link, avatarUrl: seller.avatar_url,
    links: links.rows,
    products: products.rows.map((p) => ({ id: p.id, title: p.title, priceKzt: p.price_kzt, description: p.description, imageUrl: p.image_url, stock: p.stock, inStock: p.stock === null || p.stock > 0 })),
  };
}

export async function publicRoutes(app: FastifyInstance, deps: Deps) {
  const { db } = deps;

  app.get<{ Params: { handle: string } }>('/public/shops/:handle', async (req, reply) => {
    const { value, hit } = await cached(deps.redis, shopKey(req.params.handle.toLowerCase()), 60, () => loadShop(deps, req.params.handle.toLowerCase()));
    // no-cache: the browser revalidates every time, so stock and prices are never stale (#123). Redis still serves the hot read.
    reply.header('x-cache', hit ? 'HIT' : 'MISS').header('cache-control', 'public, no-cache');
    if (!value) return reply.code(404).send({ error: 'not_found' });
    return value;
  });

  app.post<{ Params: { handle: string }; Body: { productId: string; buyerName: string; buyerPhone: string; quantity: number } }>('/public/shops/:handle/orders', {
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    schema: {
      headers: { type: 'object', required: ['idempotency-key'], properties: { 'idempotency-key': { type: 'string', minLength: 8, maxLength: 80 } } },
      body: { type: 'object', required: ['productId', 'buyerName', 'buyerPhone', 'quantity'], additionalProperties: false, properties: {
        productId: { type: 'string', pattern: '^[0-9]+$' }, buyerName: { type: 'string', minLength: 2, maxLength: 80, pattern: NON_BLANK },
        buyerPhone: { type: 'string', minLength: 10, maxLength: 25 }, quantity: { type: 'integer', minimum: 1, maximum: 100 } } },
    },
  }, async (req, reply) => {
    const buyerPhone = normalizeKzPhone(req.body.buyerPhone);
    if (!buyerPhone) throw new FieldError('buyerPhone', 'Kazakhstan mobile number expected');
    const buyerName = req.body.buyerName.trim().replace(/\s+/g, ' ');
    if (buyerName.length < 2) throw new FieldError('buyerName', 'Name must be at least 2 characters');
    const res = await createOrder(db, { handle: req.params.handle.toLowerCase(), ...req.body, buyerName, buyerPhone, idempotencyKey: String(req.headers['idempotency-key']) });
    if (!res) return reply.code(404).send({ error: 'product_not_found' });
    if ('error' in res) return reply.code(409).send({ error: res.error, field: 'quantity', message: 'Not enough items left' });
    if (res.stockChanged) await invalidateSeller(db, deps.redis, res.order.seller_id);
    if (res.created) await deps.notifyQueue.add('new-order', { kind: 'new-order', orderId: res.order.id }, { jobId: `new-order-${res.order.id}` });
    return reply.code(res.created ? 201 : 200).send(publicOrder(res.order));
  });

  app.get<{ Params: { token: string } }>('/public/orders/:token', async (req, reply) => {
    const r = await db.query<OrderRow>('SELECT o.*, p.title AS product_title FROM orders o JOIN product p ON p.id = o.product_id WHERE o.public_token = $1', [req.params.token]);
    if (!r.rows[0]) return reply.code(404).send({ error: 'not_found' });
    return publicOrder(r.rows[0]);
  });

  app.post<{ Params: { token: string } }>('/public/orders/:token/checkout', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const r = await db.query<OrderRow>('SELECT o.*, p.title AS product_title FROM orders o JOIN product p ON p.id = o.product_id WHERE o.public_token = $1', [req.params.token]);
    const o = r.rows[0];
    if (!o) return reply.code(404).send({ error: 'not_found' });
    // Pay only after the seller accepts; accepted is final, so a declined order can never reach checkout.
    if (o.status !== 'accepted') return reply.code(409).send({ error: o.status === 'new' ? 'order_not_accepted' : 'order_not_payable' });
    try {
      const session = await deps.stripe.createCheckout({ orderToken: o.public_token, title: o.product_title ?? 'Docan order', amountKzt: o.amount_kzt, idempotencyKey: `checkout-${o.public_token}` });
      await db.query('INSERT INTO payment (order_id, stripe_session_id, amount_kzt) VALUES ($1,$2,$3) ON CONFLICT (stripe_session_id) DO NOTHING', [o.id, session.id, o.amount_kzt]);
      return { url: session.url };
    } catch (err) {
      req.log.warn({ err: (err as Error).message }, 'checkout unavailable');
      // Degrade gracefully: the order stays valid and the seller can take Kaspi instead.
      return reply.code(503).send({ error: 'payments_unavailable' });
    }
  });

  app.post<{ Params: { handle: string }; Body: { target: string; utmSource?: string; utmCampaign?: string } }>('/public/shops/:handle/clicks', {
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', required: ['target'], additionalProperties: false, properties: {
      target: { type: 'string', maxLength: 40 }, utmSource: { type: 'string', maxLength: 60 }, utmCampaign: { type: 'string', maxLength: 60 } } } },
  }, async (req, reply) => {
    await enqueueClick(db, deps.redis, { handle: req.params.handle.toLowerCase(), target: req.body.target, utmSource: req.body.utmSource ?? null, utmCampaign: req.body.utmCampaign ?? null });
    return reply.code(204).send();
  });
}
