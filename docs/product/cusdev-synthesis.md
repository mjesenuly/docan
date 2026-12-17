# Customer development synthesis

Source: 15 anonymized interviews in [cusdev-log.md](cusdev-log.md) (one interviewer, paraphrased notes; see limits there). Counts are of participants (P01–P15).

## Kill criteria (set before interviews in [pivot.md](pivot.md))
| Criterion | Threshold | Result | Verdict |
|---|---|---|---|
| Lost an order, mixed one up or missed a payment in the last ~2 weeks | ≥ 5 of 15 | **5** with a dated recent incident (P02, P06, P07, P09, P14); 4 more said "recently" without a date (P03, P08, P11, P12) | **Met** (barely, on dated incidents) |
| Set up a real page | ≥ 3 | **1** new shop confirmed in production | **Not met yet** |
| Median time to first published page | ≤ 10 min | not measured | **Open** |
Decision: continue, but the commitment gate is the open risk. The next step is concierge onboarding of the interviewed sellers, timing each setup.

## Top 3 validated pains
| # | Pain | Participants | Typical (paraphrased) |
|---|---|---|---|
| 1 | **Order and payment status lives in chat and memory** → forgotten, duplicated or mixed-up orders; payments missed or assumed | 10: P01, P02, P04, P05, P06, P09, P10, P11, P12, P14 | "Shipped thinking it was paid — it wasn't" (P11); "missed the receipt among other messages" (P09) |
| 2 | **Answering the same questions by hand**: price, sizes, what's in stock, product photos, delivery details | 7: P01, P02, P05, P07, P12, P15, P03 | "They keep asking prices although they're in highlights" (P01) |
| 3 | **Stock is tracked by hand** → double-selling and wrong items | 5: P02, P08, P11, P14, P15 | "Sold one dress to two buyers" (P02) |

Money flow: **Kaspi is the default** — 9 named Kaspi transfer/QR explicitly, 1 more a QR (P14); nobody mentioned card payment.
Spend: **4 of 15 pay** for tools today — Taplink ~2 000–2 500 ₸ (P02, P07), site upkeep ~10 000 ₸ (P11), CRM ~15 000 ₸ (P06, a team).

## Invalidated or weakened assumptions
1. **"Buyers will happily order on a separate page."** Weakened. 6 of 15 tried a separate channel and buyers went back to DMs: website (P02, P11), Telegram catalog/shop/bot (P05, P07, P14), Google Forms (P12). Docan must work *inside* the DM habit, not replace it.
2. **"Every seller has a fixed catalog."** Not for custom makers: cakes, custom boxes, handmade jewellery (P04, P10, P13) negotiate each order. They are outside the initial ICP.
3. **"Pro at 2 990 ₸/month is a small step."** Sellers who pay today pay ~2 000–2 500 ₸ for Taplink; Pro is above that anchor.
4. **"Card payments matter."** Nobody mentioned cards; all money moves by Kaspi.
5. Low-volume sellers (≤ 8 orders/week: P13, P15) report no real problem — the pain grows with volume.

## Spec changes triggered by interviews
| Change | Why (participants) | Issue |
|---|---|---|
| **Stock per product** ("в наличии" toggle / quantity; sold out hides the order button) | double-selling and manual stock (P02, P08, P11, P14, P15) | [#110](https://github.com/mjesenuly/docan/issues/110) — **shipped 17 Dec, same day as the synthesis** |
| **Product link to paste into a DM reply** (one product page that opens the order form) | buyers stay in DMs; sellers answer the same questions (P01, P02, P05, P07, P12) | [#111](https://github.com/mjesenuly/docan/issues/111) — **shipped 17 Dec** |
| **Narrow ICP** to ready-stock sellers with ≥ 10 orders/week; exclude custom makers from the first cohort | P04, P10, P13 | this file |
| **Re-test Pro price** at 1 990 ₸ against the Taplink anchor | P02, P07 | [#112](https://github.com/mjesenuly/docan/issues/112) |
| Keep **card payment optional** and Kaspi-first; mark-as-paid for Kaspi shipped ([#96](https://github.com/mjesenuly/docan/issues/96)) | P01–P15 (Kaspi everywhere) | done |
