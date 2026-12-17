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
| gstack reviews | office-hours, CEO, design, eng reviews; pivot cut live audio, recording, GitHub publishing | `docs/product/*-review.md`, `pivot.md` |
| Mom Test interviews | **15** real sellers (one interviewer, paraphrased notes); 2 of 3 kill gates met/open | `cusdev-script.md`, `cusdev-log.md`, `cusdev-synthesis.md` |
| 1. Anti-wrapper | done: page, orders, push decision, shared state, history, IDOR — a chat prompt cannot do these | `anti-wrapper.md` |
| 2. Fake door | live pricing: Start / Pro / Business clicks **4 / 4 / 5** (team + acquaintances) | `validation.md` |
| 4. Pain mining | **16** competitor complaints → 6 themes → product decisions (target 100) | `pain-mining.md` |

## Traction (prod, aggregate, no PII — `Report — traction` workflow)
| Shops | With products | Telegram connected | Orders | Accepted/paid | Distinct buyers | Pricing clicks |
|---:|---:|---:|---:|---:|---:|---:|
| 4 | 2 | 3 | 21 | 15 | 15 | 13 |
Mostly the team and acquaintances on day 1: the funnel (UTM → signup → first product → first order) is instrumented end to end; demand is **not** yet proven.

## Fast iteration (< 24 h) — 11 cycles in `CHANGELOG.md`
Feedback → labeled issue → failing test → fix → dev → approval → prod, **2–14 minutes** per cycle: final decisions in Telegram, phone-safe Telegram connect, multi-shop chat, redesign + grid/list, gallery photos, shop photo, **payment only after acceptance**, per-shop order numbers, field validation, 502 during rollouts.

## Unit economics (`docs/product/unit-economics.md`)
| Active sellers | Cost / seller / month | ARPU | Gross margin |
|---:|---:|---:|---:|
| 1 000 | 33 ₸ | 299 ₸ | 89 % |
| 10 000 | 16 ₸ | 299 ₸ | 95 % |
| 100 000 | 10 ₸ | 299 ₸ | 97 % |
Server cost is billed; conversion (8 %) and AI prices are assumptions. CAC payback 0.9–3.6 months. Growth loop: "Сделано на Docan" footer with `?ref=<shop>`.
