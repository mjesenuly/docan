# Design review · 16 December 2026

Task walkthrough: two engineers join a room, record a decision, then a lead approves the resulting issue. Reviewed against [R1–R6](review-evidence.md) and the [design review framework](https://github.com/garrytan/gstack/blob/main/plan-design-review/SKILL.md).

| Moment | Decision and acceptance check |
|---|---|
| Enter the room | Show who is present and whether recording is active. Keep a persistent textual indicator. Late joiners see recording status and the consent choice before audio capture. |
| Start recording | Show starting, active, interrupted and stopped separately. Mark active after provider confirmation. If capture fails, explain that audio is unavailable; a failed recording cannot produce a successful empty summary. |
| End meeting | Display processing progress in the thread. Let the lead leave the page and return to the same persisted state. |
| Review a candidate | Put editable title, description, owner, destination and timestamp together. Playback starts at the cited moment; supply time-coded transcript text as an accessible alternative. Keyboard users can reach playback, editing, dismissal and approval in order. |
| Approve | Button names the destination repository. Missing owner is allowed. Revoked access preserves the draft and explains the required reconnection. Keep private audio and transcript out of the public issue body by default. |
| Finish | Published cards link to the issue. Distinguish no commitments, processing failure, and publication pending. Returning to the room preserves each outcome. |

Change driven by review: replace a generic success screen with explicit capture, empty, review and publication states. Replace floating recorder controls with a stable room-header indicator. Test the whole flow with two sessions and a keyboard-only reviewer. This was a specification walkthrough; no usability sessions or rendered UI were tested.
