# ADR 0007 — Buyers pay only after the seller accepts; decisions are final

**Status:** accepted (17 Dec 2026) · **Issues:** #31, #50

**Context.** Team testing produced a paid order that the seller had declined.

**Decision.** Accept/decline is final (only `new` → `accepted|declined`). Checkout exists only for `accepted` orders; the Stripe webhook moves only `accepted → paid`; money for any other state is flagged `refund_required` and the seller is warned. Card payments use Stripe in test mode; Kaspi transfers go directly to the seller.

**Consequences.** No race between decline and payment; one extra step for buyers (wait for acceptance), which matches how Instagram sellers already work.
