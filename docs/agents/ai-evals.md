# AI evals — Docan

Docan uses a model in three places: **product descriptions** (Gemini, seller presses a button), the **AI on-call diagnosis** (Gemini, on a production alert, with a rule-based fallback) and **voice transcription** for phone requests. Before any prompt or model change is promoted, the golden sets below must pass.

| Golden set | Cases | What the grader checks |
|---|---|---|
| [`apps/api/evals/oncall.golden.json`](../../apps/api/evals/oncall.golden.json) | API scaled to 0 after a deploy (Game Day), 5xx right after a deploy, CPU saturation, DB pool down with restarts, no evidence at all | cause class; rollback advised **only** when a recent deploy is the cause; must name the evidence (route, pod, sha); **no invented routes**; no blaming a deploy that is not the cause |
| [`apps/api/evals/descriptions.golden.json`](../../apps/api/evals/descriptions.golden.json) | cake with notes, sparse dress, **prompt injection in seller notes**, Latin title, kids' toy | length 40–600, names the product, Russian, **no numbers that are not in the input** (no invented specs), no injection compliance, no mock marker |

Graders: [`apps/api/src/lib/ai-evals.ts`](../../apps/api/src/lib/ai-evals.ts). Each grader has its own negative test (a bad answer must fail).

## Where they run
- **CI, every PR** (`npm test` → `test/evals.test.ts`): grades the deterministic paths — the rule diagnosis and the fallback description — and checks the prompt contract (grounding rules, scale-down rule, seller notes marked as data). Metered APIs are never called from CI.
- **Live model, before promoting a prompt/model change**: `EXTERNAL_MODE=live GEMINI_API_KEY=… npm run eval:live -w apps/api` grades the configured model (`GEMINI_MODEL`) with the same graders, records latency per case and writes `eval-live-report.json`; it exits non-zero unless every case passes.

## What the evals already caught (17 Dec)
1. **Rollback advice without a deploy.** When no release was recent (CPU saturation, DB pool down, no evidence), the rule diagnosis still ended with "масштабировать или откатить". A rollback cannot fix those; the recommendation now says so and points to the runbooks.
2. The Game Day case (API scaled to 0) is in the set as a regression for #120.

## Live-model results
| Run | Model | Prompt version | Passed | Notes |
|---|---|---|---:|---|
| [50077264575](https://github.com/mjesenuly/docan/actions/runs/50077264575), 17 Dec | gemini-3.5-flash-lite | v1 (before tuning) | **5 / 10** | descriptions 4/5 (cake: product name missing); on-call 1/5 — did not cite route/pod/sha, missed the rollback for a real bad deploy, no "Рекомендация" line; fastest answers likely cut by the 400-token limit of a thinking model |

| [50079799608](https://github.com/mjesenuly/docan/actions/runs/50079799608), 17 Dec | gemini-3.5-flash-lite | v2 (#134) | **6 / 10** | descriptions 5/5; on-call 1/5 by the old grader. Review of the answers: 2 failures were **grader bugs** ("коммит не связан" read as blaming; trailing "." read as part of a route); real model errors: CPU saturation not named, and with no evidence the model **invented** "desiredReplicas = 0" |

| [50101134652](https://github.com/mjesenuly/docan/actions/runs/50101134652), 17 Dec | gemini-3.5-flash-lite | v3 (#137) | **8 / 10** | descriptions 5/5; on-call 3/5: scale-to-zero, bad-deploy rollback and CPU saturation now correct. Still failing: the DB-pool case does not cite the crashing pod; with **no evidence** the model still invents "desiredReplicas = 0" and a scale-up command, so the rule diagnosis stays the production fallback |

**Changes driven by the live run (#134):** the on-call prompt now requires citing route/pod/sha, a final "Рекомендация:" line, rollback only for a release < 1 h old, and the scale-up command when desiredReplicas = 0; output limits 400 → 1024 tokens (on-call) and 200 → 600 (descriptions); the description prompt requires the full product name and forbids numbers not in the input. Production keeps the **rule diagnosis as fallback**, which passes 5/5 in CI.

**Round 2 (#137):** grader fixed (negation, alternatives such as "до нуля" / commit title, punctuation) and made **stricter**: it now fails any answer that claims a scale-down not present in the evidence. Prompt v3: name CPU saturation when nodeCpuCores > 1.6; never assert fields that are absent. Its live run (50101134652) is in the table above.

## Not covered yet
Voice transcription quality (needs a recorded, consented audio set); the no-evidence hallucination is the open model issue.

## Seen in production (17 Dec, 22:00)
A real `ProdSlowP95` fired and resolved within ~5 min, most likely one slow request (Stripe checkout) at near-zero traffic while the demo was recorded. The AI diagnosis was weak: the evidence is collected at notify time, so it saw p95 = 9 ms and no route, and on the **resolved** message it still advised `helm rollback` for a release that changed only agent code. Fixed now: the alert needs ≥ 0.5 req/s (`infra/observability/apply.sh`). Known, not fixed before the defense (would need a production release the night before): no recommendation on resolved alerts, and rollback advice only when the last release changed application code.

