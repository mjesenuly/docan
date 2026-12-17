// Protocol-level user simulation. One iteration = one user action; the arrival rate is set per tier
// from Little's Law (see docs/load-testing/REPORT.md). Persona mix: 60 % readers, 25 % buyers,
// 10 % sellers in the dashboard, 5 % order-status pollers (webhook-style async follow-up).
import http from 'k6/http';
import { sleep } from 'k6';
import { API, BASE, LT, SHOPS, click, getShop, orderStatus, pick, placeOrder, sellerSession } from './lib.js';

const RATE = Number(__ENV.RATE || 10);           // actions per second
const DURATION = __ENV.DURATION || '2m';
const TIER = __ENV.TIER || 'custom';

export const options = {
  discardResponseBodies: false,
  scenarios: {
    users: {
      executor: 'ramping-arrival-rate',
      startRate: Math.max(1, Math.round(RATE / 10)), timeUnit: '1s',
      preAllocatedVUs: Math.max(20, Math.round(RATE * 0.6)), maxVUs: Math.max(100, RATE * 4),
      stages: [{ target: RATE, duration: '30s' }, { target: RATE, duration: DURATION }],
      tags: { tier: TIER },
    },
  },
  thresholds: { http_req_failed: ['rate<0.05'], 'http_req_duration{name:GET /public/shops/:handle}': ['p(95)<500'] },
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
};

const tokens = [];
let loggedIn = false;

export default function () {
  const roll = Math.random();
  const handle = pick(SHOPS);
  if (roll < 0.60) {                         // reader: page shell + shop data + a click
    http.get(`${BASE}/${handle}`, { headers: LT, tags: { name: 'GET /:handle (html)' } });
    const shop = getShop(handle);
    if (shop && shop.products.length) click(handle, `product:${pick(shop.products).id}`);
  } else if (roll < 0.85) {                  // buyer: browse, then order
    const shop = getShop(handle);
    if (shop && shop.products.length) {
      sleep(Math.random() * 0.5);
      const t = placeOrder(handle, pick(shop.products).id);
      if (t && tokens.length < 200) tokens.push(t);
    }
  } else if (roll < 0.95) {                  // seller: log in, read orders and stats
    const i = 1 + Math.floor(Math.random() * SHOPS.length);
    if (loggedIn || (loggedIn = sellerSession(`lt_shop_${i}@loadtest.docan.kz`, __ENV.LT_PASSWORD || 'loadtest-password'))) {
      http.get(`${API}/me/orders`, { headers: LT, tags: { name: 'GET /me/orders' } });
      http.get(`${API}/me/stats`, { headers: LT, tags: { name: 'GET /me/stats' } });
    }
  } else {                                   // async follow-up: buyer polls order status
    if (tokens.length) orderStatus(pick(tokens)); else getShop(handle);
  }
}

export function handleSummary(data) {
  return { [`summary-${TIER}.json`]: JSON.stringify(data) };
}
