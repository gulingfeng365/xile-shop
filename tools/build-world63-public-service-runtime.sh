#!/usr/bin/env sh
# Exact standalone read-only public services module. No remote operations.
set -eu
: "${ESBUILD_BIN:?Set ESBUILD_BIN to pinned esbuild 0.25.12}"
[ "$#" -eq 1 ] || exit 2
case "$1" in /*.mjs) ;; *) exit 2;; esac
[ "$("$ESBUILD_BIN" --version)" = 0.25.12 ] || exit 2
cd "$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"
"$ESBUILD_BIN" development/society/world63-formal-public-service-feed.mjs --bundle --platform=browser --format=esm --target=es2022 --minify '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
node --check "$1"
sha256sum "$1"
