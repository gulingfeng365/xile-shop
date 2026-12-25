#!/usr/bin/env sh
# Build the independent clinic/cleaning lazy Worker module; no remote operations.
set -eu
: "${ESBUILD_BIN:?Set ESBUILD_BIN to the local esbuild executable (tested 0.25.12)}"
[ "$#" = 1 ] || { echo 'usage: sh tools/build-world63-occupation-service-runtime.sh /absolute/pop-service-pilot-runtime.mjs' >&2; exit 2; }
case $1 in /*.mjs) ;; *) echo 'Expected absolute .mjs output path' >&2; exit 2;; esac
cd "$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"
"$ESBUILD_BIN" development/society/world63-occupation-service-runtime.mjs --bundle --platform=browser --format=esm --target=es2022 --minify '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
test -s "$1"
node --check "$1"
