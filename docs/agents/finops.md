# Agent FinOps log ($/feature)

**Status 17 Dec 2026:** 8 orchestrator runs on one phone-triggered issue (#140), **272,351 tokens, $0** (Gemini free tier, `gemini-3.5-flash-lite`). **Features shipped: 0**, so `$/feature` is not defined yet; cost per run is $0 and **tokens per run average 34,044**. Source: stage lines of each GitHub Actions run (the same numbers are in the per-run journal artifact `agent-run-140.zip`).

| Run | Started | Tokens | Model calls | Cost | Outcome |
|---|---|---:|---:|---:|---|
| [50085595560](https://github.com/mjesenuly/docan/actions/runs/50085595560) | 17 Dec 15:14 UTC | 3,440 | 3 | $0 | implement error (Gemini CLI untrusted folder) |
| [50087016970](https://github.com/mjesenuly/docan/actions/runs/50087016970) | 17 Dec 15:20 UTC | 3,366 | 3 | $0 | implement error (429 per-minute quota) |
| [50088472415](https://github.com/mjesenuly/docan/actions/runs/50088472415) | 17 Dec 15:27 UTC | 3,426 | 3 | $0 | implement error (429 after 3 waits) |
| [50093415845](https://github.com/mjesenuly/docan/actions/runs/50093415845) | 17 Dec 15:50 UTC | 291 | 1 | $0 | spec error (retryable 429) |
| [50094307737](https://github.com/mjesenuly/docan/actions/runs/50094307737) | 17 Dec 15:54 UTC | 67,435 | 9 | $0 | QA failed 3× → escalated |
| [50097260634](https://github.com/mjesenuly/docan/actions/runs/50097260634) | 17 Dec 16:10 UTC | 22,889 | 5 | $0 | false green → PR #146 closed unmerged |
| [50098681748](https://github.com/mjesenuly/docan/actions/runs/50098681748) | 17 Dec 16:16 UTC | 25,654 | 4 | $0 | implement error (edits not parsed) |
| [50099589107](https://github.com/mjesenuly/docan/actions/runs/50099589107) | 17 Dec 16:20 UTC | 145,850 | 8 | $0 | QA failed 3× → escalated |
## Where the tokens went
- **Implementation** is 81 % of tokens (221,878 of 272,351): the coder gets the planned files in full on each attempt.
- **Retries** cost the most: the two runs that used all 3 attempts took 213,285 tokens, 78 % of the total.
- **Failure rate:** 8 of 8 runs ended without a merged feature; 1 false green was caught by review and closed (PR #146), which led to the acceptance gate (#147).

## How it would be priced on a paid model
The budget guard in `agents/orchestrator.py` caps a run at $3 and 2 M tokens and fails closed. With a paid provider the same journal records dollar cost per stage (`PRICE` table), and `$/feature` = total cost of all runs ÷ features merged to `main` through the pipeline.

## Cloud billing alerts and keyless CI
- **Budget alerts:** not set up because the bill cannot surprise us. PS.kz charges a fixed 29,430 ₸/month for the VPS and load tests add 0 ₸ (`docs/infra/finops.md`); there is no usage-based cloud account to alert on.
- **OIDC:** not used. PS.kz offers no cloud API or identity provider for GitHub OIDC, so deploys use an SSH deploy key stored as a GitHub Actions secret, limited to the `deploy` user. On EKS/GKE this would be replaced by OIDC federation.
