#!/bin/sh
# Never point OUT at a production store. Only local synthetic analysis files.
set -eu
cd "$(dirname "$0")"
OUT=${OUT:-"$(mktemp -d ./isolated-rerun.XXXXXX)"}
if [ -e "$OUT/manifest.json" ]; then echo "Choose a fresh OUT; refusing to overwrite evidence" >&2; exit 2; fi
mkdir -p "$OUT"
export OUT
export NODE_PATH="$PWD/../../v40/budget/harness/node_modules:${NODE_PATH:-}"
echo "Offline output: $OUT"
(ulimit -t 350; timeout 460s node --max-old-space-size=64 census.mjs >"$OUT/run.log" 2>"$OUT/time.log")
gcc -O3 -Wall -Wextra -ffp-contract=off audit.c -o "$OUT/audit.bin" -lcrypto -lm
(ulimit -t 45; timeout 90s "$OUT/audit.bin" >"$OUT/audit.txt" 2>"$OUT/audit.json")
(ulimit -t 330; timeout 450s node --max-old-space-size=48 --max-semi-space-size=2 partition.mjs >"$OUT/partition.log" 2>"$OUT/partition-time.log")
gcc -DROOTS -O3 -Wall -Wextra -ffp-contract=off audit.c -o "$OUT/audit500.bin" -lcrypto -lm
(ulimit -t 45; timeout 90s "$OUT/audit500.bin" >"$OUT/audit500.txt" 2>"$OUT/audit500.json")
node verify.mjs
if node -e "require.resolve('miniflare')" >/dev/null 2>&1; then
  timeout 90s node isolated.cjs
else
  echo "Optional isolated workerd recheck skipped: Miniflare not installed." >&2
fi
