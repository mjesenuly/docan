# Engineering review · 16 December 2026

Reviewed the [engineering review framework](https://github.com/garrytan/gstack/blob/main/plan-eng-review/SKILL.md), [evidence ledger](review-evidence.md) and issue #3. Scope is pre-code architecture.

**Data flow.** Authenticated room → recording provider → private object → verified completion event → durable transcription job → timestamped segments → structured extraction → editable draft → authorized approval → publication worker → GitHub Issue link posted to the thread. Preserve meeting, recording, segment, draft revision, reviewer, installation/repository ID and publication attempt IDs. Keep tokens and audio bodies outside logs.

**Boundaries.** The model reads transcript data and proposes titles and citations. Only the publication worker holds scoped GitHub credentials. On every approval, recheck membership, reviewer role, draft revision and permitted destination. An authenticated app route resolves citations under current channel permissions. Validate segment IDs and time bounds against the recording. Optional owners must be explicitly mapped to assignable GitHub users.

| Failure or race | Required behavior and proof |
|---|---|
| Duplicate capture event or worker restart | Deduplicate provider event and recording IDs; resume persisted stage. Test delivery twice across restart. |
| Crosstalk, cancellation or retracted owner | Include gold cases for technical terms, deferrals, reversals, ambiguous speakers and empty meetings. Measure false drafts, missed commitments, owner correctness and citation validity per case. |
| Two reviewers approve simultaneously | Transactionally claim the draft revision, store a unique publication operation, and return the existing status on repeated approval. Test racing requests. |
| GitHub created the issue but its response was lost | Mark outcome uncertain, reconcile via a stable publication marker and authenticated webhook or repository lookup. Hold unresolved attempts for reconciliation. Blind retries can create duplicates. |
| Missing media, provider timeout or failed extraction | Persist distinct failure stages, timeouts, capped backoff with jitter and worker budgets. Retry transient failures; show recoverable status in the thread. |
| A channel member loses access | Enforce on search, WebSocket subscriptions and playback as well as the UI. Test a former member opening a saved source link. |

Change driven by review: split approval from publication, add an uncertain-outcome state and make recording health independent of extraction success. Metrics: end-of-meeting to reviewable draft, approval-to-verified issue, duplicate rate, token and media cost per minute. Simulate metered providers during load; demonstrate real voice, transcription and authorized publication separately. All tests here are acceptance criteria pending implementation.
