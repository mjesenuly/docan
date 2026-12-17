# AI-era validation methods (requirement 1.4)

| Method | Status | Evidence |
|---|---|---|
| 1. Anti-wrapper / kill-the-prompt | ✅ written | [anti-wrapper.md](anti-wrapper.md) |
| 2. Fake-door landing page with pricing | ⚠️ live, data too small | docan.kz pricing: "Забронировать ранний доступ" for Pro/Business records a click (`plan:*`) |
| 4. Market pain mining | ✅ 111 complaints, 12 themes | [pain-mining.md](pain-mining.md) |
| 3. Concierge pilot (5 users) | ❌ not started | — |
| 5. Cold outreach (100 DMs) | optional (3 methods already met) | — |
| 6. LOIs / deposits | ❌ | — |

## Method 2 — fake-door numbers (prod, read-only aggregate report, 17 Dec 2026)
From `Report — traction` (aggregate SQL in `infra/reports/traction.sql`, no personal data):

| Metric | Value |
|---|---|
| Shops created | 4 |
| Shops with products (activation) | 2 |
| Shops with Telegram connected | 3 |
| Orders / accepted or paid | 21 / 15 |
| Distinct buyer phone numbers | 15 |
| Visits/clicks on shop pages (no UTM) | 64 |
| Pricing clicks: Start / Pro / Business | 4 / 4 / 5 |

**Caveat:** all of this traffic is from the team and their acquaintances during the first night of testing; no UTM-tagged outreach has run yet. It proves the funnel instrumentation works end to end, **not** demand. Real demand evidence requires the cold-outreach links (`?utm_source=instagram_dm`) and interviews.
