#!/usr/bin/env bash
# Fails when a commit's Co-Authored-By line names Claude or an Anthropic address.
# Usage: check-co-author.sh RANGE   e.g. origin/main..HEAD
set -euo pipefail

range=${1:?Give a commit range.}
found=$(git log -E -i --grep='^co-authored-by:.*(claude|anthropic)' --format='%h %s' "$range")

if [ -n "$found" ]; then
  echo "Commits with Claude or an Anthropic address in Co-Authored-By:"
  echo "$found"
  echo "Remove the line and make the commits again."
  exit 1
fi
echo "Co-Authored-By check passed"
