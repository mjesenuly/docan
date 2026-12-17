import Fastify, { type FastifyInstance } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import type { Deps } from './app.js';
import { diagnose, formatAlert, gatherEvidence, type GrafanaAlert, type OncallSources } from './lib/oncall.js';

function tokenOk(header: string | undefined, token: string): boolean {
  const a = Buffer.from(header ?? ''); const b = Buffer.from(`Bearer ${token}`);
  return token.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

/** Receives Grafana alert webhooks, attaches a read-only diagnostic packet and pages the on-call chats. */
export async function buildOncallApp(deps: Deps, sources: OncallSources, opts: { token: string; namespace: string }): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' }, bodyLimit: 256 * 1024 });
  app.get('/healthz', async () => ({ ok: true }));
  app.post<{ Body: { alerts?: GrafanaAlert[] } }>('/alert', async (req, reply) => {
    if (!tokenOk(req.headers.authorization, opts.token)) return reply.code(401).send({ error: 'unauthorized' });
    const chats = (await deps.db.query<{ chat_id: string }>('SELECT chat_id FROM oncall_subscriber')).rows.map((r) => Number(r.chat_id));
    let sent = 0;
    for (const alert of (req.body.alerts ?? []).slice(0, 5)) {
      const evidence = await gatherEvidence(sources, alert, opts.namespace);
      const diagnosis = await diagnose(deps.cfg, evidence);
      const text = formatAlert(evidence, diagnosis);
      req.log.info({ alert: evidence.alert.name, status: evidence.alert.status, diagnosis: diagnosis.source, chats: chats.length }, 'oncall page');
      for (const chat of chats) { await deps.telegram.sendMessage(chat, text).catch((err: Error) => req.log.warn({ err: err.message }, 'page failed')); sent++; }
    }
    return { ok: true, sent };
  });
  return app;
}
