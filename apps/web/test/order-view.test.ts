import { describe, expect, it } from 'vitest';
import { orderView } from '../src/order-view';

describe('regression: order page after card payment', () => {
  it('back from Stripe before the webhook: no pay button, checking state, fast refresh', () => {
    const v = orderView('accepted', true);
    expect(v.showPay).toBe(false);
    expect(v.title).toMatch(/Проверяем оплату/);
    expect(v.pollMs).toBeLessThanOrEqual(3000);
  });

  it('accepted order keeps refreshing so a payment shows up without reload', () => {
    const v = orderView('accepted', false);
    expect(v.showPay).toBe(true);
    expect(v.pollMs).not.toBeNull();
    // regression: a Kaspi payment marked by the seller must show up within seconds
    expect(v.pollMs!).toBeLessThanOrEqual(5000);
  });

  it('paid: tells the buyer what happens next and stops refreshing', () => {
    const v = orderView('paid', true);
    expect(v.showPay).toBe(false);
    expect(v.title).toBe('Заказ оплачен');
    expect(v.hint).toMatch(/свяжется/);
    expect(v.pollMs).toBeNull();
  });

  it('#96 cancelled by the seller: no pay button, final', () => {
    expect(orderView('cancelled', false)).toMatchObject({ title: 'Заказ отменён', showPay: false, pollMs: null });
  });

  it('declined is final', () => {
    expect(orderView('declined', false)).toMatchObject({ showPay: false, pollMs: null });
  });
});
