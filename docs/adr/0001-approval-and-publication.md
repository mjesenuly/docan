# ADR 1 · Separate approval from external publication

Proposed under issue #3. A synchronous create request can reach GitHub even when the client sees a timeout. Retrying it may create a duplicate in a customer repository.

Persist the approved revision and an outbox entry together. Use one worker claim per publication. On success store the GitHub issue reference and post it to the thread. On an ambiguous response preserve pending status and reconcile against an opaque publication marker. If reconciliation cannot establish the outcome, require review. No second write is authorized by a timeout.

Cost: delayed confirmation and operational reconciliation work. Benefit: durable approval and a clear recovery path across process restarts. Acceptance tests cover concurrent reviewers, revoked installations and dropped success responses.