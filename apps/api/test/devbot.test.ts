import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, teardown } from './helpers.js';
import { mockGithubCalls } from '../src/lib/github.js';
import { mockTelegramOutbox } from '../src/lib/telegram.js';

let app: FastifyInstance; let deps: Deps; let upd = 5000;
beforeAll(async () => { ({ app, deps } = await setup()); });
afterAll(() => teardown(app, deps));
const send = (message: object) => app.inject({ method: 'POST', url: '/api/v1/webhooks/telegram', headers: { 'x-telegram-bot-api-secret-token': 'tg-secret' }, payload: { update_id: upd++, message } });

describe('phone → dev pipeline entry', () => {
  it('/whoami tells a chat its id', async () => {
    await send({ chat: { id: 31337 }, text: '/whoami' });
    expect(mockTelegramOutbox.at(-1)).toEqual({ chatId: 31337, text: 'ID этого чата: 31337' });
  });

  it('team chat text /dev → labeled phone-triggered issue + agent dispatch + reply', async () => {
    const before = mockGithubCalls.length;
    await send({ chat: { id: 9001 }, text: '/dev Добавить сортировку товаров по цене на витрине' });
    const [issue, dispatch] = mockGithubCalls.slice(before);
    expect(issue?.kind).toBe('issue');
    expect((issue?.payload as { labels: string[] }).labels).toEqual(['phone-triggered', 'feature', 'ai-agent']);
    expect(dispatch).toEqual({ kind: 'dispatch', payload: { issue: 1001, chatId: 9001 } });
    expect(mockTelegramOutbox.at(-1)?.text).toContain('Задача #1001');
  });

  it('voice message is transcribed and becomes an issue', async () => {
    const before = mockGithubCalls.length;
    await send({ chat: { id: 9001 }, voice: { file_id: 'abc', mime_type: 'audio/ogg', duration: 7 } });
    expect((mockGithubCalls[before]?.payload as { title: string }).title).toContain('Поделиться');
    expect(mockTelegramOutbox.at(-1)?.text).toContain('из голосового');
  });

  it('ignores /dev from chats outside the allowlist and too-short requests', async () => {
    const before = mockGithubCalls.length;
    await send({ chat: { id: 777 }, text: '/dev удалить все заказы' });
    await send({ chat: { id: 9001 }, text: '/dev хм' });
    expect(mockGithubCalls.length).toBe(before);
    expect(mockTelegramOutbox.at(-1)?.text).toContain('подробнее');
  });
});
