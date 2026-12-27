#!/usr/bin/env sh
# Pure map/depot helper. Never creates bindings, deploys or touches production.
set -eu
: "${ESBUILD_BIN:?Set ESBUILD_BIN to pinned esbuild 0.25.12}"
[ "$#" -eq 1 ] || { echo "Usage: ESBUILD_BIN=/trusted/esbuild $0 ABSOLUTE_OUTPUT.mjs" >&2; exit 2; }
case "$1" in /*.mjs) ;; *) echo "Expected absolute .mjs output" >&2; exit 2;; esac
[ "$("$ESBUILD_BIN" --version)" = 0.25.12 ] || { echo "Pinned esbuild 0.25.12 required" >&2; exit 2; }
cd "$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"
"$ESBUILD_BIN" site/city2d-depot-bays.js --bundle --platform=browser --format=esm --target=es2022 --minify '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
node --check "$1"
sha256sum "$1"
