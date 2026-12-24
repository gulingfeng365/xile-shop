#!/usr/bin/env sh
# Build the exact 63-city release bundle. Does not upload or activate routes.
set -eu
: "${ESBUILD_BIN:?Set ESBUILD_BIN to the local esbuild 0.25.5 executable}"
[ "$#" = 1 ] || { echo 'usage: sh tools/build-world63-cutover.sh /absolute/worker.mjs' >&2; exit 2; }
case $1 in /*.mjs) ;; *) echo 'Expected absolute .mjs output path' >&2; exit 2;; esac
cd "$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"
source=$(mktemp .world63-cutover-entry.XXXXXX.mjs)
raw="$source.raw"
trap 'rm -f "$source" "$raw"' EXIT HUP INT TERM
# A POSIX pipeline exits with sed's status even when Python fails. Keep
# generator failure fatal so a zero-byte Worker cannot be called a build.
python tools/build-city2d-worker.py --world63-owner-rollout >"$raw"
test -s "$raw"
sed "s|'./world63-owner-entry.mjs'|'./development/society/world63-owner-entry.mjs'|; s|export default world63OwnerEntry(files);|import {world63CutoverRouter} from './development/society/world63-cutover-router.mjs'; export default world63CutoverRouter(world63OwnerEntry(files));|" "$raw" >"$source"
grep -q -F 'export default world63CutoverRouter(world63OwnerEntry(files));' "$source"
# The ordinary release remains byte-for-byte on its original build path.
# The private pilot is an explicit build only; it still needs a separately
# approved Durable Object class, namespace, scene service and schema.
if [ "${WORLD63_BUILD_MOTION_OWNER:-0}" = 1 ]; then
  python - "$source" <<'PYOWNER'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
s = p.read_text()
before = "export default world63CutoverRouter(world63OwnerEntry(files));"
after = ("import {withRegionalMotion} from './development/society/world63-regional-motion-entry.mjs'; "
         "export {World63RegionalMotionOwner} from './development/society/world63-regional-motion-entry.mjs'; "
         "export default withRegionalMotion(world63CutoverRouter(world63OwnerEntry(files)));")
if s.count(before) != 1:
    raise SystemExit("Unexpected cutover entry")
p.write_text(s.replace(before, after))
PYOWNER
  "$ESBUILD_BIN" "$source" --bundle --platform=browser --format=esm --target=es2022 --minify --external:cloudflare:workers '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
else
  "$ESBUILD_BIN" "$source" --bundle --platform=browser --format=esm --target=es2022 --minify '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
fi
test -s "$1"
node --check "$1"
