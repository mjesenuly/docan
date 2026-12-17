import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStripe } from '../src/lib/stripe.js';
import { loadConfig } from '../src/config.js';

/** Minimal Stripe double: like the real API, a reused Idempotency-Key with a different body is a 400. */
function fakeStripe() {
  const seen = new Map<string, string>();
  return vi.fn(async (_url: string, init: RequestInit) => {
    const key = (init.headers as Record<string, string>)['idempotency-key'];
    const body = String(init.body);
    if (seen.has(key) && seen.get(key) !== body) {
      return new Response(JSON.stringify({ error: { type: 'idempotency_error', message: 'Keys for idempotent requests can only be used with the same parameters' } }), { status: 400 });
    }
    seen.set(key, body);
    return new Response(JSON.stringify({ id: `cs_${seen.size}`, url: 'https://checkout.stripe.com/x' }), { status: 200 });
  });
}

const cfg = () => ({ ...loadConfig(), externalMode: 'live' as const, stripeSecretKey: 'sk_test_dummy' });

describe('regression: Stripe checkout idempotency', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('pressing "Pay by card" again later still opens a checkout', async () => {
    vi.stubGlobal('fetch', fakeStripe());
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T08:00:00Z'));
    const stripe = createStripe(cfg());
    const input = { orderToken: 'tok_abc', title: 'Шарф', amountKzt: 2990, idempotencyKey: 'checkout-tok_abc' };
    await expect(stripe.createCheckout(input)).resolves.toMatchObject({ url: expect.any(String) });
    vi.setSystemTime(new Date('2026-12-17T08:05:00Z'));
    await expect(stripe.createCheckout(input)).resolves.toMatchObject({ url: expect.any(String) });
  });

  it('a double click within the same minute reuses one Stripe session', async () => {
    const f = fakeStripe();
    vi.stubGlobal('fetch', f);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T08:00:10Z'));
    const stripe = createStripe(cfg());
    const input = { orderToken: 'tok_dbl', title: 'Шарф', amountKzt: 2990, idempotencyKey: 'checkout-tok_dbl' };
    const a = await stripe.createCheckout(input);
    vi.setSystemTime(new Date('2026-12-17T08:00:40Z'));
    const b = await stripe.createCheckout(input);
    expect(b.id).toBe(a.id);
  });
});
