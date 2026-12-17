import type { Deps } from '../app.js';

/**
 * After a seller closes an order (paid by Kaspi, or cancelled) any open card Checkout for it must stop being payable,
 * otherwise the buyer could pay twice (#105). Best effort: if Stripe is unreachable, a late payment still lands on the
 * refund_required path in the webhook, because only an `accepted` order can become paid.
 */
export async function expireOpenCheckouts(deps: Pick<Deps, 'db' | 'stripe'>, orderId: string, log?: { warn: (o: object, m: string) => void }): Promise<void> {
  const open = await deps.db.query<{ stripe_session_id: string }>(
    `SELECT stripe_session_id FROM payment WHERE order_id = $1 AND status = 'pending'`, [orderId]);
  for (const { stripe_session_id: id } of open.rows) {
    try {
      await deps.stripe.expireCheckout(id);
      await deps.db.query(`UPDATE payment SET status = 'expired' WHERE stripe_session_id = $1 AND status = 'pending'`, [id]);
    } catch (err) {
      log?.warn({ err: (err as Error).message }, 'checkout expire failed');
    }
  }
}
