# Pivot: voice-triage → Docan (link-in-bio storefront for Kazakhstan)

Date: 16 December 2026. Decision owners: whole team. Track changes from **Track B #15 (Discord/Slack)** to **Track B #19 (Linktree / Stan Store)**.

## What we tried first
Recorded voice triage that turns spoken commitments into approved GitHub Issues (see PRD history, issues #1–#14).

## Why we killed it (kill criteria from [pre-pivot/office-hours.md](pre-pivot/office-hours.md))
| Kill criterion (set before building) | Evidence on 16 Dec | Result |
|---|---|---|
| Buyer demand must be shown by direct interviews | 0 interviews logged in `cusdev-log.md` | Not met |
| Our draft must beat existing tools | Groupthink already offers free meeting → GitHub handoff; Fireflies/Fathom/Fellow ship action items | Weak wedge |
| First milestone must be shippable inside the course window | Two-party consented audio capture + private playback + WebSocket channels is weeks of work | Not feasible |

Three of three gates failed, so per our own rule we pivot instead of continuing.

## Why Docan
* **Reachable ICP:** thousands of Kazakhstan Instagram sellers and experts sell through DMs and Kaspi transfers. We can contact them today.
* **Clear, testable pain hypothesis:** repeated "сколько стоит?" DMs, lost orders in chat, manual payment checks.
* **One core workflow:** buyer opens `docan.kz/<shop>` → orders → seller gets a Telegram card with Accept/Decline.
* **Built-in growth loop:** every public page carries "Сделано на Docan" → signup with referral attribution.
* **Load profile fits the course:** public pages are read-heavy and cacheable, so 1K→100K tiers are meaningful.

## What we keep
Agent-graph journal (`agents/graph/`), CI structure, AGENTS.md rules, the labeled-issue workflow.

## What we drop
Voice rooms, recording, transcription, GitHub publication, the two voice-specific skills (replaced by Docan skills).

## New kill / pivot criteria for Docan
* Fewer than 5 of the first 15 interviewed sellers report losing orders or time to DM price questions in the last 2 weeks → revisit wedge.
* Fewer than 3 sellers agree to set up a real page (commitment) → revisit positioning.
* Median time to publish first page > 10 minutes in pilot → simplify onboarding before adding features.
