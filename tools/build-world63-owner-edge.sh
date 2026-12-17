#!/usr/bin/env sh
# Generate the owner-gated 63-city Worker, never deploy it.
set -eu
[ "$#" -eq 1 ] || { echo 'Usage: ESBUILD_BIN=/trusted/esbuild tools/build-world63-owner-edge.sh ABSOLUTE_OUTPUT.mjs' >&2; exit 2; }
case "$1" in /*.mjs) ;; *) echo 'Expected an absolute .mjs output path' >&2; exit 2;; esac
: "${ESBUILD_BIN:?provide a pinned esbuild binary explicitly}"
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
entry=$(mktemp .world63-owner-entry.XXXXXX.mjs)
trap 'rm -f -- "$entry"' EXIT HUP INT TERM
python3 tools/build-city2d-worker.py --world63-owner-rollout |
  sed "s|'./world63-owner-entry.mjs'|'./development/society/world63-owner-entry.mjs'|" >"$entry"
"$ESBUILD_BIN" "$entry" --bundle --platform=browser --format=esm --target=es2022 --minify   '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
node --check "$1"
