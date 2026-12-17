// Shared helpers for the Docan load simulation.
import http from 'k6/http';
import { check } from 'k6';

export const BASE = __ENV.BASE_URL || 'https://dev.docan.kz';
export const API = `${BASE}/api/v1`;
export const SHOPS = (__ENV.SHOPS || 'lt_shop_1,lt_shop_2,lt_shop_3,lt_shop_4,lt_shop_5').split(',');
const LT = { 'x-loadtest-token': __ENV.LOADTEST_TOKEN || '' };
const json = { headers: { 'content-type': 'application/json', ...LT } };
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }));

export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const phone = () => `+7 70${Math.floor(Math.random() * 10)} ${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

export function getShop(handle) {
  const r = http.get(`${API}/public/shops/${handle}`, { headers: LT, tags: { name: 'GET /public/shops/:handle' } });
  check(r, { 'shop 200': (x) => x.status === 200 });
  return r.status === 200 ? r.json() : null;
}

export function placeOrder(handle, productId) {
  const key = `lt-${__VU}-${__ITER}-${Date.now()}`;
  const r = http.post(`${API}/public/shops/${handle}/orders`, JSON.stringify({ productId, buyerName: 'Нагрузка Тест', buyerPhone: phone(), quantity: 1 }),
    { headers: { 'content-type': 'application/json', 'idempotency-key': key, ...LT }, tags: { name: 'POST /public/shops/:handle/orders' } });
  check(r, { 'order 201': (x) => x.status === 201 });
  return r.status === 201 ? r.json().token : null;
}

export function click(handle, target) {
  http.post(`${API}/public/shops/${handle}/clicks`, JSON.stringify({ target, utmSource: 'loadtest' }), { ...json, tags: { name: 'POST /public/shops/:handle/clicks' } });
}

export function orderStatus(token) {
  const r = http.get(`${API}/public/orders/${token}`, { headers: LT, tags: { name: 'GET /public/orders/:token' } });
  check(r, { 'status 200': (x) => x.status === 200 });
}

export { LT };
export function sellerSession(email, password) {
  const r = http.post(`${API}/auth/login`, JSON.stringify({ email, password }), { ...json, tags: { name: 'POST /auth/login' } });
  return r.status === 200;
}
