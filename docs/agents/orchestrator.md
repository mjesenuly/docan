# Durable coding graph

The SQLite journal in agents/graph implements transitions, exclusive work claims, pre-call budget reservations, per-stage timestamps, actual usage and evidence. Run `python -m unittest discover -s agents/graph`. Test runs use synthetic labels and actors. Production ingress must verify a GitHub issue's labels, authenticate the requester and approver, and supply evidence from actual isolated workers.

```mermaid
flowchart LR
  Intake -->|approve| Spec --> Architecture --> Implement --> QA
  Intake -->|clarify| Human --> Intake
  Intake -->|reject| Rejected
  QA -->|retry budget| Implement
  QA -->|exhausted| Escalated
  QA -->|pass| Dev --> Approval --> Prod
```

Worker integration: reserve a worst-case token and microdollar budget before calling a provider and enforce the returned limits in the provider request. Actual spend and retry history persist per attempt. Stale claims require reconciliation with external execution before release. Do not re-run a deployment because its worker disconnected. Place the database on persistent storage and restrict journal writes to trusted services. This control plane currently has no live phone transport, model execution, GitHub worktree worker, dev deploy or authenticated human approval adapter. The parent issue tracks those integrations.