# Unit economics — Docan

Date: 17 Dec 2026. Currency: tenge (₸), monthly. Every input is tagged: **B** billed (we pay it now), **M** measured (our load test / prod), **A** assumption (to be replaced by real data).

## Definitions
- **Active user = active seller**: a shop with at least one visit or order in the last 7 days. Buyers are free; their cost is inside infra (shop views, orders, photos).
- **Paying seller**: on Pro (2 990 ₸) or Business (7 990 ₸), prices from the landing page.

## Inputs
| Input | Value | Tag |
|---|---|---|
| Server (PS.kz Almaty, 2 vCPU / 8 GB / 40 GB SSD, floating IP) | 29 430 ₸/mo | B |
| Domain docan.kz | 9 590 ₸/yr ≈ 800 ₸/mo | B |
| Capacity of that single node | holds 5K concurrently active buyers at p95 0.4 s, 0 % errors; degrades from 10K (`docs/load-testing/REPORT.md`) | M |
| Larger node (4 vCPU / 8 GB, disk, IP) | ≈ 40 000 ₸/mo | A (PS.kz calculator, not ordered) |
| AI product descriptions (Gemini Flash) | ≈ 5 per seller per month ≈ 3 ₸/seller | A |
| Telegram Bot API | 0 ₸ | B |
| Payments | Kaspi transfers go seller → buyer directly (0 ₸ to Docan). Card payments: processor fee is per order and passed to the seller (Stripe test mode only; in KZ a local acquirer) | A |
| Paid conversion of active sellers | 8 % | A |
| Paid plan mix | 85 % Pro, 15 % Business → ARPPU 3 740 ₸ | A |

ARPU per active seller = 8 % × 3 740 ₸ = **299 ₸/mo**.

## Cost per active seller and gross margin
| Active sellers | Infra / month | Infra per seller | AI per seller | **Cost per seller** | ARPU | **Gross margin** | Infra shape |
|---:|---:|---:|---:|---:|---:|---:|---|
| 1 000 | 30 229 ₸ | 30.2 ₸ | 3 ₸ | **33 ₸** | 299 ₸ | **89 %** | today's single node (B) |
| 10 000 | 130 799 ₸ | 13.1 ₸ | 3 ₸ | **16 ₸** | 299 ₸ | **95 %** | 3 nodes + off-node backups/object storage (A) |
| 100 000 | 680 799 ₸ | 6.8 ₸ | 3 ₸ | **10 ₸** | 299 ₸ | **97 %** | 12 nodes + managed Postgres HA + CDN for photos (A) |

Cost per seller falls with scale because the dominant cost is fixed infrastructure, and the hot path (public shop page) is cached in Redis. LLM tokens are not a material cost: Docan uses AI for short descriptions, not per-visit generation.

## CAC and payback (scenarios)
Payback = CAC ÷ (ARPPU × gross margin ≈ 90 %).

| CAC per paying seller | Payback |
|---:|---:|
| 3 000 ₸ (organic: shop footer "Сделано на Docan", referrals) | 0.9 months |
| 6 000 ₸ (Instagram DM outreach, founder time valued) | 1.8 months |
| 12 000 ₸ (paid ads) | 3.6 months |

## Growth loop
Every public shop page carries "Сделано на Docan — создайте свою витрину" (`?ref=<shop>&utm_source=shop_footer`); signups store `referred_by_handle`. Buyers of one seller see the product and some are sellers themselves.

## What would break the model
- Paid conversion below ~1 % (ARPU < 40 ₸) makes the 1K stage negative after infra.
- If Kaspi integration requires a paid merchant API per seller, payments become a cost line.
- Replace every **A** with real data: conversion from the pricing fake door (`docs/product/validation.md`), acquisition cost from outreach, actual AI usage from the provider dashboard.
