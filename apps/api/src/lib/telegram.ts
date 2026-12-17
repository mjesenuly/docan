import { CircuitBreaker, fetchJson, guarded } from './resilience.js';
import type { Config } from '../config.js';

export interface TelegramButton { text: string; callback_data: string }

export interface TelegramClient {
  sendMessage(chatId: number, text: string, buttons?: TelegramButton[]): Promise<void>;
  answerCallback(callbackId: string, text: string): Promise<void>;
  setWebhook(url: string, secret: string): Promise<void>;
  configureProfile(): Promise<void>;
  /** Replaces an order message's text; `buttons` are the next allowed actions (none = final). */
  closeOrderMessage(chatId: number, messageId: number, text: string, buttons?: TelegramButton[]): Promise<void>;
  /** Downloads a voice message (Telegram file_id) as bytes. */
  downloadFile(fileId: string): Promise<Buffer>;
}

export const BOT_HELP = [
  '👋 Это бот <b>Docan</b> — сюда приходят заказы с вашей витрины.',
  '',
  'Как подключить:',
  '1. Создайте витрину на https://docan.kz',
  '2. В кабинете нажмите «Подключить Telegram» — откроется этот бот со специальной ссылкой.',
  '3. Нажмите «Старт». После этого новые заказы будут приходить сюда с кнопками «Принять» и «Отклонить».',
].join('\n');

export const telegramBreaker = new CircuitBreaker('telegram', { failureThreshold: 5, resetAfterMs: 30_000 });

export function createTelegram(cfg: Config): TelegramClient {
  if (cfg.externalMode === 'mock' || !cfg.telegramToken) return mockTelegram;
  const base = `https://api.telegram.org/bot${cfg.telegramToken}`;
  const call = (method: string, body: unknown) =>
    guarded(telegramBreaker, () =>
      fetchJson(`${base}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        timeoutMs: 5_000,
      }),
    );
  return {
    async sendMessage(chatId, text, buttons) {
      await call('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        reply_markup: buttons ? { inline_keyboard: [buttons] } : undefined,
      });
    },
    async answerCallback(callbackId, text) {
      await call('answerCallbackQuery', { callback_query_id: callbackId, text });
    },
    async setWebhook(url, secret) {
      await call('setWebhook', { url, secret_token: secret, allowed_updates: ['message', 'callback_query'] });
    },
    async closeOrderMessage(chatId, messageId, text, buttons) {
      await call('editMessageText', { chat_id: chatId, message_id: messageId, text, reply_markup: { inline_keyboard: buttons?.length ? [buttons] : [] } });
    },
    async downloadFile(fileId) {
      const f = await call('getFile', { file_id: fileId }) as { result?: { file_path?: string } };
      const path = f.result?.file_path;
      if (!path) throw new Error('telegram file not found');
      const res = await fetch(`https://api.telegram.org/file/bot${cfg.telegramToken}/${path}`, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`telegram file ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    },
    async configureProfile() {
      await call('setMyCommands', { commands: [
        { command: 'start', description: 'Начать / подключить витрину' },
        { command: 'help', description: 'Как это работает' },
      ] });
      await call('setMyShortDescription', { short_description: 'Заказы с вашей Docan-витрины — прямо в Telegram.' });
      await call('setMyDescription', { description: 'Docan — витрина для Instagram-магазина. Покупатель заказывает по ссылке в био, а вам сюда приходит заказ с кнопками «Принять» и «Отклонить». Подключение — из кабинета на docan.kz.' });
    },
  };
}

export const mockTelegramOutbox: { chatId: number; text: string; buttons?: TelegramButton[] }[] = [];
const mockTelegram: TelegramClient = {
  async sendMessage(chatId, text, buttons) {
    mockTelegramOutbox.push({ chatId, text, buttons });
  },
  async answerCallback() {},
  async setWebhook() {},
  async configureProfile() {},
  async closeOrderMessage(chatId, _messageId, text, buttons) {
    mockTelegramOutbox.push({ chatId, text, buttons });
  },
  async downloadFile() { return Buffer.from('OggS-mock-voice'); },
};

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}
