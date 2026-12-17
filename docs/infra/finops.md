# FinOps — monthly cost of running Docan

Date: 17 Dec 2026. Currency: tenge (₸). Tags: **B** billed, **M** measured, **A** assumption. Unit economics per seller: [unit-economics.md](../product/unit-economics.md).

## Idle baseline (what we pay now)
| Item | Monthly | Tag |
|---|---:|---|
| PS.kz cloud server, Almaty: 2 vCPU / 8 GB RAM / 40 GB SSD + public IP — runs k3s with prod, dev, Postgres, Redis and the LGTM observability stack | 29 430 ₸ | B |
| Domain `docan.kz` (9 590 ₸/year) | ≈ 800 ₸ | B |
| Container registry (GHCR), CI and load generators (GitHub Actions, public repository) | 0 ₸ | B |
| TLS (Let's Encrypt), Telegram Bot API | 0 ₸ | B |
| Gemini (product descriptions, voice transcription), current usage | ≈ 0 ₸ (free tier) | M |
| Phone → dev agent runs (Gemini free tier, 7 runs on #140, ≈ 0.26 M tokens counted by the journal across the runs that reached a model) | 0 ₸ | M |
| Stripe | 0 ₸ (test mode) | B |
| **Total** | **≈ 30 230 ₸ / month** | |

## Peak load-test cost (1K → 100K tiers)
The load generators run in GitHub Actions, and the target is the same fixed-price server, so a test run adds **no marginal cloud cost**: no autoscaled nodes, no per-request billing, egress included in the server price.

| Run | What ran | Server time used | Marginal cost |
|---|---|---|---|
| One tier (k6 protocol + 2 Chromium VUs, 90 s steady + ramp) | ~4–6 min of the server | ≈ 4 ₸ of the monthly price (29 430 ₸ ÷ 720 h × 0.1 h) | 0 ₸ |
| Full 7-tier suite (3 runs on 16–17 Dec) | ~25–35 min each | ≈ 25 ₸ each | 0 ₸ |
| If the same suite ran against pay-per-use cloud nodes | not measured | — | A: would scale with node-hours; the reason we kept a fixed-price node during tests |

**Hidden cost found:** at 25K+ users the generator itself and the observability stack share the 2 cores with the application, which is part of bottleneck 3 in the [load report](../load-testing/REPORT.md).

## Scale-out cost (from unit economics)
| Active sellers | Infra / month | Shape |
|---:|---:|---|
| 1 000 | 30 229 ₸ | today's single node (B) |
| 10 000 | 130 799 ₸ | 3 nodes + off-node backups / object storage (A) |
| 100 000 | 680 799 ₸ | 12 nodes + managed Postgres HA + CDN for photos (A) |

## Savings strategy
- **Spot / preemptible:** only for restartable work — load generators (already on free CI runners), the BullMQ worker and the click flusher (idempotent, retried). Never for Postgres or the single API node.
- Move observability (LGTM) to its own small node before scaling the API; it is the largest idle consumer of RAM.
- Photos to object storage + CDN at 10K sellers instead of Postgres.
- Keep the generator off the target node for every future test.

## Guardrails and gaps
- PS.kz is prepaid: the balance is the hard spending cap (no surprise bill). There is **no automated billing alert** yet — a manual balance check is in the runbook.
- No WAF / DDoS service in front (Cloudflare was not set up); NGINX rate limits and body-size caps are the only edge protection.
