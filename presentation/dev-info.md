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
**Status (17 Dec, 19:15):** pipeline code, workflow and bot entry are merged; a real end-to-end run needs `ANTHROPIC_API_KEY` and `GITHUB_DISPATCH_TOKEN`, which are not configured yet (issue #4 open). No run is claimed here until one has happened.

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
