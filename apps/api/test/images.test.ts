import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, signup, teardown } from './helpers.js';

const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
let app: FastifyInstance; let deps: Deps; let seller: string;
beforeAll(async () => { ({ app, deps } = await setup()); seller = await signup(app, 'photo_shop'); });
afterAll(() => teardown(app, deps));

const upload = (payload: Buffer | string, type: string, cookie = seller) =>
  app.inject({ method: 'POST', url: '/api/v1/me/images', headers: { cookie, 'content-type': type }, payload });

describe('shop photo', () => {
  it('sets, shows publicly and removes the shop photo', async () => {
    const up = await upload(PNG, 'image/png');
    const url = up.json().url;
    expect((await app.inject({ method: 'PATCH', url: '/api/v1/me', headers: { cookie: seller }, payload: { avatarUrl: url } })).statusCode).toBe(204);
    expect((await app.inject({ url: '/api/v1/me', headers: { cookie: seller } })).json().avatarUrl).toBe(url);
    expect((await app.inject({ url: '/api/v1/public/shops/photo_shop' })).json().avatarUrl).toBe(url);
    expect((await app.inject({ method: 'PATCH', url: '/api/v1/me', headers: { cookie: seller }, payload: { avatarUrl: 'javascript:alert(1)' } })).statusCode).toBe(400);
    await app.inject({ method: 'PATCH', url: '/api/v1/me', headers: { cookie: seller }, payload: { avatarUrl: null } });
    expect((await app.inject({ url: '/api/v1/public/shops/photo_shop' })).json().avatarUrl).toBeNull();
  });
});

describe('product photo upload', () => {
  it('stores a real PNG and serves it with immutable cache and nosniff', async () => {
    const r = await upload(PNG, 'image/png');
    expect(r.statusCode).toBe(201);
    const path = new URL(r.json().url).pathname;
    const img = await app.inject({ url: path });
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['cache-control']).toContain('immutable');
    expect(img.headers['x-content-type-options']).toBe('nosniff');
    expect(img.rawPayload.equals(PNG)).toBe(true);
    // the uploaded URL is accepted as a product photo
    const p = await app.inject({ method: 'POST', url: '/api/v1/me/products', headers: { cookie: seller }, payload: { title: 'Шарф', priceKzt: 2990, imageUrl: r.json().url } });
    expect(p.statusCode).toBe(201);
  });

  it('rejects SVG and fake images by content, not by declared type', async () => {
    expect((await upload('<svg onload="alert(1)"/>', 'image/png')).statusCode).toBe(415);
    expect((await upload(Buffer.from('GIF89a....'), 'image/jpeg')).statusCode).toBe(415);
    expect((await upload('<svg/>', 'image/svg+xml')).statusCode).toBe(415);
  });

  it('requires a session and enforces the 2 MB cap', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/v1/me/images', headers: { 'content-type': 'image/png' }, payload: PNG })).statusCode).toBe(401);
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    expect((await upload(big, 'image/png')).statusCode).toBe(413);
  });

  it('404s on unknown or malformed tokens', async () => {
    expect((await app.inject({ url: '/api/v1/public/images/not-a-real-token-xxxxxx' })).statusCode).toBe(404);
    expect((await app.inject({ url: '/api/v1/public/images/..%2F..%2Fetc' })).statusCode).toBe(404);
  });
});
