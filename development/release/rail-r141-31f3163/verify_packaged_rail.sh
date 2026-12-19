#!/usr/bin/env bash
# Run from any directory after placing the SHA-pinned R141 module at
# r141.worker.mjs beside this script. Only the public test source is fetched;
# the packaged application runs against a synthetic in-memory SQLite database.
set -euo pipefail
here="$(cd -- "$(dirname -- "$0")" && pwd)"
head=31f316386cc834a0fe6352cd0f367b819a1ad9f9
python3 "$here/assemble_r141_rail.py" "$here"
public_test_source() {
 if [[ -n "${XILE_RAIL_SOURCE_ARCHIVE:-}" ]]; then
  cat -- "$XILE_RAIL_SOURCE_ARCHIVE"
 else
  curl -fSsL --retry 2 --connect-timeout 8 --max-time 55 \
   "https://codeload.github.com/gulingfeng365/xile-shop/tar.gz/$head"
 fi
}
public_test_source | python3 -c '
import json,sys,tarfile
head=sys.argv[1]; files={}
with tarfile.open(fileobj=sys.stdin.buffer,mode="r|gz") as archive:
 for member in archive:
  prefix="xile-shop-"+head+"/"
  if not member.name.startswith(prefix): continue
  path=member.name[len(prefix):]
  if member.isfile() and member.size<=2_000_000 and path.endswith((".mjs",".js",".sql",".json",".html",".css")):
   try: files[path]=archive.extractfile(member).read().decode("utf-8")
   except UnicodeDecodeError: pass
if "development/society/world63-rail-resume.test.mjs" not in files: raise SystemExit("Pinned source archive missing")
print(json.dumps(files,ensure_ascii=False))
' "$head" | CITY_NATIONAL=1 node --disable-warning=ExperimentalWarning --experimental-vm-modules "$here/verify_packaged_rail.mjs"
