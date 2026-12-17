---
name: docan-bug-to-pr
description: Fix any Docan bug reported by a user, teammate, load test, alert or phone message with the TDD bug-to-regression loop and proper GitHub traceability. Use whenever someone says something "doesn't work", "is wrong", "shows an error", reports a 4xx/5xx, a wrong number/status/price, or a monitoring alert points at a code defect — before touching code.
---

# Docan bug → regression test → PR

Every fix must be reproducible, proven by a test that failed first, and traceable to a labeled issue. Budget: at most 3 implementation attempts; if the third fails, stop and escalate to a human with what you learned.

## 1. Issue
`bash .claude/skills/docan-bug-to-pr/scripts/new-issue.sh "<symptom in user words>" bug [security|infra|...]` — the body must state where it was found (live site, load test, alert) and the expected behaviour as checkboxes.

## 2. Reproduce with a failing test (RED)
- API/domain bugs: add a test in `apps/api/test/*.test.ts` named `regression #<issue>: …` that reproduces the exact symptom.
- Run it and **see it fail for the expected reason** (not a typo or setup error). Paste the failure line into your notes.

## 3. Fix (GREEN)
Smallest change that makes the test pass without weakening other tests. Keep server rules authoritative (the browser is never trusted).

## 4. Prove the test guards the bug
`bash .claude/skills/docan-bug-to-pr/scripts/redgreen.sh <file-with-fix>`: stashes your fix, runs the suite (must fail), restores it, runs again (must pass). Paste both outputs in the PR.

## 5. Ship
Branch `fix/<issue>-<slug>`, commits `(Refs #<issue>)`, PR body `Closes #<issue>` + RED/GREEN evidence + what users will notice. Add a line to `CHANGELOG.md` in user language. Merge only with green CI; production needs human approval.
