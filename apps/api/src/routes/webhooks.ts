import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { verifyStripeSignature } from '../lib/stripe.js';
import { BOT_HELP } from '../lib/telegram.js';
import { handleDevMessage } from '../devbot.js';
import { decideOrder, type DecisionResult, type SellerOrderStatus } from '../lib/orders.js';
import { expireOpenCheckouts } from '../lib/checkout-close.js';
import { invalidateSeller } from '../lib/cache.js';
import type { Deps } from '../app.js';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Returns true only for the first delivery of a provider event. */
async function firstDelivery(deps: Deps, provider: string, eventId: string): Promise<boolean> {
  const r = await deps.db.query('INSERT INTO webhook_event (provider, event_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [provider, eventId]);
  return r.rowCount === 1;
}

interface StripeEvent { id: string; type: string; data: { object: { id: string; metadata?: { order_token?: string }; payment_status?: string } } }
interface TgUpdate { update_id: number; message?: { chat: { id: number }; text?: string; voice?: { file_id: string; mime_type?: string; duration?: number } }; callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id?: number; text?: string } } }

async function handleStart(deps: Deps, update: TgUpdate): Promise<void> {
  const text = (update.message?.text ?? '').trim();
  if (!update.message) return;
  // Team members subscribe a chat to production alerts with the join code from the cluster secret.
  const join = text.match(/^\/oncall\s+(\S+)$/);
  if (join) {
    const ok = deps.cfg.oncallJoinCode.length >= 8 && join[1] === deps.cfg.oncallJoinCode;
    if (ok) await deps.db.query('INSERT INTO oncall_subscriber (chat_id) VALUES ($1) ON CONFLICT DO NOTHING', [update.message.chat.id]);
    await deps.telegram.sendMessage(update.message.chat.id, ok ? '🛎 Этот чат будет получать алерты прода Docan с диагнозом дежурного.' : 'Неверный код.');
    return;
  }
  if (text === '/start' || text === '/help') {
    await deps.telegram.sendMessage(update.message.chat.id, BOT_HELP);
    return;
  }
  if (!text.startsWith('/start ')) return;
  const r = await deps.db.query('UPDATE seller SET telegram_chat_id = $2, telegram_link_token = NULL WHERE telegram_link_token = $1 RETURNING handle',
    [text.slice(7).trim(), update.message.chat.id]);
  await deps.telegram.sendMessage(update.message.chat.id, r.rowCount ? '✅ Docan подключён. Сюда будут приходить заказы.' : 'Ссылка устарела. Откройте её заново из кабинета Docan.');
}

/** Only a chat linked to the order's seller can decide it; one chat may be linked to several shops. */
async function decideFromChat(deps: Deps, chatId: number, orderId: string, status: SellerOrderStatus): Promise<DecisionResult> {
  const owner = await deps.db.query<{ seller_id: string }>(
    'SELECT o.seller_id FROM orders o JOIN seller s ON s.id = o.seller_id WHERE o.id = $1 AND s.telegram_chat_id = $2', [orderId, chatId]);
  const sellerId = owner.rows[0]?.seller_id;
  if (!sellerId) return { error: 'not_found' };
  const res = await decideOrder(deps.db, sellerId, orderId, status);
  if ('order' in res && (status === 'paid' || status === 'cancelled')) await expireOpenCheckouts(deps, res.order.id);
  if ('order' in res && (status === 'declined' || status === 'cancelled')) await invalidateSeller(deps.db, deps.redis, sellerId);
  return res;
}

const BUTTON_STATUS: Record<string, SellerOrderStatus> = { acc: 'accepted', dec: 'declined', paid: 'paid', can: 'cancelled' };
const OUTCOME: Record<SellerOrderStatus, string> = { accepted: '✅ Принят', declined: '❌ Отклонён', paid: '💰 Оплачен (Kaspi)', cancelled: '✖ Отменён' };

