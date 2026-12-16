---
name: publication-contract-review
description: Check the approval API boundary whenever a change can publish a meeting decision to a GitHub repository.
---

Trigger on draft edits, approval, dismissal, public issue creation, credential changes or retry policy.

1. Read ADR 0001 and the current OpenAPI document. Identify the exact authorized transition and who can call it.
2. Run `node .agents/skills/publication-contract-review/check.mjs`. A decision-bearing mutation must require a specific revision. Approval returns a durable operation that can be polled.
3. Trace the implementation for destination authorization, optimistic concurrency, unique publication claims and uncertain-outcome reconciliation. Verify that model output alone never invokes GitHub.
4. Require runtime evidence for concurrent approval, a dropped GitHub success response and revoked installation. Record missing implementation tests separately from the static result.
5. Link the issue, contract diff, check output and any runtime test traces in the PR.