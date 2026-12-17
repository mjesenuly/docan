# Skills inventory

Skills are `SKILL.md` instruction packages that the coding agent loads for a task. **GitHub skills** are vendored as instruction text only (`.md` files — no scripts or binaries executed from third-party repos) into `.claude/skills/vendor/<source>-<name>/` with their `LICENSE` and a `SOURCE` file pinning the exact commit. **Custom skills** live in `.claude/skills/docan-*`.

Status legend: **Used** — loaded and followed on real work, evidence linked · **Applied** — procedure executed on Docan, artifact linked · **Installed** — vendored, not yet exercised on Docan (no usage is claimed).

## GitHub skills (13)

| # | Skill | Source (pinned) | Purpose for Docan | Status | Evidence |
|---|---|---|---|---|---|
| 1 | frontend-design | [anthropics/skills@c82f95b](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design) | Distinctive UI direction, design tokens, self-critique with screenshots | **Used** | Redesign plan ("Almaty bazaar") and screenshots in PR #39 (#38) |
| 2 | verification-before-completion | [obra/superpowers@522986d](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/verification-before-completion) | No "done" without fresh evidence | **Applied** | [verification-log.md](verification-log.md) — red/green re-run of #31 and #50 |
| 3 | test-driven-development | [obra/superpowers@522986d](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/test-driven-development) | Failing test before fix | **Applied** | Same log; bug PRs #32, #37, #51, #54 started from failing tests; codified in `docan-bug-to-pr` |
| 4 | skill-creator | [anthropics/skills@c82f95b](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/skill-creator) | Structure, trigger-oriented descriptions, progressive disclosure | **Applied** | The 3 custom skills below follow its anatomy (frontmatter, `scripts/`, `references/`, "pushy" descriptions) |
| 5 | k6-test-planner | [grafana/xk6-subcommand-agent@4eba7fe](https://github.com/grafana/xk6-subcommand-agent/tree/4eba7fe3da6e4806f420afc54216b0a8175cf636/agents/skills/k6-test-planner) | Map goals → test types, scenarios, thresholds | **Applied** | [../load-testing/TEST_PLAN.md](../load-testing/TEST_PLAN.md) |
| 6 | k6-browser-test | [grafana/xk6-subcommand-agent@4eba7fe](https://github.com/grafana/xk6-subcommand-agent/tree/4eba7fe3da6e4806f420afc54216b0a8175cf636/agents/skills/k6-browser-test) | Real Chromium journeys with Web Vitals | **Applied** | `load/k6/browser.js` reviewed against its checklist (journey restated, env-based secrets, destructive step only on dev with mocked payments) — see TEST_PLAN |
| 7 | systematic-debugging | [obra/superpowers@522986d](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/systematic-debugging) | Root cause before fix | **Installed** | Root-cause investigations (#66 502s, k6 cookie reset) followed the same steps but before the skill was vendored, so no usage is claimed |
| 8 | webapp-testing | [anthropics/skills@c82f95b](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/webapp-testing) | Playwright E2E for the web client | **Installed** | Planned: E2E smoke in CI |
| 9 | office-hours | [garrytan/gstack@dd73a71](https://github.com/garrytan/gstack/tree/dd73a71ae594fe65c82af1eef75059d47766714e/office-hours) | Demand/wedge pressure test | **Installed** | Interactive with the founder; Docan session pending (voice-era runs in `docs/product/office-hours.md`) |
| 10 | plan-ceo-review | [garrytan/gstack@dd73a71](https://github.com/garrytan/gstack/tree/dd73a71ae594fe65c82af1eef75059d47766714e/plan-ceo-review) | Scope cut / 10-star workflow | **Installed** | Voice-era run in `docs/product/ceo-review.md`; Docan session pending |
| 11 | plan-eng-review | [garrytan/gstack@dd73a71](https://github.com/garrytan/gstack/tree/dd73a71ae594fe65c82af1eef75059d47766714e/plan-eng-review) | Architecture, data flow, failure modes | **Installed** | Voice-era run in `docs/product/eng-review.md`; Docan session pending |
| 12 | plan-design-review | [garrytan/gstack@dd73a71](https://github.com/garrytan/gstack/tree/dd73a71ae594fe65c82af1eef75059d47766714e/plan-design-review) | UX friction review | **Installed** | Voice-era run in `docs/product/design-review.md`; Docan session pending |
| 13 | ci-audit | [garrytan/gstack@dd73a71](https://github.com/garrytan/gstack/tree/dd73a71ae594fe65c82af1eef75059d47766714e/ci-audit) | CI speed, critical path, concurrency | **Installed** | Needs the gstack CLI (`bun`); running third-party binaries needs team approval first |

## Custom skills (3)

| Skill | Trigger | What it enforces | Helper scripts |
|---|---|---|---|
| [docan-contract-change](../../.claude/skills/docan-contract-change/SKILL.md) | any endpoint/field/validation change, even from UI requests | OpenAPI-first: spec → route schema with field errors → resilient externals → IDOR scoping → drift gate | `scripts/check.sh` (spec check, type regen + diff, typecheck, tests) |
| [docan-bug-to-pr](../../.claude/skills/docan-bug-to-pr/SKILL.md) | any bug report, error, wrong value, alert pointing at code | labeled issue → failing regression test → fix → red/green proof → PR `Closes #` → CHANGELOG line; 3-attempt budget then escalate | `scripts/new-issue.sh`, `scripts/redgreen.sh` |
| [docan-incident-triage](../../.claude/skills/docan-incident-triage/SKILL.md) | phone alerts, "site down/slow", 5xx, notification/payment failures | read-only snapshot → verify AI on-call packet → runbook choice → bug issue → blameless postmortem | `scripts/snapshot.sh`, `references/postmortem-template.md` |
