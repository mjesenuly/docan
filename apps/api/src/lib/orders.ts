import { randomBytes } from 'node:crypto';
import type { Db } from '../db.js';

export interface OrderRow {
  id: string; public_token: string; seller_id: string; product_id: string; buyer_name: string; buyer_phone: string;
  quantity: number; amount_kzt: number; status: string; created_at: string; product_title?: string;
}

export interface CreateOrderInput { handle: string; productId: string; buyerName: string; buyerPhone: string; quantity: number; idempotencyKey: string }

/** Creates exactly one order per (seller, idempotency key); a repeat returns the original. */
export async function createOrder(db: Db, i: CreateOrderInput): Promise<{ order: OrderRow; created: boolean } | null> {
  const prod = await db.query<{ seller_id: string; price_kzt: number }>(
    `SELECT p.seller_id, p.price_kzt FROM product p JOIN seller s ON s.id = p.seller_id
     WHERE s.handle = $1 AND p.id = $2 AND p.is_active`, [i.handle, i.productId]);
  const p = prod.rows[0];
  if (!p) return null;
  const inserted = await db.query<OrderRow>(
    `INSERT INTO orders (public_token, seller_id, product_id, buyer_name, buyer_phone, quantity, amount_kzt, idempotency_key)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (seller_id, idempotency_key) DO NOTHING RETURNING *`,
    [randomBytes(16).toString('base64url'), p.seller_id, i.productId, i.buyerName, i.buyerPhone, i.quantity, p.price_kzt * i.quantity, i.idempotencyKey]);
  if (inserted.rows[0]) return { order: inserted.rows[0], created: true };
  const existing = await db.query<OrderRow>('SELECT * FROM orders WHERE seller_id = $1 AND idempotency_key = $2', [p.seller_id, i.idempotencyKey]);
  return existing.rows[0] ? { order: existing.rows[0], created: false } : null;
}

export type DecisionResult = { order: OrderRow } | { error: 'not_found' | 'already_decided' };

/** Accept or decline a new order. Decisions are final; seller_id in WHERE is the IDOR guard. */
export async function decideOrder(db: Db, sellerId: string, orderId: string, status: 'accepted' | 'declined'): Promise<DecisionResult> {
  const r = await db.query<OrderRow>(
    `UPDATE orders SET status = $3 WHERE id = $1 AND seller_id = $2 AND status = 'new' RETURNING *`,
    [orderId, sellerId, status]);
  if (r.rows[0]) return { order: r.rows[0] };
  const exists = await db.query('SELECT 1 FROM orders WHERE id = $1 AND seller_id = $2', [orderId, sellerId]);
  return { error: exists.rowCount ? 'already_decided' : 'not_found' };
}

export function publicOrder(o: OrderRow) {
  return { token: o.public_token, status: o.status, quantity: o.quantity, amountKzt: o.amount_kzt, productTitle: o.product_title ?? '', createdAt: o.created_at };
}
