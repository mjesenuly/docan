# ADR 0005 — Click tracking is buffered, not written on the request path

**Status:** accepted (17 Dec 2026) · **Issue:** #79

**Context.** Load test 25K: every shop view inserted a click synchronously; DB-backed routes waited ~6 s for a pool connection while Postgres used 0.1 core.

**Decision.** `POST …/clicks` pushes to a Redis list; the worker batch-inserts up to 2 000 rows per statement every 2 s. If Redis is down, the API falls back to a direct insert.

**Consequences.** 10K tier p95 3 386 ms → 277 ms. Click counts in the dashboard lag by ≤ 2 s; a worker crash can lose at most one in-flight batch (accepted for analytics data).
