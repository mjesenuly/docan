# ADR 0004 — OpenAPI 3.1 as the single source of truth

**Status:** accepted (16 Dec 2026) · **Issue:** #22

**Decision.** `docs/specs/openapi.yaml` is edited first. Web types are generated (`npm run gen:types`); CI fails when the generated file differs, and an API test fails when registered routes and spec operations differ. Validation errors name the field (`{error:"invalid_field", field}`).

**Consequences.** Frontend and backend cannot drift silently; agent-written changes follow the custom skill `docan-contract-change`.
