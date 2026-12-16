# Vitrina architecture

```mermaid
flowchart LR
  Buyer --> CF[Cloudflare WAF] --> Ingress[NGINX Ingress]
  Seller --> CF
  Ingress -->|vitrina.kz| Web[Web: public pages + seller dashboard]
  Ingress -->|api.vitrina.kz| API
  Web --> API
  API --> Redis[(Redis: page cache + BullMQ)]
  API --> PgB[PgBouncer] --> PG[(PostgreSQL)]
  Redis --> Worker
  Worker --> TG[Telegram Bot API]
  Worker --> Gemini
  API --> Stripe
  Stripe -->|signed webhook| API
  API --> OTel[OTel Collector]
  Worker --> OTel
  OTel --> LGTM[Grafana / Loki / Tempo / Prometheus]
```

* **Stack:** TypeScript monorepo. `apps/api` (Fastify, Drizzle ORM, PostgreSQL), `apps/worker` (BullMQ), `apps/web` (Next.js). Contract `docs/specs/openapi.yaml` → generated types; CI fails on drift.
* **Hot path:** `GET /p/{handle}` reads from Redis (TTL 60 s, invalidated on seller edit). DB only on cache miss.
* **Slow work off the request thread:** Telegram sends, Gemini calls and Stripe reconciliation run in the worker queue.
* **Resilience for every external call:** timeout, retries with exponential backoff + jitter, circuit breaker; order creation never depends on Telegram/Gemini being up.
* **Hosting:** Hetzner VPS + k3s (approved equivalent), Helm charts with `dev` and `prod` namespaces, cert-manager TLS, OTel → Grafana LGTM.
