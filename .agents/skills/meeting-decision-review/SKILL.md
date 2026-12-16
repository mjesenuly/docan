---
name: meeting-decision-review
description: Review a proposed extractor or prompt using engineering triage examples with grounded citations and confirmed owners.
---

Trigger on a change to transcription normalization, prompt, model, owner mapping or citation logic.

1. Inspect docs/agents/decision-fixtures.json and confirm deferred or canceled work has no expected issue. Check that every expected source resolves within its own meeting.
2. Run `node .agents/skills/meeting-decision-review/check.mjs` from the repository root for fixture integrity and scorer controls. Run with a predictions JSON path to score candidate output.
3. Review false positives, omissions, wrong speaker mappings and wrong timestamps individually. Preserve redacted failure evidence keyed by fixture ID.
4. Record model/prompt revision, environment and latency for real inference runs. Fixture-only CI demonstrates scorer integrity. Publish that distinction in the PR.
5. Block prompt promotion on an invented commitment, unresolved citation or unsupported assignment in the golden set. Add a regression fixture for each corrected error.