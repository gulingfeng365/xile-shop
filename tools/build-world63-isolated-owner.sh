#!/usr/bin/env sh
# Build only the signed, binding-only, single-role isolated owner.
# This script cannot deploy or modify a database.
set -eu
: "${ESBUILD_BIN:?Set ESBUILD_BIN to the repository's pinned esbuild executable}"
[ "$#" = 2 ] || { echo 'usage: build-world63-isolated-owner.sh scoped|latency-fenced|independent-clock /absolute/owner.mjs' >&2; exit 2; }
mode=$1
case $2 in /*.mjs) ;; *) echo 'Expected absolute .mjs output path' >&2; exit 2;; esac
[ ! -e "$2" ] || { echo 'Refusing to overwrite an existing build artifact' >&2; exit 2; }
case "$mode" in
 scoped) entry=world63-scoped-isolated-entry.mjs;;
 latency-fenced) entry=world63-latency-fenced-isolated-entry.mjs;;
 independent-clock) entry=world63-independent-clock-isolated-entry.mjs;;
 *) echo 'Unrecognized mode; an unscoped owner may never be built for deployment' >&2; exit 2;;
esac
cd "$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"
tmp=$(mktemp "${2}.build.XXXXXX")
trap 'rm -f "$tmp"' EXIT HUP INT TERM
"$ESBUILD_BIN" "development/society/$entry" --bundle --platform=browser --format=esm --target=es2022 --minify --external:cloudflare:workers '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$tmp"
# Require the actual signed inner binding response and dedicated owner export.
# A successful syntax check alone cannot detect a wrong entrypoint.
test -s "$tmp"
grep -q 'isolated-binding-receipt-v1' "$tmp"
grep -q 'X-Xile-Isolated-Receipt' "$tmp"
grep -q 'World63ExclusiveIsolatedMotionOwner' "$tmp"
grep -q 'single-pilot-isolated-v1' "$tmp"
grep -q 'no-new-safe-placement' "$tmp"
if [ "$mode" = latency-fenced ] || [ "$mode" = independent-clock ]; then
 grep -q 'isolated-step-deadline-or-race' "$tmp"
fi
if [ "$mode" = independent-clock ]; then
 grep -q 'isolated-independent-d1-wall-v1' "$tmp"
fi
# Check as an ES module before publishing the completed local file.
node --input-type=module --check < "$tmp"
mv "$tmp" "$2"
sha256sum "$2"
