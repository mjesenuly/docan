# ADR 0003 — PostgreSQL via CloudNativePG + PgBouncer; Redis for cache and queues

**Status:** accepted (16 Dec 2026) · **Issues:** #22, #79

**Decision.** Postgres managed by the CloudNativePG operator, accessed through a CNPG `Pooler` (PgBouncer, transaction mode); migrations connect directly to the primary (they hold a session advisory lock). Redis holds the public shop cache (60 s TTL, invalidated on edit), rate-limit counters, the BullMQ notification queue and the click buffer. Nightly `pg_dump` CronJob; restore drill in `docs/infra/backup-restore-drill.md`.

**Consequences.** Hot reads (shop page) never touch Postgres; slow work (Telegram, AI) never blocks HTTP. Pool sizes are a tuning knob: raising them from 5 to 15/20 removed the 10K bottleneck (#79).
