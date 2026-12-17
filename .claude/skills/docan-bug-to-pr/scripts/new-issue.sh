#!/usr/bin/env bash
# Usage: new-issue.sh "<title>" <label> [label...]  — body read from stdin.
set -euo pipefail
title=$1; shift
repo=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || echo mjesenuly/docan)
args=(); for l in "$@"; do args+=(-f "labels[]=$l"); done
gh api "repos/$repo/issues" -f title="$title" -F body=@- "${args[@]}" --jq '"#\(.number) \(.html_url)"'
