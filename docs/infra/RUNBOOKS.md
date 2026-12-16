# First-response runbooks

Record the alert time, trace ID, deploy revision and affected environment first. The AI diagnostic agent has read-only access. A human authorizes production actions.

| Symptom | Distinguish and diagnose | Mitigate and verify |
|---|---|---|
| Elevated API 5xx after deploy | Compare RED metrics by revision, readiness, upstream error and first failing trace. | Stop promotion; use the verified prior digest when correlated with the release. Confirm error rate and readiness recover. |
| Recording stuck in starting | Check provider callback delivery, event signature outcome, consent and private object arrival using redacted IDs. | Surface failed capture if provider confirms failure; let the host start a new capture. Verify two authorized speakers on a test meeting. |
| Transcription queue age rising | Compare arrivals and completions, retry rate, dependency latency and worker saturation. | Pause excess retries, restore worker capacity or dependency; drain with existing deduplication keys. Verify oldest job age falls. |
| Publication outcome uncertain | Inspect the stored approval revision and operation marker; reconcile against authenticated GitHub events or authorized repository lookup. | Attach the confirmed issue reference. Hold inconclusive attempts for operator review; verify one issue before resuming publication. |
| DB pool saturation or WebSocket fan-out delay | Check pool wait, DB connections, query spans, pod utilization and Redis delivery lag. | Triage slow queries and load-shed expensive work under the configured limits. Confirm throttling is bounded and p95 recovers. |

Planned drills: replace one authorized service pod and inject dependency 503s through a controlled adapter. Document actual alert latency, evidence packet, recovery and follow-up in a dated postmortem after execution.