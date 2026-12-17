import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, signup, teardown } from './helpers.js';
import { handleNotify } from '../src/notify.js';
import { mockTelegramOutbox } from '../src/lib/telegram.js';

let app: FastifyInstance; let deps: Deps; let a: string; let b: string; let pa: string; let pb: string;
beforeAll(async () => {
  ({ app, deps } = await setup());
  a = await signup(app, 'num_a'); b = await signup(app, 'num_b');
  pa = (await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: a }, payload: { title: 'A', priceKzt: 100 } })).json().id;
  pb = (await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: b }, payload: { title: 'B', priceKzt: 100 } })).json().id;
});
afterAll(() => teardown(app, deps));

const order = (shop: string, productId: string, key: string, extra: Record<string, unknown> = {}) =>
  app.inject({ method: 'POST', url: `/api/v1/public/shops/${shop}/orders`, headers: { 'idempotency-key': key },
    payload: { productId, buyerName: 'Айгерим', buyerPhone: '+7 701 123 45 67', quantity: 1, ...extra } });

describe('per-shop order numbers (#52)', () => {
  it('each shop counts its own orders 1, 2, 3 without gaps', async () => {
    await order('num_a', pa, 'n-a-0001');
    await order('num_b', pb, 'n-b-0001');
    await order('num_a', pa, 'n-a-0002');
    await order('num_a', pa, 'n-a-0002'); // idempotent repeat must not consume a number
    await order('num_b', pb, 'n-b-0002');
    await order('num_a', pa, 'n-a-0003');
    const nums = async (cookie: string) => (await app.inject({ url: '/api/v1/me/orders', headers: { cookie } })).json().map((o: { number: number }) => o.number).sort();
    expect(await nums(a)).toEqual([1, 2, 3]);
    expect(await nums(b)).toEqual([1, 2]);
  });

  it('concurrent orders get unique consecutive numbers', async () => {
    const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => order('num_b', pb, `n-b-conc-${i}`)));
    const numbers = rs.map((r) => r.json().number).sort((x: number, y: number) => x - y);
    expect(numbers).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('buyer page and Telegram show the shop number', async () => {
    const r = await order('num_a', pa, 'n-a-0004');
    expect(r.json().number).toBe(4);
    const id = (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [r.json().token])).rows[0].id;
    await deps.db.query('UPDATE seller SET telegram_chat_id = 4242 WHERE handle = $1', ['num_a']);
    await handleNotify(deps, { kind: 'new-order', orderId: id });
    expect(mockTelegramOutbox.at(-1)?.text).toContain('Новый заказ #4');
  });
});

describe('field validation (#53)', () => {
  it('normalises Kazakhstan phone formats', async () => {
    for (const [input, i] of [['87011234567', 1], ['+7 (701) 123-45-67', 2], ['7011234567', 3]] as const) {
      const r = await order('num_a', pa, `ph-ok-000${i}`, { buyerPhone: input });
      expect(r.statusCode).toBe(201);
      const phone = (await deps.db.query('SELECT buyer_phone FROM orders WHERE public_token = $1', [r.json().token])).rows[0].buyer_phone;
      expect(phone).toBe('+77011234567');
    }
  });

  it('rejects bad buyer input with a field name', async () => {
    for (const [extra, field] of [[{ buyerPhone: '12345' }, 'buyerPhone'], [{ buyerPhone: '+1 202 555 0101' }, 'buyerPhone'],
      [{ buyerName: ' ' }, 'buyerName'], [{ quantity: 0 }, 'quantity'], [{ quantity: 101 }, 'quantity']] as const) {
      const r = await order('num_a', pa, `bad-${field}-${JSON.stringify(extra).length}`, extra);
      expect(r.statusCode, JSON.stringify(extra)).toBe(400);
      expect(r.json().field, JSON.stringify(extra)).toBe(field);
    }
  });

  it('validates product, profile and signup fields', async () => {
    const bad = async (method: 'POST' | 'PATCH', url: string, payload: object, cookie = a) => (await app.inject({ method, url, headers: { cookie }, payload })).json().field;
    expect(await bad('POST', '/api/v1/me/products', { title: '   ', priceKzt: 100 })).toBe('title');
    expect(await bad('POST', '/api/v1/me/products', { title: 'Торт', priceKzt: 0 })).toBe('priceKzt');
    expect(await bad('POST', '/api/v1/me/products', { title: 'Торт', priceKzt: 12.5 })).toBe('priceKzt');
    expect(await bad('PATCH', '/api/v1/me', { kaspiLink: 'https://evil.example.com/pay' })).toBe('kaspiLink');
    expect((await app.inject({ method: 'PATCH', url: '/api/v1/me', headers: { cookie: a }, payload: { kaspiLink: 'https://pay.kaspi.kz/pay/abc123' } })).statusCode).toBe(204);
    expect(await bad('POST', '/api/v1/auth/signup', { email: 'x@example.com', password: 'password123', handle: 'Bad Handle' })).toBe('handle');
    expect(await bad('POST', '/api/v1/auth/signup', { email: 'not-an-email', password: 'password123', handle: 'good_one' })).toBe('email');
    expect(await bad('POST', '/api/v1/auth/signup', { email: 'y@example.com', password: 'short', handle: 'good_two' })).toBe('password');
  });
});
