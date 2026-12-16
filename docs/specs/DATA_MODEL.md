# Proposed PostgreSQL model

| Relation | Identity, invariants and access |
|---|---|
| workspace, membership | Unique (workspace, user). Store workspace role and active status. |
| channel, channel_member | Channel belongs to one workspace. Unique (channel, user). Membership gates search, events and playback. |
| thread, message | Each thread belongs to one channel. Store monotonic per-channel event sequence and timestamp. GIN index on full-text vector; filter membership before returning results. |
| meeting, participant | Meeting belongs to a channel and thread. Unique (meeting, user). Track present/left and consent version. |
| recording, provider_event | Unique recording provider ID; immutable private object key and state. Unique (provider, delivery ID) rejects duplicate callbacks. |
| segment | Key (recording, segment ID), start and end milliseconds; require end > start >= 0. Store speaker label separately from user identity. |
| draft, draft_revision, citation | Unique (draft, revision); each citation must reference the same meeting's recording. Unknown owner remains null. Store edited text, permitted repository ID, source segments. |
| installation_repository | Record installation ID, repository ID, workspace, permissions and suspension state. Resolve by ID on approval and publish. |
| publication, outbox | Unique (draft, approved revision) and at most one active/published operation per draft. Lock the draft for approval. Save attempt ID, issue number, URL, retry budget, and uncertain outcome. |
| run, transition | Persist engineering-agent graph state separately from customer publications. Track stage, timestamps, retries, token usage and cost. |

Expiry removes raw recording objects and prevents issuing new playback links. Archive or erase transcript data under the team's retention decision. Preserve a redacted publication audit record. Secrets live in the secret manager. Forward-only migration tests must prove older application replicas still read expanded rows.