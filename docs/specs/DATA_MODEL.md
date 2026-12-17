# Docan data model (PostgreSQL)

| Table | Key fields and rules |
|---|---|
| seller | id, email (unique), handle (unique, lowercase, 3–30 chars), telegram_chat_id, referred_by_handle, created_at |
| link | id, seller_id → seller, title, url, position |
| product | id, seller_id → seller, title, price_kzt (integer ≥ 0), description, image_url, is_active |
| seller.order_seq | per-shop order counter, incremented under the seller row lock |
| order | id (internal), number (per-shop #1, #2…, unique with seller_id), seller_id, product_id, buyer_name, buyer_phone (normalised +77XXXXXXXXX), quantity (1–100), status (new / accepted / declined / paid), idempotency_key (unique per seller), created_at |
| payment | id, order_id → order, stripe_session_id (unique), status, amount_kzt |
| webhook_event | provider, event_id — unique pair, so duplicate deliveries are ignored |
| click | id, seller_id, target (link/product id), utm_source, utm_campaign, created_at (index on seller_id, created_at) |
| agent_run, agent_transition | engineering orchestrator journal (see agents/graph) |

Phones and names never appear in logs. Migrations are forward-only and run as a pre-deploy job.
