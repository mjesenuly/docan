import { createDeps } from './deps.js';
import { buildOncallApp } from './oncall-app.js';
import { clusterSources } from './lib/oncall.js';

const deps = createDeps();
const namespace = process.env.ONCALL_NAMESPACE ?? 'docan-prod';
const app = await buildOncallApp(deps, clusterSources({
  promUrl: process.env.PROM_URL ?? 'http://otel-lgtm.observability.svc.cluster.local:9090',
  lokiUrl: process.env.LOKI_URL ?? 'http://otel-lgtm.observability.svc.cluster.local:3100',
  namespace, repo: process.env.GITHUB_REPO ?? 'mjesenuly/docan',
}), { token: process.env.ONCALL_WEBHOOK_TOKEN ?? '', namespace });
await app.listen({ host: '0.0.0.0', port: 8080 });
process.on('SIGTERM', async () => { await app.close(); await deps.db.end(); deps.redis.disconnect(); process.exit(0); });
