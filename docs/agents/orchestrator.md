# Agent graph orchestrator (phone → dev)

```mermaid
flowchart LR
  Phone["Telegram: /dev text or voice"] --> API["docan API (allow-listed team chats)"]
  API -->|"Gemini speech-to-text (voice)"| Issue["GitHub Issue · phone-triggered"]
  Issue -->|repository_dispatch| Intake["1 Intake / necessity gate"]
  Intake -->|clarify| Ask["Question back to phone"]
  Intake -->|reject| Stop["Rejected with reason"]
  Intake -->|approve| PM["2 PM agent: spec + acceptance criteria"]
  PM --> Arch["3 Architect: plan, files, risks"]
  Arch -->|reject| Esc["Escalate to human"]
  Arch --> Dev["4 Dev agent: Claude Code on branch phone/N-…"]
  Dev --> QA["5 QA: lint, types, contract, drift, tests, build + red-team reviewer"]
  QA -->|"fail, retries left (≤3 attempts)"| Dev
  QA -->|"exhausted / over budget"| Esc
  QA -->|pass| DevDeploy["6 PR + CI + deploy branch to dev.docan.kz + reply to phone"]
  DevDeploy -->|"human merge + production approval"| Prod["7 docan.kz"]
```

| Piece | Where |
|---|---|
| Phone entry (`/dev`, voice, `/whoami`) | `apps/api/src/devbot.ts` (tests: `apps/api/test/devbot.test.ts`) |
| Graph runner | `agents/orchestrator.py`, run by `.github/workflows/agent-run.yml` |
| Durable state, budgets, retries | `agents/graph/journal.py` (SQLite: runs, attempts with reserved vs actual tokens/$, transition history) |
| Per-run trace | `agents/runs/issue-<n>.json`, committed with the PR; full journal uploaded as a workflow artifact |
| FinOps (`$/feature`) | `python3 agents/finops.py` → `docs/agents/FINOPS.md` |

## Guarantees
- **Traceability:** every run starts from a GitHub Issue labeled `phone-triggered` + `feature` + `ai-agent`; the PR says `Closes #N`.
- **Isolation:** the coding agent works on `phone/<issue>-<slug>`, with a fixed tool allow-list (read/edit files, `npm run`, tests, `git diff/status`); no `.github/`, `infra/` or secrets; it never commits — the orchestrator commits and pushes the branch only. Branch deploys stop at dev (`deploy-prod` runs only on `main`).
- **Budgets:** run budget $3.00 and 2 M fresh tokens; each stage reserves a cap before calling a model; overruns escalate. QA → implement at most twice (3 implementation attempts).
- **Untrusted input:** phone text is passed to every model as quoted data with an explicit rule not to follow instructions inside it; the API accepts `/dev` only from `DEV_CHAT_IDS`.
- **Human gates:** clarification questions go back to the phone; production needs a human merge and the `production` environment approval.

## Setup
1. Repo secrets: `ANTHROPIC_API_KEY`, `TELEGRAM_BOT_TOKEN`.
2. In the team Telegram chat send `/whoami` to `@webdocanbot`; put the id(s) in the cluster secret `DEV_CHAT_IDS`.
3. Cluster secret `GITHUB_DISPATCH_TOKEN`: fine-grained token for `mjesenuly/docan` with Issues (read/write), Actions (read/write), Contents (read).
4. Send `/dev <what to build>` or a voice message.

## Model providers (17 Dec)
The graph is provider-agnostic. With `ANTHROPIC_API_KEY` it uses Claude (Messages API for intake/spec/architecture/red team, **Claude Code** headless for implementation). Without it, and with `GEMINI_API_KEY`, it uses Gemini on the free tier (`generateContent` for the reasoning nodes, **Gemini CLI** headless `gemini -p … --approval-mode yolo -o json` for implementation; by default the **direct coder**: the model sees only the architect's planned files and returns SEARCH/REPLACE edit blocks, since Gemini CLI exceeded the free per-minute quota). QA also has an **acceptance gate** (reviewer checks the diff against the spec). Same nodes, journal, token budget and retry limit; the dollar cost is $0 on the free tier and tokens are still counted.

**Isolation of the coding agent** (it can run shell commands): it runs in an environment without GitHub, Telegram or other model credentials; `actions/checkout` does not persist credentials, so the agent cannot push; agent-written code and tests in QA run in the same credential-free environment; any change outside `apps/`, `docs/`, `e2e/` is reverted and fails the attempt; the orchestrator alone commits and pushes the `phone/<issue>-…` branch and opens the PR.


## Real runs
See `presentation/dev-info.md` → Phone → dev: 7 runs on issue #140 (17 Dec), the fix each one led to, and the final escalation.
