# Postmortem 01 — cluster-wide probe timeouts during overlapping rollouts

**Date:** 17 Dec 2026, ~00:15–00:18 UTC (05:15 Almaty) · **Severity:** SEV-3 (no confirmed user-facing outage) · **Status:** action items in progress
**Format:** blameless. We describe what the system did and why, not who did what.

## Summary
For about three minutes every pod on the single node failed liveness/readiness probes at the same time (API, web, Postgres, CoreDNS, cert-manager, the CloudNativePG operator). Kubelet restarted the CNPG operator (8 restarts in total since bootstrap) and briefly marked API pods unready. The cluster recovered by itself; no data was lost.

## Timeline (UTC)
| Time | Event |
|---|---|
| 00:16 | PR #54 (order numbers + validation) merged → `Build and deploy` builds images, `deploy-dev` starts a Helm upgrade in `docan-dev` (new API with migration `005_order_numbers`, web, worker). |
| ~00:16 | A production promotion of the previous build was approved at about the same time → rolling update in `docan-prod` (2 API + 2 web + worker, `maxSurge: 1`). |
| 00:16–00:18 | Events: probe timeouts on **all** namespaces (`context deadline exceeded` on 1 s probes), Redis `redis-cli ping timed out after 1s`, CNPG operator liveness failures → restart. |
| 00:19 | Read-only snapshot (`Ops status`) shows node CPU back to 180 m / 2000 m, memory 31 %, all pods Running. |

## Impact
- Short readiness flaps of API pods in both namespaces; ingress keeps routing only to ready endpoints, so requests at worst saw latency, not errors. No 5xx data exists for that window (see *what went poorly*).
- CNPG operator restarts do not affect running Postgres instances.

## Root cause (probable)
Two rollouts plus image pulls/extraction on a **2-vCPU** node saturated CPU (and possibly disk I/O) for a short time. Our probes used the Kubernetes default **1 s timeout**, so every component that did not answer within a second during the spike was counted as failed. The operator's liveness failures caused restarts, which added more startup work.

We call this *probable*: the observability stack (#56) was installed **after** the incident, so there are no node CPU/IO metrics for the window. The evidence is the cluster-wide, simultaneous nature of the failures and their exact overlap with two rollouts.

## What went well
- `helm --atomic` and readiness gates meant no broken version was promoted; everything self-healed.
- The read-only `Ops status` workflow (added the same night) gave a full picture without SSH.

## What went poorly
- No metrics for the window → the cause cannot be proven.
- 1-second probe timeouts are too aggressive for a 2-vCPU node under deploy load.
- Dev and prod rollouts could overlap freely.

## Action items
| # | Action | Status |
|---|---|---|
| 1 | Observability: node/pod CPU, memory, restarts; RED/USE dashboards | ✅ done (#56, #57) |
| 2 | Phone alerts + AI on-call diagnosis for prod down / 5xx / p95 | ✅ done (#58, #59) |
| 3 | Raise probe `timeoutSeconds` to 3 s for API, web, worker, Redis, on-call | ✅ done (#63) |
| 4 | Add USE panel for node disk I/O | ⏳ open |
| 5 | Avoid approving prod while a dev rollout is running; document in RUNBOOKS | ✅ done (RUNBOOKS, node-level stall) |
| 6 | Long term: second node or larger VPS so one node is not both control plane and the only worker | ⏳ budget decision |
