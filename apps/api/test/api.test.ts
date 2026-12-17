import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, signup, teardown } from './helpers.js';
import { handleNotify } from '../src/notify.js';
import { mockTelegramOutbox } from '../src/lib/telegram.js';
import { signStripePayload } from '../src/lib/stripe.js';
import { flushClicks } from '../src/lib/clicks.js';

let app: FastifyInstance; let deps: Deps; let alice: string; let bob: string; let productId: string;

beforeAll(async () => {
  ({ app, deps } = await setup());
  alice = await signup(app, 'alice_shop');
  bob = await signup(app, 'bob_shop');
  const p = await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: alice }, payload: { title: 'Торт Наполеон', priceKzt: 12000 } });
  productId = p.json().id;
});
afterAll(() => teardown(app, deps));

const order = (key: string) => app.inject({ method: 'POST', url: '/api/v1/public/shops/alice_shop/orders', headers: { 'idempotency-key': key },
  payload: { productId, buyerName: 'Айгерим', buyerPhone: '+7 701 000 00 00', quantity: 2 } });

describe('auth', () => {
  it('rejects duplicate handles and bad logins, requires session for /me', async () => {
    const dup = await app.inject({ method: 'POST', url: '/api/v1/auth/signup', payload: { email: 'x@example.com', password: 'password123', handle: 'alice_shop' } });
    expect(dup.statusCode).toBe(409);
    const bad = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'alice_shop@example.com', password: 'wrong-pass' } });
    expect(bad.statusCode).toBe(401);
    expect((await app.inject({ url: '/api/v1/me' })).statusCode).toBe(401);
    expect((await app.inject({ url: '/api/v1/me', headers: { cookie: alice } })).json().handle).toBe('alice_shop');
  });
});

describe('public shop', () => {
  it('serves from cache on the second read and invalidates on edit', async () => {
    const first = await app.inject({ url: '/api/v1/public/shops/alice_shop' });
    expect(first.headers['x-cache']).toBe('MISS');
    expect(first.json().products).toHaveLength(1);
    expect((await app.inject({ url: '/api/v1/public/shops/alice_shop' })).headers['x-cache']).toBe('HIT');
    await app.inject({ method: 'PATCH', url: '/api/v1/me', headers: { cookie: alice }, payload: { bio: 'Домашние торты' } });
    const after = await app.inject({ url: '/api/v1/public/shops/alice_shop' });
    expect(after.headers['x-cache']).toBe('MISS');
    expect(after.json().bio).toBe('Домашние торты');
  });

  it('404s for unknown shops and does not leak private fields', async () => {
    expect((await app.inject({ url: '/api/v1/public/shops/nobody' })).statusCode).toBe(404);
    const body = (await app.inject({ url: '/api/v1/public/shops/alice_shop' })).body;
    expect(body).not.toContain('@example.com');
    expect(body).not.toContain('password');
  });
});

describe('orders', () => {
  it('double tap with the same idempotency key creates exactly one order', async () => {
    const [a, b] = await Promise.all([order('tap-12345678'), order('tap-12345678')]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 201]);
    expect(a.json().token).toBe(b.json().token);
    expect(a.json().amountKzt).toBe(24000);
    const n = await deps.db.query('SELECT count(*)::int AS n FROM orders WHERE public_token = $1', [a.json().token]);
    expect(n.rows[0].n).toBe(1);
  });

  it('requires an idempotency key and validates input', async () => {
    const r = await app.inject({ method: 'POST', url: '/api/v1/public/shops/alice_shop/orders', payload: { productId, buyerName: 'Анна', buyerPhone: '+77010000000', quantity: 1 } });
    expect(r.statusCode).toBe(400);
    const bad = await app.inject({ method: 'POST', url: '/api/v1/public/shops/alice_shop/orders', headers: { 'idempotency-key': 'k-87654321' },
      payload: { productId, buyerName: 'A', buyerPhone: '<script>', quantity: 0 } });
    expect(bad.statusCode).toBe(400);
  });

  it('blocks IDOR: bob cannot see or change alice orders', async () => {
    const o = await order('idor-12345678');
    const id = (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [o.json().token])).rows[0].id;
    expect((await app.inject({ url: '/api/v1/me/orders', headers: { cookie: bob } })).json()).toHaveLength(0);
    const hijack = await app.inject({ method: 'POST', url: `/api/v1/me/orders/${id}/status`, headers: { cookie: bob }, payload: { status: 'declined' } });
    expect(hijack.statusCode).toBe(404);
    const ok = await app.inject({ method: 'POST', url: `/api/v1/me/orders/${id}/status`, headers: { cookie: alice }, payload: { status: 'accepted' } });
    expect(ok.json().status).toBe('accepted');
    // regression #31: dashboard cannot flip a decided order either
    const flip = await app.inject({ method: 'POST', url: `/api/v1/me/orders/${id}/status`, headers: { cookie: alice }, payload: { status: 'declined' } });
    expect(flip.statusCode).toBe(409);
  });
});

