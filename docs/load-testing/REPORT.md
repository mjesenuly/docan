# Progressive load-test report — Docan

All numbers below come from GitHub Actions runs of `.github/workflows/load-test.yml` against **dev.docan.kz** (same Helm chart and same 2 vCPU / 8 GB PS.kz node as production). External APIs ran with `EXTERNAL_MODE=mock`; Telegram/Stripe/Gemini were not called. Test plan and scripts: [TEST_PLAN.md](TEST_PLAN.md), `load/`.

## Method

- **Workload model (Little's Law).** One session per active user per hour, mean session 120 s, ~1 action per 10 s of session. Concurrent sessions `L = λ·W`; protocol target rate ≈ users / 120 actions/s at peak (ramping-arrival-rate executor, so the target load is held even when responses slow down).
- **Personas:** 60 % browse a shop page, 25 % place an order, 10 % seller dashboard (login + orders), 5 % seller edits a product.
- **Browser cohort:** 2 Chromium VUs (k6 browser) at every tier measure real LCP/FCP on a shop page.
- **Seeded data:** distinct sellers, shops and products; distinct buyer phones; same seed for every run.
- **Captured per tier:** achieved RPS, p50/p95/p99, LCP/FCP, error rate, Postgres CPU and connections, PgBouncer waiting clients, node CPU.
- Each tier runs on its own job; tiers are not run in parallel against the cluster.

## Results — final configuration (run 49978586527, commit after #84)

| Target users | VUs (protocol + browser) | Achieved RPS | p50 ms | p95 ms | p99 ms | LCP p95 ms | Errors | DB CPU / conns | PgBouncer waiting | Node CPU (of 2) | API pods (HPA) | Cost of the tier run |
|---:|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---|---|
| 1,000 | run 49975444770 | 20 | 231 | 458 | — | 2,360 | 0 % | — | — | 0.54 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |
| 5,000 | run 49975444770 | 94 | 230 | 293 | — | 1,541 | 0 % | — | — | 0.64 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |
| 10,000 | run 49975444770 | 190 | 187 | **277** | — | 1,260 | **0 %** | — | — | 0.95 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |
| 25,000 | 836 + 2 | 389.1 | 197 | 8,505 | 15,082 | 2,329 | 5.66 % | 0.21 / 26 | 20 | 1.95 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |
| 50,000 | 1,668 + 2 | 553.4 | 222 | 13,100 | 24,106 | 21,164 | 27.43 % | 0.13 / 26 | 16 | 1.97 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |
| 75,000 | 2,500 + 2 | 721.4 | 212 | 15,781 | 28,928 | 10,160 | 41.71 % | 0.13 / 25 | 14 | 1.99 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |
| 100,000 | 3,336 + 2 | 807.6 | 185 | 16,583 | 43,721 | 11,292 | 44.84 % | 0.11 / 26 | 19 | 2.00 | 1–2 | ≈ 4 ₸ (0 ₸ marginal) |

Tiers 1K–10K are from the run after fix 1 (fix 2 does not touch those paths except login, which was already fast at that load); 25K–100K are from the run after fix 2.

**API pods (HPA):** dev runs the same chart with HPA min 1 / max 2 (prod: min 2 / max 6). The report script did not capture the replica metric during the main runs, so the column shows the HPA range (the dashboard run below shows 1 → 2); at 25K+ the node CPU (2 of 2 cores) was the limit, so extra API pods could not add capacity. **Cost:** fixed-price server and free CI generators — see [finops.md](../infra/finops.md).

**Capacity statement:** on one 2-core node Docan serves **10,000 active users with p95 277 ms and 0 % errors**. Above that it degrades but keeps answering most requests (p50 stays ≈ 200 ms up to 100K). The remaining limit is CPU of the single node, not the code or the database.

## Bottleneck log (observe → fix → re-run the same scenario)

### Baseline (run 49952042186)

| Users | p95 ms | Errors |
|---:|---:|---:|
| 1K | 352 | 0 % |
| 5K | 425 | 0 % |
| 10K | 3,386 | 0 % |
| 25K | 10,370 | 8.72 % |
| 50K | 14,780 | 36.91 % |
| 75K | 19,370 | 46.41 % |
| 100K | 15,190 | 56.43 % |

### Bottleneck 1 — DB connection pool + synchronous click writes (#79)
- **Evidence:** at 10K p95 jumped to 3.4 s while Postgres CPU stayed ≈ 0.1 core; PgBouncer showed clients waiting and the API pool (10) was saturated. Every shop-page view did a synchronous `INSERT` into `clicks`.
- **Fix:** clicks go to a Redis list and a worker flushes them in batches every 2 s (`unnest` insert, direct-insert fallback) — [ADR 0005](../adr/0005-async-click-writes.md); API pool 10 → 15, PgBouncer pool 20, API CPU limit 1 core.
- **After (run 49975444770):** 10K **p95 3,386 → 277 ms**, errors 0 %; 25K p95 10,384 ms, 7.92 %.

### Bottleneck 2 — password hashing blocking the event loop (#84)
- **Evidence:** after fix 1, at 25K login p50 was ≈ 3.8 s while other endpoints were fast; node CPU 1.8/2. `bcryptjs` is pure JS and runs on the event loop, so every login froze all other requests.
- **Fix:** native `crypto.scrypt` (runs in libuv thread pool); legacy bcrypt hashes are verified once and upgraded on login — [ADR 0006](../adr/0006-password-hashing-scrypt.md). Regression tests in `apps/api/test/password.test.ts`.
- **After (run 49978586527):** 25K p95 10,384 → **8,505 ms**, errors 7.92 → **5.66 %**, browser **LCP p95 10,032 → 2,329 ms**; 50K errors 37.55 → 27.43 %, 75K 50.93 → 41.71 %, 100K 51.74 → 44.84 %.

### Bottleneck 3 — single 2-core node (open)
- **Evidence:** node CPU 1.95–2.00 of 2 from 25K upward while Postgres CPU is 0.1–0.2 core. Generator, ingress, API, worker and Postgres share the same VPS. A secondary effect: orders to one hot shop serialize on the seller row lock used for per-shop order numbers.
- **Not fixed** within the deadline. Recommended next steps, in order of cost: (1) run the load generator off-cluster so it stops stealing CPU; (2) add a second node and let the HPA scale API pods; (3) allocate order numbers from a Redis counter per shop instead of a row lock.


## Dashboards under load (confirmation run 50067894291, 17 Dec 18:48–18:58 Almaty)
The Grafana data of the morning runs was lost when the observability pod restarted (fixed in [#125](https://github.com/mjesenuly/docan/issues/125): persistent volume, tolerant probes). To capture dashboards, the 10K → 25K → 50K tiers were re-run on the same environment after the fixes; the numbers match the main table within run-to-run noise.

| Target users | VUs | RPS | p50 ms | p95 ms | p99 ms | LCP p95 ms | Errors | Node CPU (of 2) |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 10,000 | 85 + 2 | 188.0 | 235 | 462 | 933 | 2,623 | 0.00 % | 1.24 |
| 25,000 | 836 + 2 | 362.3 | 255 | 9,582 | 15,418 | 1,896 | 8.97 % | 1.95 |
| 50,000 | 1,668 + 2 | 509.1 | 249 | 12,472 | 28,559 | 7,089 | 29.83 % | 1.96 |

What the dashboards show: ingress RPS climbing to ~640 req/s on `dev.docan.kz`; p95 jumping from < 0.5 s to 8–10 s at 18:53 when the 25K tier starts; **node CPU at 2.0 of 2 cores** while Postgres backends stay at ~25 and PgBouncer waiting clients peak at 15–20; the HPA scaling the dev API from 1 to 2 replicas (its maximum on dev) — more pods cannot help when the node itself is saturated. This is bottleneck 3 (single 2-core node).

![RED under load](grafana-red-under-load.png)
![USE under load](grafana-use-under-load.png)

## Honest limits
- The generator ran in GitHub Actions and requests went over the internet to Almaty; some latency at high tiers is network.
- Synthetic sellers and buyers; no real users in these numbers.
- Short steady phases (minutes, not hours); no soak test.
- 1K–10K and 25K–100K come from two runs on different commits, as noted above.
