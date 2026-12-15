#!/usr/bin/env bash
# Assembles the playground into _site: the page itself, plus the recorded traces,
# hunt results and upstream status it reads, copied unchanged from the repo.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-_site}"
rm -rf "$OUT"
mkdir -p "$OUT"
cp site/index.html site/style.css site/app.js "$OUT/"
cp docs/upstream-status.json "$OUT/"
for f in \
  targets/saas-starter/trace.jsonl targets/saas-starter/hunt/results.json \
  targets/boxyhq/trace.jsonl targets/boxyhq/hunt/results.json \
  targets/paykit/trace.jsonl targets/paykit/hunt/results.json \
  targets/react-starter-kit/trace.jsonl \
  targets/react-starter-kit/hunt-ba1730-main/results.json \
  targets/react-starter-kit/hunt-ba1730-fix/results.json; do
  mkdir -p "$OUT/$(dirname "$f")"
  cp "$f" "$OUT/$f"
done
echo "built $OUT"