/** Order buttons: only the chat linked to the order's seller can press them; each press is one final step. */
async function handleOrderButton(deps: Deps, update: TgUpdate): Promise<void> {
  const cb = update.callback_query;
  const match = cb?.data?.match(/^(acc|dec|paid|can):(\d+)$/);
  if (!cb || !match || !cb.message) return;
  const res = await decideFromChat(deps, cb.message.chat.id, match[2]!, BUTTON_STATUS[match[1]!]!);
  if ('error' in res) {
    await deps.telegram.answerCallback(cb.id, res.error === 'already_decided' ? 'Заказ уже обработан' : 'Заказ не найден');
    return;
  }
  const status = res.order.status as SellerOrderStatus;
  const outcome = OUTCOME[status];
  await deps.telegram.answerCallback(cb.id, outcome);
  if (cb.message.message_id) {
    // Replace the buttons with the next allowed step (#96): accepted → paid | cancelled; anything else is final.
    const next = status === 'accepted'
      ? [{ text: '💰 Оплачено (Kaspi)', callback_data: `paid:${res.order.id}` }, { text: '✖ Отменить', callback_data: `can:${res.order.id}` }]
      : [];
    await deps.telegram.closeOrderMessage(cb.message.chat.id, cb.message.message_id, `${cb.message.text ?? `Заказ #${res.order.number}`}\n\n${outcome}`, next);
  }
}

/** Only an accepted order becomes paid. Money for any other state is flagged for refund and the seller is warned. */
async function recordPayment(deps: Deps, token: string, sessionId: string): Promise<void> {
  const paid = await deps.db.query<{ id: string }>(`UPDATE orders SET status = 'paid' WHERE public_token = $1 AND status = 'accepted' RETURNING id`, [token]);
  const paidId = paid.rows[0]?.id;
  if (paidId) {
    await deps.db.query(`UPDATE payment SET status = 'paid' WHERE stripe_session_id = $1`, [sessionId]);
    await deps.notifyQueue.add('order-paid', { kind: 'order-paid', orderId: paidId }, { jobId: `order-paid-${paidId}` });
    return;
  }
  const o = await deps.db.query<{ id: string; amount_kzt: number; status: string }>('SELECT id, amount_kzt, status FROM orders WHERE public_token = $1', [token]);
  const order = o.rows[0];
  if (!order || order.status === 'paid') return;
  await deps.db.query(`INSERT INTO payment (order_id, stripe_session_id, amount_kzt, status) VALUES ($1,$2,$3,'refund_required')
    ON CONFLICT (stripe_session_id) DO UPDATE SET status = 'refund_required'`, [order.id, sessionId, order.amount_kzt]);
  await deps.notifyQueue.add('refund-required', { kind: 'refund-required', orderId: order.id }, { jobId: `refund-required-${order.id}` });
}

export async function webhookRoutes(app: FastifyInstance, deps: Deps) {
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => done(null, body));

  app.post('/webhooks/stripe', async (req, reply) => {
    const raw = req.body as string;
    if (!verifyStripeSignature(raw, req.headers['stripe-signature'] as string | undefined, deps.cfg.stripeWebhookSecret)) {
      return reply.code(400).send({ error: 'bad_signature' });
    }
    const event = JSON.parse(raw) as StripeEvent;
    if (!(await firstDelivery(deps, 'stripe', event.id))) return { received: true, duplicate: true };
    if (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') {
      await recordPayment(deps, event.data.object.metadata?.order_token ?? '', event.data.object.id);
    }
    return { received: true };
  });

  app.post('/webhooks/telegram', async (req, reply) => {
    const header = String(req.headers['x-telegram-bot-api-secret-token'] ?? '');
    if (!deps.cfg.telegramWebhookSecret || !safeEqual(header, deps.cfg.telegramWebhookSecret)) return reply.code(401).send({ error: 'unauthorized' });
    const update = JSON.parse(req.body as string) as TgUpdate;
    if (!(await firstDelivery(deps, 'telegram', String(update.update_id)))) return { ok: true };
    if (update.message && await handleDevMessage(deps, update.message)) return { ok: true };
    await handleStart(deps, update);
    await handleOrderButton(deps, update);
    return { ok: true };
  });
}
