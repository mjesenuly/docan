#!/usr/bin/env bash
# Contract gate used by the docan-contract-change skill (same checks as CI).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
node tools/check-contract.mjs
npm run -s gen:types
git diff --exit-code -- apps/web/src/api-types.ts || { echo "api-types.ts changed: commit the regenerated file"; exit 1; }
npm run -s typecheck
npm test --silent -- --reporter=dot
echo "contract OK"
