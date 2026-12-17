# Method 1 — "Kill the prompt": why Docan is not a ChatGPT wrapper

**Test:** can a seller get Docan's value by pasting a prompt into ChatGPT/Claude in 30 seconds? We list what the seller actually needs and whether a chat assistant can deliver it.

| What the seller needs | Chat assistant in 30 s | Docan |
|---|---|---|
| A public page at a stable link for the Instagram bio, loading in ~1 s on mobile data | ❌ produces text or code, not a hosted page | ✅ `docan.kz/<shop>`, cached, TLS, own domain |
| Buyers place orders **without** a DM: product, quantity, phone | ❌ no persistent form, no storage | ✅ idempotent orders in Postgres, per-shop numbering |
| The seller is **notified instantly** and decides with one tap | ❌ cannot push to the seller's phone | ✅ Telegram bot with Accept/Decline, retries, one chat for several shops |
| The buyer sees the decision and can pay only after acceptance | ❌ no shared state between two people | ✅ order status page, Stripe after acceptance, signed webhooks |
| History: orders, clicks, where visitors came from (UTM) | ❌ forgets between sessions | ✅ dashboard, click attribution |
| Trust: phone numbers protected, one seller cannot see another's orders | ❌ n/a | ✅ IDOR-scoped queries, PII redacted from logs |

**Where AI is used:** product descriptions (Gemini) and the on-call diagnosis — helpful, but not the core. If AI disappeared tomorrow, the core value (page → order → Telegram decision → status) would still work; if the hosted workflow disappeared, AI alone would deliver nothing. That is the definition of *not* a wrapper.

**What it does not prove:** that sellers will pay. That is tested by interviews, the pricing fake door and pilots (see `validation.md`).
