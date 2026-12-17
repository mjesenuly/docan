# Engineering review — Docan · 16–17 December 2026

Framework: [gstack plan-eng-review](https://github.com/garrytan/gstack/blob/main/plan-eng-review/SKILL.md). Data flow and failure modes reviewed before and during the build.

**Data flow.** Buyer → `POST /public/shops/{handle}/orders` (idempotency key, rate limit) → Postgres transaction (per-shop order number under a seller row lock) → BullMQ job → Telegram card → seller button (webhook, secret token, dedup by `update_id`, chat must own the shop) → status → buyer page polls `GET /public/orders/{token}` → optional Stripe Checkout (only `accepted`) → signed webhook (dedup by event id) → `paid` or `refund_required`.

| Failure mode | Decision |
|---|---|
| Double tap / network retry on order | Idempotency key per order form; same key returns the same order |
| Telegram/Stripe/Gemini slow or down | `resilience.ts`: timeout, retries with jitter, circuit breaker, fallback; orders never depend on Telegram being up (queue retries) |
| Webhook replay or forgery | Signature/secret check + event dedup table |
| Seller A acts on seller B's order | Every seller query scoped by `seller_id`; Telegram buttons checked against the chat linked to that shop |
| Payment for a declined/cancelled order | Only `accepted` → `paid`; anything else → `refund_required` + seller alert ([#50](https://github.com/mjesenuly/docan/issues/50)); open checkouts expired on close ([#105](https://github.com/mjesenuly/docan/issues/105)) |
| Reused Stripe idempotency key | Key = token + expiry minute ([#92](https://github.com/mjesenuly/docan/issues/92)) |
| Hot shop page under load | Redis cache for public shop; click writes buffered and batched ([ADR 0005](../adr/0005-async-click-writes.md)) |
| Password hashing blocks event loop | Native scrypt in the libuv pool ([ADR 0006](../adr/0006-password-hashing-scrypt.md)) |
| Data loss | Daily `pg_dump` + restore drill — the drill found backups were failing and fixed them ([backup-restore-drill.md](../infra/backup-restore-drill.md)) |

**Changed by this review:** contract-first OpenAPI with drift tests ([ADR 0004](../adr/0004-openapi-first-contract.md)); payment after acceptance ([ADR 0007](../adr/0007-payment-after-acceptance.md)); one-way final order states (new → accepted|declined, accepted → paid|cancelled).
