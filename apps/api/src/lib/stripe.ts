import { createHmac, timingSafeEqual } from 'node:crypto';
import { CircuitBreaker, fetchJson, guarded } from './resilience.js';
import type { Config } from '../config.js';

export interface CheckoutInput { orderToken: string; title: string; amountKzt: number; idempotencyKey: string }
export interface StripeClient {
  createCheckout(input: CheckoutInput): Promise<{ id: string; url: string }>;
  /** Closes an unpaid Checkout session so it can no longer be paid (#105). */
  expireCheckout(sessionId: string): Promise<void>;
}

/** Sessions expired in mock mode (tests). */
export const mockExpiredCheckouts: string[] = [];

export const stripeBreaker = new CircuitBreaker('stripe', { failureThreshold: 5, resetAfterMs: 30_000 });

export function createStripe(cfg: Config): StripeClient {
  if (cfg.externalMode === 'mock' || !cfg.stripeSecretKey) {
    return {
      async createCheckout(i) {
        return { id: `cs_mock_${i.orderToken}`, url: `${cfg.publicWebUrl}/order/${i.orderToken}?mock_paid=1` };
      },
      async expireCheckout(id) { mockExpiredCheckouts.push(id); },
    };
  }
  return {
    createCheckout(i) {
      // Stripe needs expires_at ≥ 30 min ahead. Rounding to the minute keeps the request body identical
      // for a double click, and putting it into the Idempotency-Key means a later press is a new request
      // instead of a "same key, different parameters" 400 (#92).
      const expiresAt = Math.floor(Date.now() / 60_000) * 60 + 31 * 60;
      const form = new URLSearchParams({
        mode: 'payment',
        success_url: `${cfg.publicWebUrl}/order/${i.orderToken}?paid=1`,
        cancel_url: `${cfg.publicWebUrl}/order/${i.orderToken}`,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'kzt',
        // KZT is a two-decimal currency in Stripe: amount in tiyn.
        'line_items[0][price_data][unit_amount]': String(i.amountKzt * 100),
        'line_items[0][price_data][product_data][name]': i.title,
        'metadata[order_token]': i.orderToken,
        // The payment page closes after ~30 minutes (Stripe's minimum).
        expires_at: String(expiresAt),
      });
      return guarded(stripeBreaker, () =>
        fetchJson<{ id: string; url: string }>('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            authorization: `Bearer ${cfg.stripeSecretKey}`,
            'content-type': 'application/x-www-form-urlencoded',
            'idempotency-key': `${i.idempotencyKey}-${expiresAt}`,
          },
          body: form,
          timeoutMs: 8_000,
        }),
      );
    },
    expireCheckout(sessionId) {
      return guarded(stripeBreaker, () =>
        fetchJson<unknown>(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}/expire`, {
          method: 'POST',
          headers: { authorization: `Bearer ${cfg.stripeSecretKey}`, 'idempotency-key': `expire-${sessionId}` },
          timeoutMs: 8_000,
        }),
      ).then(() => undefined);
    },
  };
}

/** Verifies a Stripe-Signature header (t=..., v1=...) against the raw body. */
export function verifyStripeSignature(rawBody: string, header: string | undefined, secret: string, toleranceSec = 300, nowSec = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!t || !v1 || Math.abs(nowSec - t) > toleranceSec) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(v1, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signStripePayload(rawBody: string, secret: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex')}`;
}
