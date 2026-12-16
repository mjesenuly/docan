# Recorded bug triage to approved GitHub Issue

Draft v0.1. Owner: Full-Stack & API. Related: #1, #3, #4, #5. Scope decisions and research are in PR #2. Demand for this particular workspace and willingness to pay remain unverified.

## User and outcome

A lead runs a recurring voice triage session for one repository. After the call the lead gets editable, evidence-linked draft issues for agreed work. Only authorized human approval can publish. Measure elapsed time from meeting end to the first verified issue, corrections per reviewed draft, missed commitments and false drafts. Compare against a timed manual handoff on comparable meetings.

## First technical milestone: two voices survive recording

Use two distinct authenticated accounts on separate devices or browser profiles with headphones. Both join one private audio room. Obtain recording consent from each before capture begins. The UI shows Starting until the provider confirms capture, then Recording. A late joiner may listen only under the chosen room policy and must consent before their audio enters a recording. Either participant can see recording status. Store private audio outside Git. Ending the meeting persists its state across reload. A reviewer can play back both distinct utterances. A nonmember cannot obtain recording bytes from the same application link.

Test dialogue (synthetic QA fixture): one speaker says “I’ll add a regression test for duplicate checkout requests.” The other says “Let’s defer changing the retry policy.” Log consent events, recording ID, capture status and a sanitized trace. A provider failure must display Recording failed. Do not treat it as a meeting with zero commitments. The first milestone ends at verified private playback.

## Second milestone: approve one sourced draft

1. A worker transcribes the completed recording and persists timestamped segments. A verified callback or resumed job cannot enqueue duplicate work for the same recording version.
2. Extraction proposes one editable issue for the regression test. The deferred policy change produces no draft. If nobody committed to work, a successful analysis may produce zero drafts.
3. A reviewer can play the cited audio and edit title, description and eligible assignee. Leave unconfirmed identity unassigned. Show the full repository owner/name. Changing destination or content invalidates any prior approval of that revision.
4. Only a current authorized reviewer can approve. A transaction binds the approval to a draft revision, repository ID and unique publication operation. Concurrent approval returns the existing operation.
5. A worker publishes to GitHub and posts the verified issue link to the meeting thread. A lost response becomes an uncertain publication, reconciled before another create attempt. A revoked installation leaves the draft recoverable.
6. The public issue contains the approved text only plus an optional membership-checked source link. Raw audio, transcripts, tokens and private object URLs stay out of public issues and logs.

## Evidence for review

Use separate browser sessions, a real authorized test repository and one consented owned recording for the end-to-end demonstration. Keep stable fixtures and mocked external services in CI. Check unauthorized access, repeated events, concurrent approval, a lost GitHub response, deferral and ambiguous owners. Record which checks ran and the exact revision; every criterion above is pending until measured.

## Scope and handoffs

The broader Track B release still needs channels/threads, presence, cross-replica WebSocket delivery, full-text search, RBAC and bot/webhook APIs. Audio-only native meetings are the first vertical slice. Platform supplies private storage, recorder credentials and trace correlation. AI/Agents supplies labeled extraction fixtures and the separate phone-to-dev pipeline. Product owns the genuine pilot comparison and evidence. The API lead owns OpenAPI 3.1, generated clients, migrations and acceptance tests. See #3 for the remaining implementation work.
