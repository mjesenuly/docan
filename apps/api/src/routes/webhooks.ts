import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { verifyStripeSignature } from '../lib/stripe.js';
import { BOT_HELP } from '../lib/telegram.js';
import { setOrderStatus } from '../lib/orders.js';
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
interface TgUpdate { update_id: number; message?: { chat: { id: number }; text?: string }; callback_query?: { id: string; data?: string; message?: { chat: { id: number } } } }

async function handleStart(deps: Deps, update: TgUpdate): Promise<void> {
  const text = (update.message?.text ?? '').trim();
  if (!update.message) return;
  if (text === '/start' || text === '/help') {
    await deps.telegram.sendMessage(update.message.chat.id, BOT_HELP);
    return;
  }
  if (!text.startsWith('/start ')) return;
  const r = await deps.db.query('UPDATE seller SET telegram_chat_id = $2, telegram_link_token = NULL WHERE telegram_link_token = $1 RETURNING handle',
    [text.slice(7).trim(), update.message.chat.id]);
  await deps.telegram.sendMessage(update.message.chat.id, r.rowCount ? '✅ Docan подключён. Сюда будут приходить заказы.' : 'Ссылка устарела. Откройте её заново из кабинета Docan.');
}

/** Accept/decline buttons: only the chat linked to the order's seller can change it. */
async function handleOrderButton(deps: Deps, update: TgUpdate): Promise<void> {
  const cb = update.callback_query;
  const match = cb?.data?.match(/^(acc|dec):(\d+)$/);
  if (!cb || !match || !cb.message) return;
  const seller = await deps.db.query<{ id: string }>('SELECT id FROM seller WHERE telegram_chat_id = $1', [cb.message.chat.id]);
  const sellerId = seller.rows[0]?.id;
  const o = sellerId ? await setOrderStatus(deps.db, sellerId, match[2]!, match[1] === 'acc' ? 'accepted' : 'declined') : null;
  const label = !o ? 'Заказ не найден' : o.status === 'accepted' ? 'Заказ принят' : 'Заказ отклонён';
  await deps.telegram.answerCallback(cb.id, label);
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
      const token = event.data.object.metadata?.order_token;
      const r = await deps.db.query<{ id: string }>(`UPDATE orders SET status = 'paid' WHERE public_token = $1 AND status <> 'paid' RETURNING id`, [token]);
      await deps.db.query(`UPDATE payment SET status = 'paid' WHERE stripe_session_id = $1`, [event.data.object.id]);
      const id = r.rows[0]?.id;
      if (id) await deps.notifyQueue.add('order-paid', { kind: 'order-paid', orderId: id }, { jobId: `order-paid-${id}` });
    }
    return { received: true };
  });

  app.post('/webhooks/telegram', async (req, reply) => {
    const header = String(req.headers['x-telegram-bot-api-secret-token'] ?? '');
    if (!deps.cfg.telegramWebhookSecret || !safeEqual(header, deps.cfg.telegramWebhookSecret)) return reply.code(401).send({ error: 'unauthorized' });
    const update = JSON.parse(req.body as string) as TgUpdate;
    if (!(await firstDelivery(deps, 'telegram', String(update.update_id)))) return { ok: true };
    await handleStart(deps, update);
    await handleOrderButton(deps, update);
    return { ok: true };
  });
}
