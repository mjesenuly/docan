---
name: docan-incident-triage
description: Triage a Docan production problem read-only — a phone alert (ProdApiDown, ProdHigh5xx, ProdSlowP95), "the site is slow/down", 502/504 errors, failing Telegram notifications or payments. Use this first in any incident, before changing anything; it gathers evidence, picks the runbook and drafts the postmortem.
---

# Docan incident triage (read-only first)

Goal: restore service fast, then learn. Never change production state during triage except by following a runbook step (rollback, scale, restart) that you state explicitly first.

## 1. Snapshot (no SSH needed)
`bash .claude/skills/docan-incident-triage/scripts/snapshot.sh` — dispatches the read-only **Ops status** workflow and prints nodes, pods, HPA, warning events, Helm releases.

## 2. Read the alert packet
The Telegram page from the AI on-call responder already lists: top failing route, slowest route, restarts, node CPU, last error log line, deployed commit and its age. Treat it as a hypothesis, verify against the snapshot and dashboards (https://obs.docan.kz → *Docan — RED* / *Docan — USE*).

## 3. Decide with the runbook
Map symptoms to `docs/infra/RUNBOOKS.md`:
| Symptom | Runbook |
|---|---|
| Down / 5xx right after a deploy | 1 — roll back first (`helm -n docan-prod rollback docan <rev>`) |
| p95 up, PgBouncer waiting > 0 | 2 — database saturation |
| Orders arrive, no Telegram | 3 — notifications |
| Stripe errors / refund warning | 4 — payments |
| HTTPS broken | 5 — certificates/ingress |
| Every pod fails probes at once | node-level stall (postmortem-01) |

## 4. After recovery
1. Labeled `bug` issue with the alert text and timeline; fix via **docan-bug-to-pr**.
2. Postmortem from `references/postmortem-template.md` in `docs/infra/postmortem-NN.md` — blameless, timeline in UTC, evidence, action items with owners/issues.
