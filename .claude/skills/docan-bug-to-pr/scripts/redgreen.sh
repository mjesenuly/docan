#!/usr/bin/env bash
# Proves a regression test guards the fix: suite must FAIL without the fix and PASS with it.
# Usage: redgreen.sh <path-of-fixed-file> [more files...]
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
suite() { (cd apps/api && npx vitest run 2>&1 | grep -E "Tests |×" | head -8); }
git stash push -q -- "$@" || { echo "nothing to stash for $*"; exit 2; }
echo "== fix removed (expect RED)"; out=$(suite); echo "$out"
git stash pop -q
echo "== fix restored (expect GREEN)"; out2=$(suite); echo "$out2"
echo "$out" | grep -q "failed" && echo "$out2" | grep -qv "failed" && echo "RED→GREEN verified" || { echo "NOT verified"; exit 1; }
