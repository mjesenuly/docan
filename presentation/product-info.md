# Docan · Product — reference for graders (not presented)

**Docan** — a link-in-bio storefront for Kazakhstan Instagram sellers: buyer opens `docan.kz/<shop>`, taps «Заказать», the seller gets a Telegram card with **Принять / Отклонить**, the buyer sees the status and pays after acceptance.
Track B #19 (Linktree / Stan Store) → **Kazakhstan edition** (Kaspi links, Telegram, Russian UI, tenge).

## Idea → pivot
| | First idea (killed) | Docan |
|---|---|---|
| Problem | voice meetings → GitHub issues | price questions in DMs, lost orders, manual Kaspi checks |
| Kill criteria | 3 / 3 failed: 0 interviews, free competitor, weeks of audio work | new criteria in `docs/product/pivot.md` |
| Evidence | — | `docs/product/pivot.md`, issue #18 |

## Validation (requirement 1.2–1.4) — honest status, 17 Dec
| Method | Result | Evidence |
|---|---|---|
| gstack reviews | Docan office-hours, CEO, design, eng reviews, each with what was cut/changed (pre-pivot ones archived) | `docs/product/*-review.md`, `pre-pivot/`, `pivot.md` |
| Competitive teardown | Linktree, Taplink, Hipolink: pricing, take on sales, onboarding, retention hooks, unit economics; kill criteria | `competitors.md` |
| Mom Test interviews | **15** real Instagram sellers (one interviewer, paraphrased notes). Pains: status in chat/memory 10/15, manual stock 5/15; Kaspi everywhere. Invalidated: 6/15 saw buyers return to DMs from sites/bots. Kill gates: pain ✅, commitment ❌ (1 of 3), onboarding time open | `cusdev-script.md`, `cusdev-log.md`, `cusdev-synthesis.md` |
| 1. Anti-wrapper | done: page, orders, push decision, shared state, history, IDOR — a chat prompt cannot do these | `anti-wrapper.md` |
| 2. Fake door | live pricing: Start / Pro / Business clicks **4 / 4 / 5** (team + acquaintances) | `validation.md` |
| 4. Pain mining | **111** competitor complaints → 12 themes → product decisions | `pain-mining.md` |

## Traction (prod, aggregate, no PII — `Report — traction` workflow, run 50101140548, 17 Dec 21:50)
| Shops | With products | Telegram connected | Orders | Accepted/paid | Distinct buyers | Pricing clicks | Active 7d | Aha (accepted order) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 3 | 3 | 29 | 21 | 18 | 15 | 5 | 2 |
4 of 5 shops are the team's; 1 was created after the interviews. The funnel (UTM → signup → first product → first accepted order → Day-7 retention) is instrumented end to end (`infra/reports/traction.sql`); Day-7 retention cannot be measured yet (no shop is 7 days old). Demand is **not** yet proven; the 20-external-users target is not met.

## Fast iteration (< 24 h) — 21 cycles in `CHANGELOG.md`
Feedback → labeled issue → failing test → fix → dev → approval → prod; most cycles **1–14 minutes**, all under 24 h. Sources: team and first users on the live site, **seller interviews** (stock #110 in 8 min, DM product link #111), load test (502 on rollout), E2E (stale stock), backup drill (backups were failing), Game Day (AI diagnosis blamed a deploy).

## Unit economics (`docs/product/unit-economics.md`)
| Active sellers | Cost / seller / month | ARPU | Gross margin |
|---:|---:|---:|---:|
| 1 000 | 33 ₸ | 299 ₸ | 89 % |
| 10 000 | 16 ₸ | 299 ₸ | 95 % |
| 100 000 | 10 ₸ | 299 ₸ | 97 % |
Server cost is billed; conversion (8 %) and AI prices are assumptions. CAC payback 0.9–3.6 months. Growth loop: "Сделано на Docan" footer with `?ref=<shop>`.
