# Office-hours review — Docan · 16–17 December 2026

Method: structured pre-code questioning in the spirit of the [gstack office-hours skill](https://github.com/garrytan/gstack/blob/main/office-hours/SKILL.md), run by the team with Claude after the pivot. The pre-pivot review is in [pre-pivot/](pre-pivot/office-hours.md).

**Who exactly, and when does it hurt?** A one-person Instagram shop in Kazakhstan (cakes, clothes, cosmetics, handmade) with roughly 5–50 orders a week. It hurts when several buyers write at once: the seller answers "сколько стоит?" again and again, loses track of who ordered what, and checks Kaspi screenshots by hand.

**What do they do today?** DMs + Kaspi transfer + memory or a notebook; some use Taplink/Linktree as a link list but still take orders in DMs. Mining 111 competitor complaints showed the strongest emotion is about money: surprise charges and platforms holding payouts ([pain-mining.md](pain-mining.md)).

**Narrowest wedge?** Not a site builder. One flow: buyer taps a product → leaves name and phone → seller gets a Telegram card with Accept/Decline. Everything else is optional.

**What would prove us wrong?** The kill criteria in [competitors.md](competitors.md): sellers do not report lost orders, nobody sets up a page, or onboarding takes longer than 10 minutes.

**What we cut because of this review**
| Idea on the table | Decision | Why |
|---|---|---|
| Visual page builder, themes | Cut | Taplink's strength; not the pain |
| Card payment before the seller confirms | Cut → pay only after accept ([ADR 0007](../adr/0007-payment-after-acceptance.md)) | Stock is uncertain for small sellers; refunds are the #1 complaint theme |
| Platform-held balance and payouts | Cut | Hipolink's frozen-payout complaints; Kaspi goes seller-direct |
| Seller mobile app | Cut → Telegram bot | Sellers already live in Telegram |
| AI | Kept small: product description button, voice notes | Must not be the product (see [anti-wrapper.md](anti-wrapper.md)) |
