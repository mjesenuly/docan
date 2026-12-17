# Design review — Docan · 16–17 December 2026

Walkthrough of the three real tasks on a phone (framework: [gstack plan-design-review](https://github.com/garrytan/gstack/blob/main/plan-design-review/SKILL.md)). Findings came from the review and from team testing on the live site; each change links to its issue.

| Task | Friction found | Change shipped |
|---|---|---|
| Buyer orders | Plain list felt "сухо и скучно"; hard to scan many products | Grid/list switch, search, price tags, order form at the bottom of the screen ([#38](https://github.com/mjesenuly/docan/issues/38)) |
| Buyer orders | Errors only after submit; phone formats differ | Per-field hints; any `8 701…`/`+7 701…` accepted and normalized ([#53](https://github.com/mjesenuly/docan/issues/53)) |
| Buyer pays | Pay button stayed after paying; payment page stayed open after a Kaspi mark | "Проверяем оплату…" state, 5 s refresh, open checkouts expired ([#94](https://github.com/mjesenuly/docan/issues/94), [#105](https://github.com/mjesenuly/docan/issues/105)) |
| Seller adds product | Pasting image URLs is not how phones work | Photo from gallery, compressed on the phone ([#42](https://github.com/mjesenuly/docan/issues/42)); shop photo ([#46](https://github.com/mjesenuly/docan/issues/46)) |
| Seller decides | Buttons stayed after a decision; could flip | Final decision, buttons removed ([#31](https://github.com/mjesenuly/docan/issues/31)); after accept: "Оплачено (Kaspi)" / "Отменить" ([#96](https://github.com/mjesenuly/docan/issues/96)) |
| Seller connects Telegram | Button did nothing on phones | Fixed deep link ([#33](https://github.com/mjesenuly/docan/issues/33)) |

**Cut:** themes/colour pickers, drag-and-drop layout, multi-step checkout. **Kept as a rule:** every screen has one primary action; no inline styles (CSP).
