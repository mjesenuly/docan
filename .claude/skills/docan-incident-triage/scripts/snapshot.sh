#!/usr/bin/env bash
# Dispatches the read-only "Ops status" workflow and prints its cluster snapshot.
set -euo pipefail
repo=${REPO:-mjesenuly/docan}
gh api -X POST "repos/$repo/actions/workflows/ops-status.yml/dispatches" -f ref=main
sleep 60
run=$(gh api "repos/$repo/actions/workflows/ops-status.yml/runs?per_page=1" --jq '.workflow_runs[0].id')
job=$(gh api "repos/$repo/actions/runs/$run/jobs" --jq '.jobs[0].id')
gh api "repos/$repo/actions/jobs/$job/logs" | sed 's/^.\{29\}//' | sed -n '/== nodes/,/== disk/{p}' | grep -v '^\[36'