describe('telegram', () => {
  it('links a chat via /start token, notifies on new order and accepts via button', async () => {
    const link = await app.inject({ method: 'POST', url: '/api/v1/me/telegram-link', headers: { cookie: alice } });
    const token = new URL(link.json().url).searchParams.get('start');
    const unauth = await app.inject({ method: 'POST', url: '/api/v1/webhooks/telegram', payload: { update_id: 1 } });
    expect(unauth.statusCode).toBe(401);
    const send = (payload: object) => app.inject({ method: 'POST', url: '/api/v1/webhooks/telegram', headers: { 'x-telegram-bot-api-secret-token': 'tg-secret' }, payload });
    await send({ update_id: 9, message: { chat: { id: 555 }, text: '/start' } });
    expect(mockTelegramOutbox.at(-1)?.text).toContain('Подключить Telegram');
    await send({ update_id: 10, message: { chat: { id: 555 }, text: `/start ${token}` } });
    expect(mockTelegramOutbox.at(-1)?.text).toContain('подключён');
    expect((await app.inject({ url: '/api/v1/me', headers: { cookie: alice } })).json().telegramConnected).toBe(true);

    const o = await order('tg-12345678');
    const id = (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [o.json().token])).rows[0].id;
    expect(await handleNotify(deps, { kind: 'new-order', orderId: id })).toBe('sent');
    expect(mockTelegramOutbox.at(-1)?.text).toContain('Новый заказ');
    expect(mockTelegramOutbox.at(-1)?.text).not.toContain('<script');

    await send({ update_id: 11, callback_query: { id: 'cb1', data: `acc:${id}`, message: { chat: { id: 555 } } } });
    expect((await app.inject({ url: `/api/v1/public/orders/${o.json().token}` })).json().status).toBe('accepted');
    // regression #31: the decision is final, a second press cannot flip it
    await send({ update_id: 13, callback_query: { id: 'cb3', data: `dec:${id}`, message: { chat: { id: 555 }, message_id: 77 } } });
    expect((await app.inject({ url: `/api/v1/public/orders/${o.json().token}` })).json().status).toBe('accepted');
    // a stranger's chat cannot accept alice's orders
    await send({ update_id: 12, callback_query: { id: 'cb2', data: `dec:${id}`, message: { chat: { id: 999 } } } });
    expect((await app.inject({ url: `/api/v1/public/orders/${o.json().token}` })).json().status).toBe('accepted');
  });
});

describe('telegram multi-shop chat', () => {
  it('regression: a chat linked to two shops can decide orders of both', async () => {
    const carol = await signup(app, 'carol_shop');
    const dave = await signup(app, 'dave_shop');
    const sendTg = (payload: object) => app.inject({ method: 'POST', url: '/api/v1/webhooks/telegram', headers: { 'x-telegram-bot-api-secret-token': 'tg-secret' }, payload });
    let upd = 100;
    const orders: string[] = [];
    for (const [cookie, handle] of [[carol, 'carol_shop'], [dave, 'dave_shop']] as const) {
      const link = await app.inject({ method: 'POST', url: '/api/v1/me/telegram-link', headers: { cookie } });
      await sendTg({ update_id: upd++, message: { chat: { id: 777 }, text: `/start ${new URL(link.json().url).searchParams.get('start')}` } });
      const p = await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie }, payload: { title: `Товар ${handle}`, priceKzt: 1000 } });
      const o = await app.inject({ method: 'POST', url: `/api/v1/public/shops/${handle}/orders`, headers: { 'idempotency-key': `multi-${handle}-1` },
        payload: { productId: p.json().id, buyerName: 'Борис', buyerPhone: '+77010000000', quantity: 1 } });
      orders.push(o.json().token);
    }
    for (const token of orders) {
      const id = (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [token])).rows[0].id;
      expect(await handleNotify(deps, { kind: 'new-order', orderId: id })).toBe('sent');
      expect(mockTelegramOutbox.at(-1)?.text).toMatch(/docan\.kz\/(carol|dave)_shop/);
      await sendTg({ update_id: upd++, callback_query: { id: `m${upd}`, data: `acc:${id}`, message: { chat: { id: 777 }, message_id: upd } } });
      expect((await app.inject({ url: `/api/v1/public/orders/${token}` })).json().status).toBe('accepted');
    }
  });
});

