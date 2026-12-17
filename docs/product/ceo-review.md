# CEO review — Docan · 17 December 2026

Mode: **reduce scope** (framework: [gstack plan-ceo-review](https://github.com/garrytan/gstack/blob/main/plan-ceo-review/SKILL.md)). Challenge: *why would a seller switch from free DMs + Kaspi, and why would they pay?*

**10-star version:** every Instagram order in Kazakhstan has a status the buyer can see and the seller can act on in one tap; payment, delivery and repeat orders hang off that status.
**What we ship in the course window:** the status itself — product page, order, Telegram decision, buyer status page, Kaspi "paid" mark, optional card payment after acceptance.

| Pushback | Change made |
|---|---|
| "Free DMs already work." | Value claim narrowed to *not losing orders and not answering price questions*; measured by interviews, not assumed |
| "Why pay?" | Free Start tier for activation; Pro features (AI descriptions, card payments, analytics) behind a fake door to measure intent before charging ([validation.md](validation.md)) |
| "Card payments in KZ?" | Stripe test mode only; live payments wait for a local acquirer on a registered business. Kaspi-direct is the default and is never held by Docan |
| "Growth?" | One built-in loop: "Сделано на Docan" footer on every shop with `?ref=` attribution |
| "Reliability at scale?" | Load-tested 1K→100K; fixed two bottlenecks; the third (single node) is documented with the next step ([REPORT.md](../load-testing/REPORT.md)) |
