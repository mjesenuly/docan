---
name: docan-contract-change
description: Change or add any Docan HTTP endpoint, request/response field, status code or validation rule the OpenAPI-first way. Use this whenever a task touches apps/api/src/routes, docs/specs/openapi.yaml, apps/web/src/api-types.ts, or the user asks to "add an endpoint", "return a new field", "change validation", "add an error code" — even if they only mention the UI, because UI changes that need new data are contract changes.
---

# Docan contract change (OpenAPI-first)

The contract `docs/specs/openapi.yaml` is the single source of truth. CI fails if the running API, the spec and the generated web types disagree. Follow these steps in order; do not edit `apps/web/src/api-types.ts` by hand.

## 1. Spec first
1. Find or create the labeled issue (`spec` + `feature`/`bug`).
2. Edit `docs/specs/openapi.yaml` (JSON syntax, YAML-compatible). For every operation: `operationId`, all path params with `required: true`, at least one 2xx response, error responses referencing `#/components/schemas/Error` (which carries `field` for validation errors).
3. Mirror server validation in the schema (patterns, min/max, `additionalProperties: false`).

## 2. Code
1. Implement the route in `apps/api/src/routes/*.ts` with a Fastify JSON schema matching the spec. Validation failures must name the field (the global error handler does this for schema errors; throw `FieldError` for custom checks).
2. Any new external call goes through `lib/resilience.ts` (timeout, retry with jitter, circuit breaker, fallback).
3. Seller-scoped queries always include `seller_id = $sellerId` (IDOR guard).

## 3. Prove it
Run `bash .claude/skills/docan-contract-change/scripts/check.sh`. It runs the structural spec check, regenerates web types and fails on drift, and runs the API tests including the route-vs-spec drift test. Add at least one test for the new behaviour (happy path + one rejection).

## 4. Ship
Commit with `(Refs #N)`, open the PR with `Closes #N`, paste the script output into the PR body.