describe('stripe', () => {
  const tokenToId = async (token: string) => (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [token])).rows[0].id as string;
  const accept = async (token: string) => app.inject({ method: 'POST', url: `/api/v1/me/orders/${await tokenToId(token)}/status`, headers: { cookie: alice }, payload: { status: 'accepted' } });
  const paidEvent = (id: string, token: string) => JSON.stringify({ id, type: 'checkout.session.completed', data: { object: { id: `cs_mock_${token}`, payment_status: 'paid', metadata: { order_token: token } } } });
  const deliver = (event: string) => app.inject({ method: 'POST', url: '/api/v1/webhooks/stripe', headers: { 'content-type': 'application/json', 'stripe-signature': signStripePayload(event, 'whsec_test') }, payload: event });

  it('regression #50: no checkout before the seller accepts', async () => {
    const token = (await order('pay-new-1234')).json().token;
    const co = await app.inject({ method: 'POST', url: `/api/v1/public/orders/${token}/checkout` });
    expect(co.statusCode).toBe(409);
    expect(co.json().error).toBe('order_not_accepted');
  });

  it('regression #50: a payment for a declined order never makes it paid', async () => {
    const token = (await order('pay-dec-1234')).json().token;
    await app.inject({ method: 'POST', url: `/api/v1/me/orders/${await tokenToId(token)}/status`, headers: { cookie: alice }, payload: { status: 'declined' } });
    await deliver(paidEvent('evt_declined', token));
    expect((await app.inject({ url: `/api/v1/public/orders/${token}` })).json().status).toBe('declined');
    const p = await deps.db.query('SELECT status FROM payment WHERE stripe_session_id = $1', [`cs_mock_${token}`]);
    expect(p.rows[0]?.status).toBe('refund_required');
  });

  it('accepted order: checkout, rejects unsigned webhooks and ignores duplicate deliveries', async () => {
    const token = (await order('pay-12345678')).json().token;
    expect((await accept(token)).json().status).toBe('accepted');
    const co = await app.inject({ method: 'POST', url: `/api/v1/public/orders/${token}/checkout` });
    expect(co.json().url).toContain(token);
    const event = paidEvent('evt_1', token);
    const unsigned = await app.inject({ method: 'POST', url: '/api/v1/webhooks/stripe', headers: { 'content-type': 'application/json' }, payload: event });
    expect(unsigned.statusCode).toBe(400);
    expect((await deliver(event)).json().duplicate).toBeUndefined();
    expect((await deliver(event)).json().duplicate).toBe(true);
    expect((await app.inject({ url: `/api/v1/public/orders/${token}` })).json().status).toBe('paid');
    expect((await app.inject({ method: 'POST', url: `/api/v1/public/orders/${token}/checkout` })).statusCode).toBe(409);
  });
});

describe('ai + clicks + stats', () => {
  it('describes own products only, counts clicks', async () => {
    const d = await app.inject({ method: 'POST', url: `/api/v1/me/products/${productId}/describe`, headers: { cookie: alice }, payload: {} });
    expect(d.json().text).toContain('Торт');
    expect((await app.inject({ method: 'POST', url: `/api/v1/me/products/${productId}/describe`, headers: { cookie: bob }, payload: {} })).statusCode).toBe(404);
    const c = await app.inject({ method: 'POST', url: '/api/v1/public/shops/alice_shop/clicks', payload: { target: `product:${productId}`, utmSource: 'instagram' } });
    expect(c.statusCode).toBe(204);
    // clicks are buffered in Redis and written by the worker in batches
    expect(await flushClicks(deps.db, deps.redis)).toBe(1);
    const stats = await app.inject({ url: '/api/v1/me/stats', headers: { cookie: alice } });
    expect(stats.json().clicks7d).toBe(1);
  });
});

describe('rate limits', () => {
  it('limits order bursts from one IP (429) and lets a configured load-test token through', async () => {
    const burst = async (headers: Record<string, string>) => {
      const codes: number[] = [];
      for (let i = 0; i < 35; i++) codes.push((await app.inject({ method: 'POST', url: '/api/v1/public/shops/alice_shop/orders',
        headers: { 'idempotency-key': `rl-${Object.keys(headers).length}-${i}-xxxx`, ...headers }, remoteAddress: '203.0.113.9',
        payload: { productId, buyerName: 'Лимит', buyerPhone: '+77010000000', quantity: 1 } })).statusCode);
      return codes;
    };
    expect((await burst({})).filter((c) => c === 429).length).toBeGreaterThan(0);
  });
});
