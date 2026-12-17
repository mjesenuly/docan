import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, teardown } from './helpers.js';
import { buildOncallApp } from '../src/oncall-app.js';
import { gatherEvidence, ruleDiagnosis, type OncallSources } from '../src/lib/oncall.js';
import { mockTelegramOutbox } from '../src/lib/telegram.js';

const RELEASE = 'abcdef1234567';
const IMAGE_REPO = 'ghcr.io/mjesenuly/docan-backend';
const fake: OncallSources = {
  async prom(q) {
    if (q.includes('http_status_code=~"5..')) return [{ metric: { http_route: '/api/v1/public/shops/:handle/orders' }, value: [0, '2.5'] }];
    if (q.includes('histogram_quantile')) return [{ metric: { http_route: '/api/v1/public/shops/:handle' }, value: [0, '840'] }];
    if (q.includes('restarts')) return [{ metric: { k8s_pod_name: 'docan-api-abc' }, value: [0, '3'] }];
    return [{ metric: {}, value: [0, '1.9'] }];
  },
  async loki() { return ['{"level":50,"msg":"connect ECONNREFUSED docan-pooler:5432"}']; },
  async deployment() { return { image: `${IMAGE_REPO}:${RELEASE}`, rolledOutAt: new Date(Date.now() - 5 * 60_000).toISOString() }; },
  async commit() { return { message: 'Change order query', files: ['apps/api/src/lib/orders.ts'] }; },
};
const alert = { status: 'firing', labels: { alertname: 'ProdHigh5xx' }, annotations: { summary: '5xx > 5 %' }, startsAt: new Date().toISOString(), values: { B: 12 } };

let deps: Deps; let main: FastifyInstance; let oncall: FastifyInstance;
beforeAll(async () => {
  ({ app: main, deps } = await setup());
  deps.cfg.oncallJoinCode = 'join-code-123';
  oncall = await buildOncallApp(deps, fake, { token: 'tok-abc', namespace: 'docan-prod' });
});
afterAll(async () => { await oncall.close(); await teardown(main, deps); });

describe('AI on-call responder', () => {
  it('builds a read-only evidence packet and a rule-based diagnosis naming route, deploy and rollback', async () => {
    const e = await gatherEvidence(fake, alert);
    expect(e.errorRoutes[0]?.route).toContain('orders');
    expect(e.deploy?.sha).toBe('abcdef1');
    const d = ruleDiagnosis(e);
    expect(d).toContain('orders');
    expect(d).toContain('helm rollback docan -n docan-prod');
  });

  it('regression #120 (Game Day): API scaled to 0 is an infrastructure action, not the deploy — no rollback advice', async () => {
    const scaledToZero: OncallSources = {
      ...fake,
      async prom(q) {
        if (q.includes('k8s_deployment_desired')) return [{ metric: {}, value: [0, '0'] }];
        if (q.includes('http_status_code') || q.includes('histogram_quantile') || q.includes('restarts')) return [];
        return [{ metric: {}, value: [0, '0.4'] }];
      },
    };
    const e = await gatherEvidence(scaledToZero, { ...alert, labels: { alertname: 'ProdApiDown' } });
    expect(e.desiredReplicas).toBe(0);
    const d = ruleDiagnosis(e);
    expect(d).toMatch(/0 копий|масштаб/);
    expect(d).toContain('kubectl -n docan-prod scale deploy/docan-api --replicas=2');
    expect(d).not.toContain('helm rollback');
    expect(d).not.toContain('вероятная причина');
  });

  it('degrades gracefully when evidence sources fail', async () => {
    const broken: OncallSources = { prom: () => Promise.reject(new Error('down')), loki: () => Promise.reject(new Error('down')), deployment: () => Promise.reject(new Error('down')), commit: () => Promise.reject(new Error('down')) };
    const e = await gatherEvidence(broken, alert);
    expect(e.errorRoutes).toEqual([]);
    expect(ruleDiagnosis(e)).toContain('Рекомендация');
  });

  it('rejects webhooks without the token and pages subscribed chats', async () => {
    expect((await oncall.inject({ method: 'POST', url: '/alert', payload: { alerts: [alert] } })).statusCode).toBe(401);
    const tg = (payload: object) => main.inject({ method: 'POST', url: '/api/v1/webhooks/telegram', headers: { 'x-telegram-bot-api-secret-token': 'tg-secret' }, payload });
    await tg({ update_id: 900, message: { chat: { id: 31337 }, text: '/oncall wrong-code' } });
    await tg({ update_id: 901, message: { chat: { id: 31337 }, text: '/oncall join-code-123' } });
    const r = await oncall.inject({ method: 'POST', url: '/alert', headers: { authorization: 'Bearer tok-abc' }, payload: { alerts: [alert] } });
    expect(r.json().sent).toBe(1);
    const page = mockTelegramOutbox.at(-1)!;
    expect(page.chatId).toBe(31337);
    expect(page.text).toContain('ProdHigh5xx');
    expect(page.text).toContain('abcdef1');
  });
});
