#!/bin/sh
# Rebuild and verify from Git plus pinned tools. No upload, deploy, browser or account.
set -eu
[ "$#" = 1 ] || { echo 'Usage: ESBUILD_BIN=/absolute/esbuild sh rebuild.sh /absolute/empty/output' >&2; exit 2; }
case "$1" in /*) ;; *) echo 'Output path must be absolute' >&2; exit 2;; esac
case "${ESBUILD_BIN:-}" in /*) ;; *) echo 'Provide an absolute ESBUILD_BIN path' >&2; exit 2;; esac
test "$("$ESBUILD_BIN" --version)" = 0.25.5
export ESBUILD_BIN
script=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
repo=$(git -C "$script" rev-parse --show-toplevel)
mkdir -p "$1"
out=$(CDPATH='' cd -- "$1" && pwd)
test ! -e "$out/w0.mjs" && test ! -e "$out/candidate.mjs"
work=$(mktemp -d)
trap 'git -C "$repo" worktree remove "$work/candidate" --force 2>/dev/null || :; git -C "$repo" worktree remove "$work/w0" --force 2>/dev/null || :; rmdir "$work" 2>/dev/null || :' EXIT HUP INT TERM
w0=5b9e6ccdd3d5336b221873f14a88352041e5226a
three=086509578c94e4dbcd221d3908649e26e6355e94
git -C "$repo" worktree add --detach "$work/w0" "$w0"
git -C "$repo" worktree add --detach "$work/candidate" "$three"
test "$(git -C "$work/candidate" rev-parse 'HEAD^')" = "$w0"
test "$(git -C "$work/w0" hash-object site/city2d.js)" = ebf2ca601da55bc06ac3cd5ab3e6d6e452399656
test "$(git -C "$work/candidate" hash-object site/city2d.js)" = b13c0aecd43b59b40f85bab5b7848e7e8384ac4f

# Both source ancestors predate the Finder sticky-header builder correction.
# Apply it to the two disposable worktrees only, not the checkpoint or formal refs.
cp "$script/owner-header-builder.patch" "$out/owner-header-builder.patch"
test -s "$out/owner-header-builder.patch"
for tree in w0 candidate; do
 git -C "$work/$tree" apply --check "$out/owner-header-builder.patch"
 git -C "$work/$tree" apply "$out/owner-header-builder.patch"
done
sh "$work/w0/tools/build-world63-cutover.sh" "$out/w0.mjs"
sh "$work/candidate/tools/build-world63-cutover.sh" "$out/candidate.mjs"
python3 - "$out" "$script/manifest.json" <<'PY'
import base64, gzip, hashlib, json, re, sys
from pathlib import Path
out, proof = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text())
def decode(path):
 raw = path.read_bytes()
 assets = re.findall(rb'"/([A-Za-z0-9._-]+\.(?:js|mjs|css|html))":"(H4sI[A-Za-z0-9+/=]+)"',raw)
 assert len(dict(assets)) == len(assets), 'duplicate asset keys'
 return raw, {k.decode(): gzip.decompress(base64.b64decode(v)) for k,v in assets}
start, before = decode(out/'w0.mjs')
final, after = decode(out/'candidate.mjs')
helper = 'city2d-building-frontage.js'
assert [len(before),len(after)] == proof['routeAssets']
assert set(after)-set(before) == {helper} and not (set(before)-set(after))
assert {n for n in before if before[n] != after[n]} | {helper} == set(proof['normalizedAssetSHA256'])
assert all(hashlib.sha256(after[n]).hexdigest() == sha for n,sha in proof['normalizedAssetSHA256'].items())
assert all(b'mapPickPress' in x['city2d.js'] for x in (before,after)), 'missing W0 new gesture guard'
def mask(raw, keys):
 for name in keys:
  marker = rb'"/' + re.escape(name.encode()) + rb'":"H4sI[A-Za-z0-9+/=]+"'
  if name == helper:
   raw,count = re.subn(rb',' + marker,b'',raw)
  else:
   raw,count = re.subn(marker,b'"/'+name.encode()+b'":"MASKED"',raw)
  assert count == 1, name
 return raw
names = set(proof['normalizedAssetSHA256'])
assert mask(start,names-{helper}) == mask(final,names), 'unexpected executable wrapper / schema change'
report = {'w0Raw':hashlib.sha256(start).hexdigest(),'candidateRaw':hashlib.sha256(final).hexdigest(),'sameWorkerOutsideExpectedAssets':True}
(out/'source-rebuild.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
PY
node "$script/probe.mjs" "$out/w0.mjs" "$out/candidate.mjs" "$script"
