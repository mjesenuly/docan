import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, signup, teardown } from './helpers.js';
import { mockTelegramOutbox } from '../src/lib/telegram.js';
import { mockExpiredCheckouts, signStripePayload } from '../src/lib/stripe.js';

let app: FastifyInstance; let deps: Deps; let erin: string; let frank: string; let productId: string;

beforeAll(async () => {
  ({ app, deps } = await setup());
  erin = await signup(app, 'erin_shop');
  frank = await signup(app, 'frank_shop');
  productId = (await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: erin }, payload: { title: 'Шарф', priceKzt: 2990 } })).json().id;
});
afterAll(() => teardown(app, deps));

let n = 0;
const newOrder = async () => {
  const o = await app.inject({ method: 'POST', url: '/api/v1/public/shops/erin_shop/orders', headers: { 'idempotency-key': `close-${++n}-xxxxxxxx` },
    payload: { productId, buyerName: 'Айгерим', buyerPhone: '+77010000000', quantity: 1 } });
  const token = o.json().token as string;
  const id = (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [token])).rows[0].id as string;
  return { token, id };
};
const setStatus = (id: string, status: string, cookie = erin) =>
  app.inject({ method: 'POST', url: `/api/v1/me/orders/${id}/status`, headers: { cookie }, payload: { status } });
const publicStatus = async (token: string) => (await app.inject({ url: `/api/v1/public/orders/${token}` })).json().status;

describe('#96 seller closes an accepted order', () => {
  it('marks an accepted order paid (Kaspi) — final, no card checkout after', async () => {
    const o = await newOrder();
    await setStatus(o.id, 'accepted');
    const r = await setStatus(o.id, 'paid');
    expect(r.statusCode).toBe(200);
    expect(await publicStatus(o.token)).toBe('paid');
    expect((await app.inject({ method: 'POST', url: `/api/v1/public/orders/${o.token}/checkout` })).statusCode).toBe(409);
    expect((await setStatus(o.id, 'cancelled')).statusCode).toBe(409);
  });

  it('cancels an accepted order; a late card payment is flagged for refund, never paid', async () => {
    const o = await newOrder();
    await setStatus(o.id, 'accepted');
    expect((await setStatus(o.id, 'cancelled')).json().status).toBe('cancelled');
    expect(await publicStatus(o.token)).toBe('cancelled');
    const ev = JSON.stringify({ id: `evt_cancel_${o.id}`, type: 'checkout.session.completed', data: { object: { id: `cs_mock_${o.token}`, payment_status: 'paid', metadata: { order_token: o.token } } } });
    await app.inject({ method: 'POST', url: '/api/v1/webhooks/stripe', headers: { 'content-type': 'application/json', 'stripe-signature': signStripePayload(ev, 'whsec_test') }, payload: ev });
    expect(await publicStatus(o.token)).toBe('cancelled');
    expect((await deps.db.query('SELECT status FROM payment WHERE stripe_session_id = $1', [`cs_mock_${o.token}`])).rows[0]?.status).toBe('refund_required');
  });

  it('rejects paid/cancelled for a new order and for another seller', async () => {
    const o = await newOrder();
    expect((await setStatus(o.id, 'paid')).statusCode).toBe(409);
    expect((await setStatus(o.id, 'cancelled')).statusCode).toBe(409);
    await setStatus(o.id, 'accepted');
    expect((await setStatus(o.id, 'paid', frank)).statusCode).toBe(404);
    expect((await setStatus(o.id, 'bogus')).statusCode).toBe(400);
  });

  it('Telegram: accepting shows Paid/Cancel buttons; they work only from the seller chat', async () => {
    const sendTg = (payload: object) => app.inject({ method: 'POST', url: '/api/v1/webhooks/telegram', headers: { 'x-telegram-bot-api-secret-token': 'tg-secret' }, payload });
    const link = await app.inject({ method: 'POST', url: '/api/v1/me/telegram-link', headers: { cookie: erin } });
    await sendTg({ update_id: 9001, message: { chat: { id: 4242 }, text: `/start ${new URL(link.json().url).searchParams.get('start')}` } });
    const o = await newOrder();
    await sendTg({ update_id: 9002, callback_query: { id: 'c1', data: `acc:${o.id}`, message: { chat: { id: 4242 }, message_id: 5, text: 'Новый заказ' } } });
    const last = mockTelegramOutbox.at(-1)!;
    expect(last.buttons?.map((b) => b.callback_data)).toEqual([`paid:${o.id}`, `can:${o.id}`]);
    await sendTg({ update_id: 9003, callback_query: { id: 'c2', data: `paid:${o.id}`, message: { chat: { id: 1 }, message_id: 5 } } });
    expect(await publicStatus(o.token)).toBe('accepted');
    await sendTg({ update_id: 9004, callback_query: { id: 'c3', data: `paid:${o.id}`, message: { chat: { id: 4242 }, message_id: 5, text: 'Новый заказ' } } });
    expect(await publicStatus(o.token)).toBe('paid');
    expect(mockTelegramOutbox.at(-1)?.buttons ?? []).toEqual([]);
  });

  it('regression: closing an order expires its open card checkout so the buyer cannot pay twice', async () => {
    for (const [status, via] of [['paid', 'dashboard'], ['cancelled', 'dashboard']] as const) {
      const o = await newOrder();
      await setStatus(o.id, 'accepted');
      expect((await app.inject({ method: 'POST', url: `/api/v1/public/orders/${o.token}/checkout` })).statusCode).toBe(200);
      await setStatus(o.id, status);
      expect(mockExpiredCheckouts, via).toContain(`cs_mock_${o.token}`);
      const p = await deps.db.query('SELECT status FROM payment WHERE stripe_session_id = $1', [`cs_mock_${o.token}`]);
      expect(p.rows[0]?.status).toBe('expired');
    }
  });
});
