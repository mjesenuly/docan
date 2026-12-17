# Docan — витрина и заказы в одной ссылке

**Docan** is a link-in-bio storefront for Kazakhstan Instagram sellers (Track B #19, Linktree / Stan Store). A buyer opens `docan.kz/<shop>`, picks a product and orders in two taps; the seller gets the order in Telegram with **Accept / Decline** buttons; once accepted, the buyer can pay by card. No more "сколько стоит?" in DMs.

| | URL |
|---|---|
| Production | **https://docan.kz** (also `app.docan.kz`) |
| API | https://api.docan.kz/api/v1 |
| Dev (auto-deployed on every merge) | https://dev.docan.kz |
| Observability (login required) | https://obs.docan.kz |
| Telegram bot | [@webdocanbot](https://t.me/webdocanbot) |

## What it does
- **Shop page** — products in grid or list, search, price tags, order form as a bottom sheet; page data cached in Redis.
- **Orders** — idempotent (double taps create one order), per-shop numbers #1, #2…, Kazakhstan phone normalisation, field-level validation.
- **Telegram** — order notifications via a background worker with retries; Accept/Decline buttons; one chat can serve several shops.
- **Payments** — Stripe Checkout (test mode), only after the seller accepts; signed, deduplicated webhooks; refund flag for money on non-accepted orders.
- **AI** — Gemini writes product descriptions, with a graceful fallback; an AI on-call responder diagnoses production alerts.
- **Photos** — from the phone gallery, resized in the browser, verified by content on the server.

## Architecture
```mermaid
flowchart LR
  Buyer & Seller --> NGINX[NGINX Ingress<br/>TLS 1.2/1.3 · HSTS · rate limits]
  NGINX -->|docan.kz| Web[web<br/>Vite SPA on nginx]
  NGINX -->|/api · api.docan.kz| API[api<br/>Fastify · HPA 2–6]
  API --> Redis[(Redis<br/>cache + BullMQ)]
  API --> PgB[PgBouncer] --> PG[(Postgres<br/>CloudNativePG)]
  Redis --> Worker[worker] --> TG[Telegram Bot API]
  API --> Stripe[Stripe] -->|signed webhook| API
  API --> Gemini[Gemini]
  API & Worker -->|OTLP| LGTM[OTel → Grafana LGTM<br/>obs.docan.kz]
  Collector[OTel collector<br/>kubelet · k8s · ingress · Postgres · logs] --> LGTM
  LGTM -->|SLO alerts| Oncall[AI on-call responder<br/>read-only] --> TG
```
Runs on **k3s** on a PS.kz VPS in Almaty (2 vCPU / 8 GB), images in GHCR, Helm chart with `dev` and `prod` namespaces, cert-manager (Let's Encrypt), CloudNativePG. Details: [docs/specs/ARCHITECTURE.md](docs/specs/ARCHITECTURE.md).

## AI-native delivery pipeline
Labeled GitHub Issue → isolated branch → spec/OpenAPI first → code + failing test first for bugs → CI gates (lint with complexity ≤ 12, strict types, 34 tests on real Postgres/Redis, API-vs-OpenAPI drift, gitleaks, semgrep, Helm lint) → images + Trivy (block CRITICAL) → auto-deploy to `dev` + smoke test → **human approval** → `prod` with `helm --atomic` rollback. Agent rules: [AGENTS.md](AGENTS.md); skills: [docs/agents/SKILLS_INVENTORY.md](docs/agents/SKILLS_INVENTORY.md).

## Quickstart (local)
Requires Node 22, Postgres 16, Redis 7.
```bash
npm ci
cp .env.example .env            # EXTERNAL_MODE=mock needs no third-party keys
createdb docan && npm run migrate -w apps/api   # after `npm run build -w apps/api`
npm run dev -w apps/api         # API on :8080
npm run dev -w apps/web         # web on :5173 (proxies /api)
npm test                        # 34 tests; needs DATABASE_URL/REDIS_URL (see AGENTS.md)
```

## Repository map
| Path | Contents |
|---|---|
| `apps/api`, `apps/web` | API + worker + on-call responder; web client |
| `docs/specs` | PRD, architecture, data model, **openapi.yaml** |
| `docs/product` | pivot record, validation, interviews, unit economics, logo |
| `docs/agents` | skills inventory, verification log, orchestrator |
| `docs/infra` | runbooks, postmortem, backup-restore drill, FinOps |
| `docs/load-testing` | test plan and 1K → 100K report |
| `infra/` | cluster bootstrap, Helm chart, observability, drills, reports |
| `load/` | k6 protocol + browser simulation |
| `.claude/skills` | 13 vendored GitHub skills + 3 custom Docan skills |
| [CHANGELOG.md](CHANGELOG.md) | public changelog and feedback → ship cycles |

## Team
Course project, AI-Native Software Engineering, December 2026. Submission link: [github-link.txt](github-link.txt).
