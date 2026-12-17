// Real headless Chromium users alongside the protocol load: measure Core Web Vitals under load
// and exercise the full UI order flow (open shop, open product, fill the form, submit).
import { browser } from 'k6/browser';
import { check } from 'k6';
import { BASE, SHOPS, pick } from './lib.js';

const TIER = __ENV.TIER || 'custom';
export const options = {
  scenarios: {
    ui: {
      executor: 'constant-vus', vus: Number(__ENV.BROWSER_VUS || 2), duration: __ENV.DURATION || '2m',
      options: { browser: { type: 'chromium' } }, tags: { tier: TIER },
    },
  },
  thresholds: { browser_web_vital_lcp: ['p(95)<2500'] },
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
};

export default async function () {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-loadtest-token': __ENV.LOADTEST_TOKEN || '' } });
  const page = await context.newPage();
  try {
    await page.goto(`${BASE}/${pick(SHOPS)}`, { waitUntil: 'networkidle' });
    const order = page.locator('[data-order]').first();
    await order.click();
    await page.locator('input[name=buyerName]').type('Браузер Тест');
    await page.locator('input[name=buyerPhone]').type('87011234567');
    await page.locator('#send').click();
    await page.waitForSelector('.status-card', { timeout: 15000 });
    check(await page.locator('.status-card .chip').textContent(), { 'order page shown': (t) => (t || '').includes('Заказ №') });
  } finally {
    await page.close();
    await context.close();
  }
}

export function handleSummary(data) {
  return { [`browser-${TIER}.json`]: JSON.stringify(data) };
}
