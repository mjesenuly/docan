import { randomBytes } from 'node:crypto';
import type { Db } from '../db.js';

export interface OrderRow {
  id: string; number: number; public_token: string; seller_id: string; product_id: string; buyer_name: string; buyer_phone: string;
  quantity: number; amount_kzt: number; status: string; created_at: string; product_title?: string;
}

export interface CreateOrderInput { handle: string; productId: string; buyerName: string; buyerPhone: string; quantity: number; idempotencyKey: string }

/**
 * Creates exactly one order per (seller, idempotency key) with the shop's next number.
 * The seller row lock serialises a shop's orders, so numbers have no gaps and repeats never consume one.
 */
export async function createOrder(db: Db, i: CreateOrderInput): Promise<{ order: OrderRow; created: boolean; stockChanged: boolean } | { error: 'out_of_stock' } | null> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const prod = await client.query<{ seller_id: string; price_kzt: number }>(
      `SELECT p.seller_id, p.price_kzt FROM product p JOIN seller s ON s.id = p.seller_id
       WHERE s.handle = $1 AND p.id = $2 AND p.is_active`, [i.handle, i.productId]);
    const p = prod.rows[0];
    if (!p) { await client.query('ROLLBACK'); return null; }
    await client.query('SELECT 1 FROM seller WHERE id = $1 FOR UPDATE', [p.seller_id]);
    const existing = await client.query<OrderRow>('SELECT * FROM orders WHERE seller_id = $1 AND idempotency_key = $2', [p.seller_id, i.idempotencyKey]);
    if (existing.rows[0]) { await client.query('COMMIT'); return { order: existing.rows[0], created: false, stockChanged: false }; }
    // #110: reserve stock atomically (NULL stock = not tracked). Declined/cancelled orders give it back.
    const reserved = await client.query<{ stock: number | null }>(
      'UPDATE product SET stock = stock - $2 WHERE id = $1 AND (stock IS NULL OR stock >= $2) RETURNING stock', [i.productId, i.quantity]);
    if (!reserved.rows[0]) { await client.query('ROLLBACK'); return { error: 'out_of_stock' }; }
    const seq = await client.query<{ order_seq: number }>('UPDATE seller SET order_seq = order_seq + 1 WHERE id = $1 RETURNING order_seq', [p.seller_id]);
    const inserted = await client.query<OrderRow>(
      `INSERT INTO orders (public_token, seller_id, product_id, buyer_name, buyer_phone, quantity, amount_kzt, idempotency_key, number)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [randomBytes(16).toString('base64url'), p.seller_id, i.productId, i.buyerName, i.buyerPhone, i.quantity, p.price_kzt * i.quantity, i.idempotencyKey, seq.rows[0]!.order_seq]);
    await client.query('COMMIT');
    return { order: inserted.rows[0]!, created: true, stockChanged: reserved.rows[0].stock !== null };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export type DecisionResult = { order: OrderRow } | { error: 'not_found' | 'already_decided' };

/** Accept or decline a new order. Decisions are final; seller_id in WHERE is the IDOR guard. */
export type SellerOrderStatus = 'accepted' | 'declined' | 'paid' | 'cancelled';

/** One-way, final transitions a seller may make (#31, #96). Card payments use the Stripe webhook instead. */
const FROM: Record<SellerOrderStatus, string> = { accepted: 'new', declined: 'new', paid: 'accepted', cancelled: 'accepted' };

export async function decideOrder(db: Db, sellerId: string, orderId: string, status: SellerOrderStatus): Promise<DecisionResult> {
  const r = await db.query<OrderRow>(
    `UPDATE orders SET status = $3 WHERE id = $1 AND seller_id = $2 AND status = $4 RETURNING *`,
    [orderId, sellerId, status, FROM[status]]);
  if (r.rows[0]) {
    if (status === 'declined' || status === 'cancelled') {
      await db.query('UPDATE product SET stock = stock + $2 WHERE id = $1 AND stock IS NOT NULL', [r.rows[0].product_id, r.rows[0].quantity]);
    }
    return { order: r.rows[0] };
  }
  const exists = await db.query('SELECT 1 FROM orders WHERE id = $1 AND seller_id = $2', [orderId, sellerId]);
  return { error: exists.rowCount ? 'already_decided' : 'not_found' };
}

export function publicOrder(o: OrderRow) {
  return { token: o.public_token, number: o.number, status: o.status, quantity: o.quantity, amountKzt: o.amount_kzt, productTitle: o.product_title ?? '', createdAt: o.created_at };
}
