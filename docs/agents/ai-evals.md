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

**Changes driven by the live run (#134):** the on-call prompt now requires citing route/pod/sha, a final "Рекомендация:" line, rollback only for a release < 1 h old, and the scale-up command when desiredReplicas = 0; output limits 400 → 1024 tokens (on-call) and 200 → 600 (descriptions); the description prompt requires the full product name and forbids numbers not in the input. Production keeps the **rule diagnosis as fallback**, which passes 5/5 in CI.

## Not covered yet
Voice transcription quality (needs a recorded, consented audio set); live-model results are not recorded here until a run with a key has happened.
