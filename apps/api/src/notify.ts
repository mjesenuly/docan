import type { Deps } from './app.js';
import type { NotifyJob } from './lib/queue.js';
import { escapeHtml } from './lib/telegram.js';

/** Renders and sends one Telegram notification. Throwing makes BullMQ retry with backoff. */
export async function handleNotify(deps: Deps, job: NotifyJob): Promise<'sent' | 'skipped'> {
  const r = await deps.db.query(`SELECT o.id, o.number, o.buyer_name, o.buyer_phone, o.quantity, o.amount_kzt, o.status, p.title, s.handle, s.telegram_chat_id
    FROM orders o JOIN product p ON p.id = o.product_id JOIN seller s ON s.id = o.seller_id WHERE o.id = $1`, [job.orderId]);
  const o = r.rows[0];
  if (!o || !o.telegram_chat_id) return 'skipped';
  const chatId = Number(o.telegram_chat_id);
  if (job.kind === 'refund-required') {
    await deps.telegram.sendMessage(chatId, `⚠️ Пришла оплата по заказу #${o.number}, но заказ не был принят. Деньги нужно вернуть покупателю (Stripe → Payments → Refund).`);
    return 'sent';
  }
  if (job.kind === 'order-paid') {
    await deps.telegram.sendMessage(chatId, `💳 Заказ #${o.number} (docan.kz/${escapeHtml(o.handle)}) оплачен: ${Number(o.amount_kzt).toLocaleString('ru-RU')} ₸`);
    return 'sent';
  }
  const text = [
    `🛍 <b>Новый заказ #${o.number}</b> · docan.kz/${escapeHtml(o.handle)}`,
    `${escapeHtml(o.title)} × ${o.quantity} = <b>${Number(o.amount_kzt).toLocaleString('ru-RU')} ₸</b>`,
    `Покупатель: ${escapeHtml(o.buyer_name)}, ${escapeHtml(o.buyer_phone)}`,
  ].join('\n');
  await deps.telegram.sendMessage(chatId, text, [
    { text: '✅ Принять', callback_data: `acc:${o.id}` },
    { text: '❌ Отклонить', callback_data: `dec:${o.id}` },
  ]);
  return 'sent';
}
