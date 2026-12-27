#!/usr/bin/env sh
# Generate the owner-gated 63-city Worker, never deploy it.
set -eu
[ "$#" -eq 1 ] || { echo 'Usage: ESBUILD_BIN=/trusted/esbuild tools/build-world63-owner-edge.sh ABSOLUTE_OUTPUT.mjs' >&2; exit 2; }
case "$1" in /*.mjs) ;; *) echo 'Expected an absolute .mjs output path' >&2; exit 2;; esac
: "${ESBUILD_BIN:?provide a pinned esbuild binary explicitly}"
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
entry=$(mktemp .world63-owner-entry.XXXXXX.mjs)
raw="$entry.raw"
trap 'rm -f -- "$entry" "$raw"' EXIT HUP INT TERM
# POSIX sh only reports the last exit status of a pipeline.
python3 tools/build-city2d-worker.py --world63-owner-rollout >"$raw"
test -s "$raw"
grep -q -F 'export default world63OwnerEntry(files);' "$raw"
sed "s|'./world63-owner-entry.mjs'|'./development/society/world63-owner-entry.mjs'|" "$raw" >"$entry"
grep -q -F 'export default world63OwnerEntry(files);' "$entry"
node tools/bundle-world63-worker.mjs "$entry" "$1"
test -s "$1"
node --check "$1"
