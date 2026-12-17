# Competitive teardown: Linktree, Taplink, Hipolink

Desk research, 17 December 2026. ICP: a Kazakhstan Instagram seller who takes orders in DMs and gets paid by Kaspi transfer. Prices change often; each figure links to where it was read.

| | **Linktree** (global leader) | **Taplink** (CIS mini-sites) | **Hipolink** (CIS creators) | **Docan** |
|---|---|---|---|---|
| Price | Free; Starter $8, Pro $15, Premium $35 per month, or $6 / $12 / $30 billed annually ([CreatorStackClub, checked against the official page 6 Oct 2026](https://www.creatorstackclub.com/software/linktree/pricing)) | Basic free; Pro 225 ₽, Business 725 ₽ per month; 60 % off when paid yearly ([toolfox](https://toolfox.ru/services/s/taplink)) | Free to use ([toolfox](https://toolfox.ru/services/s/hipolink)) | Start free; Pro 2 990 ₸, Business 7 990 ₸ per month (fake door, not charged yet) |
| Take on sales | Reported 12 % (Free) / 9 % (Starter) on digital products; Pro lists 0 %; $0.25 per payout ([official pricing FAQ](https://linktr.ee/s/pricing), [replug](https://replug.io/blog/linktree-pricing)) | 0 % platform fee; payment provider fee extra ([brandid](https://brandid.app/ru/reviews/taplink/)) | 10 % of the author's money at withdrawal ([toolfox](https://toolfox.ru/services/s/hipolink)) | 0 %: Kaspi money goes straight to the seller; Docan never holds it |
| Orders for physical goods | Shop tab with links out; checkout aimed at digital products; selling unavailable in some countries ([pain-mining](pain-mining.md) #9) | Shop, forms and payments only on Business | Digital goods, donations, paid content | Core flow: product → order → Telegram card → accept → pay |
| Onboarding to first order | Sign-up, then add links; commerce needs Stripe/PayPal, which does not serve Kazakhstan sellers | Sign-up → page builder → upgrade to Business for a shop → connect payment provider | Sign-up → profile → anti-fraud checks before payouts ([pain-mining](pain-mining.md)) | Sign-up with shop address → add product with a phone photo → connect Telegram in one tap. Target ≤ 10 min (kill criterion below) |
| Retention hooks | Analytics, scheduling, integrations; behind paid tiers | CRM, notifications, custom domain (Business) | Balance held on platform, payouts | Every order arrives in the seller's Telegram; order status page for buyers; "Сделано на Docan" footer brings new shops (`?ref=` growth loop) |
| Unit economics (seller view) | Fixed $6–35/month + % on digital sales + payout fee | 290–725 ₽/month effective for a shop | Cost grows with sales (10 %) | Free to start; Pro ARPU target 299 ₸ blended ([unit-economics](unit-economics.md)) |
| What sellers complain about | Surprise renewals, bans, support ([pain-mining](pain-mining.md)) | Paywalled basics, renewal surprises | Frozen payouts, hidden commission | — |

## Where Docan wins and where it loses
- **Wins:** orders for physical goods with an accept step, Kaspi-first money flow (no holding, no %), Telegram as the seller's inbox, Russian/Kazakh-market defaults (₸, +7 phone format).
- **Loses today:** no custom design builder (Taplink), no digital downloads (Hipolink/Linktree), single-node hosting, no card payments in live mode (Stripe does not onboard Kazakhstan merchants; a local acquirer needs a registered business).

## Kill / pivot criteria (set before interviews; from [pivot.md](pivot.md))
| Criterion | Threshold | Evidence so far |
|---|---|---|
| Pain is real | ≥ 5 of the first 15 interviewed sellers lost an order or significant time to DM price questions in the last 2 weeks | interviews in progress → [cusdev-synthesis.md](cusdev-synthesis.md) |
| Commitment | ≥ 3 sellers set up a real page | traction report (`infra/reports/traction.sql`) |
| Onboarding | median time to first published page ≤ 10 min | measured in concierge sessions |
If two of three fail, we change the wedge (for example, a Telegram-only order bot without a storefront) rather than add features.
