#!/usr/bin/env bash
# Fails a pull request that changes code under apps/ or packages/ without
# updating status.md in both languages.
set -euo pipefail
base="${1:?usage: check-docs-updated.sh <base-ref>}"

changed=$(git diff --name-only "$base"...HEAD)
if ! echo "$changed" | grep -qE '^(apps|packages)/'; then
  echo "No code changes; status check skipped."
  exit 0
fi

missing=0
for f in docs/lang/en/status.md docs/lang/es/status.md; do
  if ! echo "$changed" | grep -qx "$f"; then
    echo "::error file=$f::Code changed but $f was not updated."
    missing=1
  fi
done
[ "$missing" -eq 0 ] && echo "status.md updated in both languages."
exit "$missing"
