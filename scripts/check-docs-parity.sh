#!/usr/bin/env bash
# Fails if docs/lang/en and docs/lang/es do not contain the same file names.
set -euo pipefail
cd "$(dirname "$0")/.."

en=$(cd docs/lang/en && find . -type f -name '*.md' | sort)
es=$(cd docs/lang/es && find . -type f -name '*.md' | sort)

if [ "$en" != "$es" ]; then
  echo "::error::docs/lang/en and docs/lang/es differ:"
  diff <(echo "$en") <(echo "$es") || true
  exit 1
fi
echo "Docs parity OK ($(echo "$en" | wc -l | tr -d ' ') files per language)."
