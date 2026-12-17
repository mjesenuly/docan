import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, signup, teardown } from './helpers.js';

// #110, from interviews: P02 sold one dress to two buyers; P08/P11/P14/P15 track stock by hand.
let app: FastifyInstance; let deps: Deps; let gina: string; let dress: string; let cake: string;

beforeAll(async () => {
  ({ app, deps } = await setup());
  gina = await signup(app, 'gina_shop');
  dress = (await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: gina }, payload: { title: 'Платье', priceKzt: 15000, stock: 1 } })).json().id;
  cake = (await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: gina }, payload: { title: 'Торт', priceKzt: 9000 } })).json().id;
});
afterAll(() => teardown(app, deps));

let n = 0;
const order = (productId: string, quantity = 1, key = `stock-${++n}-xxxxxxxx`) => app.inject({ method: 'POST', url: '/api/v1/public/shops/gina_shop/orders',
  headers: { 'idempotency-key': key }, payload: { productId, buyerName: 'Дана', buyerPhone: '+77010000000', quantity } });
const shopProduct = async (id: string) => (await app.inject({ url: '/api/v1/public/shops/gina_shop' })).json().products.find((p: { id: string }) => p.id === id);
const setStatus = async (token: string, status: string) => {
  const id = (await deps.db.query('SELECT id FROM orders WHERE public_token = $1', [token])).rows[0].id as string;
  return app.inject({ method: 'POST', url: `/api/v1/me/orders/${id}/status`, headers: { cookie: gina }, payload: { status } });
};

describe('#110 stock per product', () => {
  it('regression (found by E2E #123): the shop JSON is not cached by the browser, so stock is never stale', async () => {
    const r = await app.inject({ url: '/api/v1/public/shops/gina_shop' });
    expect(r.headers['cache-control']).toMatch(/no-cache/);
    expect(r.headers['cache-control']).not.toMatch(/max-age=[1-9]/);
  });

  it('the last item cannot be sold twice; a declined order returns it', async () => {
    expect(await shopProduct(dress)).toMatchObject({ inStock: true, stock: 1 });
    const first = await order(dress);
    expect(first.statusCode).toBe(201);
    expect(await shopProduct(dress)).toMatchObject({ inStock: false, stock: 0 });
    const second = await order(dress);
    expect(second.statusCode).toBe(409);
    expect(second.json().error).toBe('out_of_stock');
    await setStatus(first.json().token, 'declined');
    expect(await shopProduct(dress)).toMatchObject({ inStock: true, stock: 1 });
  });

  it('a repeated tap (same idempotency key) reserves stock once; cancelling an accepted order returns it', async () => {
    await app.inject({ method: 'PATCH', url: `/api/v1/me/products/${dress}`, headers: { cookie: gina }, payload: { stock: 2 } });
    const a = await order(dress, 1, 'same-key-12345678');
    const b = await order(dress, 1, 'same-key-12345678');
    expect(a.json().token).toBe(b.json().token);
    expect((await shopProduct(dress)).stock).toBe(1);
    await setStatus(a.json().token, 'accepted');
    await setStatus(a.json().token, 'cancelled');
    expect((await shopProduct(dress)).stock).toBe(2);
    expect((await order(dress, 3)).json().error).toBe('out_of_stock');
  });

  it('stock is optional: untracked products sell without limit; seller can switch tracking off; bad values rejected', async () => {
    expect(await shopProduct(cake)).toMatchObject({ inStock: true, stock: null });
    for (let i = 0; i < 3; i++) expect((await order(cake, 5)).statusCode).toBe(201);
    expect((await app.inject({ method: 'PATCH', url: `/api/v1/me/products/${dress}`, headers: { cookie: gina }, payload: { stock: null } })).statusCode).toBe(204);
    expect((await shopProduct(dress)).stock).toBeNull();
    const bad = await app.inject({ method: 'PATCH', url: `/api/v1/me/products/${dress}`, headers: { cookie: gina }, payload: { stock: -1 } });
    expect(bad.statusCode).toBe(400);
    const mine = (await app.inject({ url: '/api/v1/me/products', headers: { cookie: gina } })).json();
    expect(mine.find((p: { id: string }) => p.id === cake)).toHaveProperty('stock', null);
  });
});
