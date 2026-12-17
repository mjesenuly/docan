# Chaos Game Day — 17 December 2026

Two controlled failures on **production** (approved by the project owner), run with the manual workflow [`chaos-drill.yml`](../../.github/workflows/chaos-drill.yml) and [`infra/chaos/run.sh`](../../infra/chaos/run.sh). An external probe hit the public API (`https://docan.kz/api/v1/public/shops/docan`) once a second during each run.

| | Scenario 1 — kill a pod | Scenario 2 — API down |
|---|---|---|
| Action | delete 1 of 2 prod API pods | scale prod API to 0 for 180 s, then restore |
| Run | [50051556730](https://github.com/mjesenuly/docan/actions/runs/50051556730) | [50060896942](https://github.com/mjesenuly/docan/actions/runs/50060896942) (repeat after the fix below) |
| Buyer impact | **0 of 22** probes failed | 98 of 114 probes failed (503) for the 3 minutes — expected |
| Self-healing | replacement Ready in **4 s** (ReplicaSet + startupProbe) | after restore, Ready in **7 s** |
| Phone alert | none expected (no user impact) — none sent ✅ | **ProdHigh5xx at +96 s, ProdApiDown at +98 s** after the outage began (target < 2 min ✅); **resolved** message 32 s after recovery |
| AI on-call packet | — | sent with version, dashboard link and diagnosis (see screenshots) |

Timeline, scenario 2 (UTC): 13:12:32 API scaled to 0 → 13:12:34 first 503 → 13:14:08 ProdHigh5xx page → 13:14:10 ProdApiDown page → 13:15:32 restore → 13:15:39 Ready → 13:16:11 "resolved" page.

![Alert pages on the phone](chaos-alert-firing.png) ![Resolved page](chaos-alert-resolved.png)

## Findings
1. **First attempt (run 50058291154, 12:58 UTC): no alert at all.** The outage was real (101 of 122 probes failed), but Grafana inside the LGTM container keeps provisioned alert rules and contact points on ephemeral storage; the container had restarted 3 times overnight and lost them. Found with the read-only workflow `obs-alert-diag.yml`. **Fix:** the observability workflow now re-provisions rules, contact point and policy every 15 minutes (idempotent); longer term, a persistent volume for Grafana.
2. **AI diagnosis was wrong about the cause.** Both AI messages blamed the latest deploy (#114) and suggested a rollback, because the evidence packet contains recent deploys but not Kubernetes events (the drill's scale-down was invisible). A human following it would have rolled back a healthy release. Follow-up: [#120](https://github.com/mjesenuly/docan/issues/120) — add deployment events to the evidence and a golden eval case.
3. Rule-based fallback worked: the second page used the rules diagnosis when the AI call was not used, so a page is never blocked by the LLM.

Blameless postmortem of the real overnight incident: [postmortem-01.md](postmortem-01.md). Runbooks: [RUNBOOKS.md](RUNBOOKS.md).

## Dashboards during the drills
Grafana on obs.docan.kz, prod, last 3 hours (Asia/Almaty). **RED:** both outages are the two ~90 % 5xx peaks for `docan.kz` at ~18:00 (first attempt, no alert) and ~18:13 (repeat, alert in 96 s); the API p95 by route stays under 40 ms outside them. **USE:** the "HPA replicas" panel shows desired prod replicas dropping 2 → 0 → 2 twice; node CPU stays below 1 core of 2; PgBouncer has no waiting clients.

![RED dashboard during the drills](grafana-red-gameday.png)
![USE dashboard during the drills](grafana-use-gameday.png)
