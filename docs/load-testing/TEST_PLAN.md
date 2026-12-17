# Load test plan (k6-test-planner)

Produced by following the **k6-test-planner** skill (grafana/xk6-subcommand-agent@4eba7fe).

## System overview
Docan serves public shop pages (`docan.kz/<shop>` → static web + `GET /api/v1/public/shops/:handle`, Redis-cached), accepts orders (`POST …/orders`, idempotent, Postgres via PgBouncer, Telegram notification via BullMQ worker), tracks clicks, and serves sellers a dashboard (`/me/*`). Critical journeys: **buyer opens a shop and orders**, **seller sees and decides orders**. Single k3s node, 2 vCPU / 8 GB (PS.kz Almaty); tests target `dev.docan.kz` (external APIs mocked).

## Test matrix
| Goal | Type | Skill | Key parameters |
|---|---|---|---|
| Endpoints work at all | Smoke | k6-smoke-test pattern | 1K tier (9 actions/s), must be ~0 % errors |
| Expected traffic (1K–25K active users) | Load | k6-load-test | ramping-arrival-rate, Little's Law rates 9–209 actions/s |
| Breaking point (50K–100K) | Stress | k6-load-test (stress) | 417–834 actions/s on one 2-vCPU node |
| Real UI under load | Browser | k6-browser-test | 2 Chromium VUs per tier, full order journey, LCP/FCP |
| Stability over hours | Soak | k6-load-test (soak) | **not run** (time); recommended: 25K tier for 2 h |

## Per-test details
- **protocol.js** — target: `/:handle` HTML, shop API, clicks, orders, order status, login + `/me/orders` + `/me/stats`. Personas 60/25/10/5 %. Thresholds: `http_req_failed < 5 %`, shop API p95 < 500 ms; per-endpoint submetrics recorded. Data: 5 seeded shops × 4 products (`load/seed.sh`), seller password via env.
- **browser.js** — journey: open random shop → click first "Заказать" → type name and phone → submit → assert "Заказ №" on the order page. Destructive step (order) is safe: dev only, payments mocked. Threshold: LCP p95 < 2.5 s.
- **Dependencies**: dev deployed with `loadtest.enabled`, runner IP whitelisted on the dev ingress for the tier, `x-loadtest-token` from the cluster secret, observability stack for server-side metrics (`load/collect.sh`).

## Execution order
1K smoke → 5K → 10K → 25K load → 50K → 75K → 100K stress, sequentially (`max-parallel: 1`), browser cohort in parallel with each tier.
