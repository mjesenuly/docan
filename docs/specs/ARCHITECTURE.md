# Voice meeting architecture

Proposed production topology. This specification describes the intended system; deployed components require separate live evidence.

```mermaid
flowchart LR
  Browser --> Ingress --> API
  Browser --> Voice[Audio room]
  Voice --> Private[Private recording store]
  Voice -->|verified event| API
  API --> Pool --> Postgres
  API --> Redis
  Redis --> Worker
  Worker --> Private
  Worker --> STT[Speech to text]
  Worker --> Model[Draft extraction]
  Worker --> GitHub[GitHub App]
  GitHub -->|signed webhook| API
  Redis -->|channel events| API
  API --> Collector[OTel collector]
  Worker --> Collector
```

## Request and permission flow
Use short-lived signed session cookies for the UI. Enforce origin/CSRF checks for state-changing browser routes. Identify rooms from current membership. Mint short-lived media credentials with microphone publishing disabled until an active recording's consent rules are met. On withdrawal, stop media forwarding for the participant before continuing capture. The application rechecks channel access on search, reconnect and playback. Keep private audio out of GitHub and observability payloads.

The meeting row anchors a thread. Persist messages before broadcasting. A WebSocket event includes event ID, channel ID, thread ID, kind and server sequence. On reconnect authorize subscriptions again, replay persisted events after the cursor, and retrieve a fresh snapshot if the cursor expired. Presence uses heartbeat TTL and is ephemeral. Bound send queues to protect slower clients.

## Async boundaries
Use a verified provider event to finalize the object reference. An outbox row in the same transaction schedules transcription. The worker stores timestamped segments, validates extraction against them and persists draft revisions. Model output has no external write authority. Approval atomically records a reviewer, authorized destination, exact revision and unique publication operation. A GitHub timeout after sending a request leads to reconciliation by an opaque marker and verified webhook. Escalate unresolved outcomes instead of blindly replaying a create request.

## Release and telemetry
Use dev/prod namespaces with a separate DB and recording prefix per environment. Migrations expand the schema before rollout. Record trace context and durations for capture completion, transcription, extraction, approval and GitHub reconciliation. Alerts include deploy revision and read-only diagnostics. Use stable fixtures in CI and real providers only in explicitly configured integration runs.