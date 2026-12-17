# PRD — Docan v1

Owner: Full-Stack & API. Status: v1 scope. Track B #19 (Linktree / Stan Store). See `docs/product/pivot.md`.

## User
**Seller:** a Kazakhstan Instagram seller or expert (cosmetics, clothes, cakes, courses) who takes orders in DMs and payment by Kaspi transfer.
**Buyer:** a follower who taps the link in the seller's bio.

## Problem (hypothesis until interviews confirm)
Sellers answer the same price/availability questions in DMs, lose orders in chat history, and manually match payments to orders.

## Core workflow ("10-star" path)
1. Seller signs up, picks a handle, adds links and up to 20 products (photo, title, price in ₸).
2. Optional: AI writes a product description from the photo.
3. Seller connects Telegram by tapping a deep link to the Docan bot.
4. Buyer opens `docan.kz/<handle>` (fast, cached public page), taps **Заказать**, leaves name, phone, quantity.
5. After the seller accepts, the buyer can pay online via Stripe Checkout (test mode in v1). Kaspi: seller's own Kaspi payment link shown as an option.
6. Seller instantly gets a Telegram message with the order and **Принять / Отклонить** buttons.
7. Buyer sees the order status on a status page.

## Acceptance criteria
* Public page p95 < 300 ms server time from cache; page works without login.
* An order creates exactly one record even if the buyer double-taps (idempotency key).
* Telegram notification is sent by a background worker; if Telegram is down, the order is still saved and the message is retried with backoff.
* Payment opens only after the seller accepts the order; a declined order can never be paid.
* Stripe webhook is accepted only with a valid signature; duplicate webhook deliveries do not double-mark payment. Money that arrives for a non-accepted order is flagged `refund_required` and the seller is warned in Telegram.
* Seller sees only their own orders (no IDOR).
* Every link and product click is counted with UTM source.
* Public page footer links to signup with `?ref=<handle>`.

## Out of scope for v1
Multi-seller teams, inventory sync, delivery integrations, Kaspi API (needs merchant agreement), custom domains.

## Metrics (funnel)
UTM visit → signup → first page published (activation / "Aha") → first order received → Day-7 return.

## External APIs
Telegram Bot API (order notifications, phone-to-dev), Stripe (checkout + signed webhooks), Gemini (product description from photo).
