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
if [ "${WORLD63_BUILD_LAKE_OWNER:-0}" = 1 ] && [ "${WORLD63_BUILD_MOTION_OWNER:-0}" != 1 ]; then
  echo 'Lake entry requires the same explicit regional motion pilot build' >&2
  exit 2
fi
if [ "${WORLD63_BUILD_ISOLATED_GATEWAY:-0}" = 1 ] && [ "${WORLD63_BUILD_MOTION_OWNER:-0}" = 1 ]; then
  echo 'Choose either the isolated gateway or the earlier direct owner candidate, not both' >&2
  exit 2
fi
if [ "${WORLD63_BUILD_MOTION_OWNER:-0}" = 1 ] || [ "${WORLD63_BUILD_ISOLATED_GATEWAY:-0}" = 1 ]; then
  python tools/build-city2d-worker.py --world63-owner-rollout --world63-motion-pilot-assets >"$raw"
else
  python tools/build-city2d-worker.py --world63-owner-rollout >"$raw"
fi
test -s "$raw"
sed "s|'./world63-owner-entry.mjs'|'./development/society/world63-owner-entry.mjs'|; s|export default world63OwnerEntry(files);|import {world63CutoverRouter} from './development/society/world63-cutover-router.mjs'; export default world63CutoverRouter(world63OwnerEntry(files));|" "$raw" >"$source"
grep -q -F 'export default world63CutoverRouter(world63OwnerEntry(files));' "$source"
# The ordinary release remains byte-for-byte on its original build path.
# The private pilot is an explicit build only; it still needs a separately
# approved Durable Object class, namespace, scene service and schema.
if [ "${WORLD63_BUILD_ISOLATED_GATEWAY:-0}" = 1 ]; then
  python - "$source" <<'PYGATEWAY'
import pathlib, sys
p=pathlib.Path(sys.argv[1]); s=p.read_text()
before="export default world63CutoverRouter(world63OwnerEntry(files));"
after=("import {withProvisionedIsolatedGateway} from './development/society/world63-isolated-login.mjs'; "
       "export default withProvisionedIsolatedGateway(world63CutoverRouter(world63OwnerEntry(files)));" )
if s.count(before)!=1: raise SystemExit('Unexpected cutover entry')
p.write_text(s.replace(before,after))
PYGATEWAY
  "$ESBUILD_BIN" "$source" --bundle --platform=browser --format=esm --target=es2022 --minify '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}' --outfile="$1"
elif [ "${WORLD63_BUILD_MOTION_OWNER:-0}" = 1 ]; then
  entry=world63-regional-motion-entry.mjs
  if [ "${WORLD63_BUILD_LAKE_OWNER:-0}" = 1 ]; then
    entry=world63-regional-lake-entry.mjs
  fi
  python - "$source" "$entry" <<'PYOWNER'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
entry = sys.argv[2]
if entry not in ('world63-regional-motion-entry.mjs','world63-regional-lake-entry.mjs'):
    raise SystemExit("Unknown private regional entry")
s = p.read_text()
before = "export default world63CutoverRouter(world63OwnerEntry(files));"
after = ("import {withRegionalMotion} from './development/society/"+entry+"'; "
         "export {World63RegionalMotionOwner} from './development/society/"+entry+"'; "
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
