# Docan · Development — reference for graders (not presented)

## Pillars
| Pillar | Where |
|---|---|
| Specification | `docs/specs/PRD.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, **`openapi.yaml`** (22 operations); ADRs `docs/adr/0002–0007` |
| Context | `AGENTS.md` (rules, folder map, exact commands, guardrails) |
| Loop | every change: labeled issue → branch → tests → PR `Closes #N`; CI: ESLint (complexity ≤ 12), strict TS, contract + drift gates, 53 API + 7 web tests on real Postgres/Redis, **Playwright E2E in headless Chromium** (buyer orders on a phone viewport, seller accepts; screenshots as artifacts), web build, gitleaks, semgrep, helm lint; Trivy on images |
| Graph | `agents/orchestrator.py` + `agents/graph/journal.py` + `.github/workflows/agent-run.yml` (`docs/agents/orchestrator.md`) |

## Phone → dev (2.4)
```
Telegram /dev text or voice (Gemini STT) → API (allow-listed team chat) → Issue [phone-triggered]
→ Intake (approve/clarify/reject on the phone) → PM spec → architect plan → Claude Code on phone/<n>-… branch
⇄ QA (lint, types, contract, drift, tests, build) + red-team reviewer, ≤ 3 attempts, $3 budget
→ PR + CI + deploy branch to dev.docan.kz → phone reply: PR, dev URL, tests, $ → human merge + production approval
```
**Status (17 Dec, 21:35): real runs happened, no feature reached dev yet.** Provider: Gemini free tier ($0; no Anthropic budget). Phone message → issue #140 ("WhatsApp button on the order page") → 8 GitHub Actions runs (272,351 tokens, $0; per-run log in `docs/agents/finops.md`). Each run exposed a real weakness, and each was fixed through its own PR (Refs #4):

| Run | Furthest stage | What stopped it → fix |
|---|---|---|
| 50085595560 | implement | Gemini CLI refused an untrusted folder → trust flag (#141) |
| 50087016970, 50088472415 | implement | free-tier 250k input tokens/min quota hit by Gemini CLI → direct coder that sees only planned files (#142, #143) |
| 50093415845 | spec | retryable 429 without the error body → quota-aware waits + model fallback (#144) |
| 50094307737 | QA ×3 → escalated | model rewrote whole files and dropped `decideOrder` → SEARCH/REPLACE edits, clean retries (#145) |
| 50097260634 | **approval (false green)** | only a migration landed; red team saw an empty diff → PR #146 closed unmerged; acceptance gate + full diff (#147) |
| 50098681748 | implement | edits not parsed → tolerant parser (#148) |
| 50099589107 | QA ×3 → escalated | acceptance + red team **passed**, but typecheck/drift/tests/build failed in all 3 attempts → escalated to a human, as designed |

So the graph, budgets, retry limit, escalation, Telegram replies and the run journal are proven on real runs; the free lite model did not write compiling code for a 5-file contract change within 3 attempts. The acceptance gate we added after the false green is the main lesson: green CI is not proof that the spec was implemented. Remaining known gap: a QA reviewer reply with invalid JSON escapes ends the run as `error` instead of `fail`.

## Prod phone alerts + AI on-call (2.4)
Grafana alert rules (prod down, 5xx rate, p95 latency) → webhook → `docan-oncall` (read-only: OTel metrics/logs/traces + recent deploys) → Telegram message with suspected cause, top failing route, deployed commit and suggested rollback/fix (`docs/infra/RUNBOOKS.md`). **Proven on 17 Dec** (Game Day, `docs/infra/chaos-gameday.md`): page in 96 s; the drill exposed a wrong AI diagnosis, fixed with replica evidence and a regression test (#120).

## External APIs (2.5) — all behind timeout + retry with full jitter + circuit breaker + fallback
| API | Use | Hardening |
|---|---|---|
| Telegram Bot | order cards, accept/decline, phone dev entry | secret-token webhook, update dedup, retrying queue |
| Stripe Checkout | card payment after acceptance (test mode) | HMAC signature, event dedup, idempotency key, 30-min expiry, refund flag |
| Gemini | product descriptions, voice transcription | untrusted-data prompt, fallback text |
| GitHub | phone → issue + agent dispatch | fine-grained token, breaker |
Deterministic mocks (`EXTERNAL_MODE=mock`) in CI and load tests.

## Skills (2.2) — `docs/agents/SKILLS_INVENTORY.md`
13 GitHub skills (anthropics/skills, obra/superpowers, grafana/xk6-subcommand-agent, garrytan/gstack) + 3 custom: **docan-bug-to-pr** (TDD red→green script), **docan-contract-change**, **docan-incident-triage**. Red→green proof: `docs/agents/verification-log.md`.

## Load (2.6) — `docs/load-testing/REPORT.md`
k6 protocol (ramping-arrival-rate from Little's Law, personas 60/25/10/5) + headless Chromium in every tier, 1K → 100K. Bottlenecks fixed: DB pool + synchronous click writes (10K p95 3.4 s → 0.28 s), password hashing on the event loop (25K LCP 10 s → 2.3 s); remaining limit: one 2-core node (confirmed on the RED/USE dashboards under load).
