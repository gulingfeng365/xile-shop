#!/usr/bin/env python3
"""Swap only the tested NPC closed-workplace asset into the exact R117 Worker.
Outputs data to stdout, evidence to stderr. Does not download, execute or deploy the Worker.
Usage: python tools/world63-r117-closed-workplace-asset.py BASE.mjs[.gz] EXACT_REVIEWED_city2d-routine.js [--gzip|--asset] > OUTPUT
"""
import base64
import gzip
import hashlib
import pathlib
import re
import subprocess
import sys

if len(sys.argv) not in (3,4) or len(sys.argv)==4 and sys.argv[3] not in ('--gzip','--asset'):
    raise SystemExit('Supply exact R117 Worker, reviewed city2d-routine.js, and optional --gzip or --asset')
mode=sys.argv[3] if len(sys.argv)==4 else '--raw'
def verify(test, message):
    if not test:
        raise SystemExit(message)
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def official(raw):
    text=raw.decode('utf-8')
    text=re.sub(r"(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=r[0-9]+)?(?=['\"])",r'\1?v=r78',text)
    text=re.sub(r"([\"'])/(city2d(?:-[a-z]+)*\.(?:html|css|js|mjs))\?v=r78(?=[\"'])",r'\1/world63-assets/\2?v=w63r1',text)
    return re.sub(r"(\./city2d(?:-[a-z]+)*\.(?:css|js|mjs))\?v=r78(?=['\"])",r'\1?v=w63r1',text).replace('?v=w63r1','?v=w63owner2-bridge-walk').encode()
input_path=pathlib.Path(sys.argv[1])
base=input_path.read_bytes()
worker=gzip.decompress(base) if base.startswith(b'\x1f\x8b') else base
verify(sha(worker)=='e7d50a6d9ef4f2c2d382fe6a1cac18cc58cbb465c39e7d7ae11af5cf70ccdcb5','exact R117 base required')
new=pathlib.Path(sys.argv[2]).read_bytes()
verify(blob(new)=='1bd09d611f33e46bd2def0be716f26ba3cbd993b','source is not the reviewed closed-workplace Git blob')
expected_old='61cb66d0a5be5440e2ac83585b0d6f0fde414fed2ef692ae2c802bce41ecd378'
pattern=br'("/city2d-routine\.js":")([A-Za-z0-9+/=]+)(")'
matches=list(re.finditer(pattern,worker))
verify(len(matches)==1,'only one city2d-routine.js asset must be present')
m=matches[0]
old64=m[2]
old_asset=gzip.decompress(base64.b64decode(old64))
verify(sha(old_asset)==expected_old,'base routine asset forks from its reviewed version')
new_asset=official(new)
check=subprocess.run(['node','--input-type=module','--check'],input=new_asset,capture_output=True)
verify(check.returncode==0,check.stderr[:500])
packed=gzip.compress(new_asset,mtime=0)
out=worker[:m.start(2)]+base64.b64encode(packed)+worker[m.end(2):]
asset=lambda source:{a:v for a,v in re.findall(br'"(/[^" ]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]{100,})"',source)}
old_map,new_map=asset(worker),asset(out)
verify(len(old_map)==134 and old_map.keys()==new_map.keys() and
       [k for k in old_map if old_map[k]!=new_map[k]]==[b'/city2d-routine.js'],
       'non-target asset drift')
fixed=re.search(pattern,out)
verify(out[:fixed.start(2)]+old64+out[fixed.end(2):]==worker,'exact inverse replay failed')
compressed=gzip.compress(out,mtime=0)
verify(gzip.decompress(compressed)==out,'round-trip packing failed')
verify(sha(out)=='af6ba736e92404ad12eeb44eccf1bf49582d3c3a1b10bc00ab951d175c9ce6b8' and sha(compressed)=='e971be4c1b7ec5dd1665d8902920a88a378f6a294bcddd5faa14a6a44ed6ab53','package hash mismatch')
for tag,data in [('base',worker),('old-asset',old_asset),('new-asset',new_asset),('raw',out),('gzip',compressed),('asset-gzip',packed)]:
    print(f'{tag} {len(data)} {sha(data)}',file=sys.stderr)
sys.stdout.buffer.write({'--gzip':compressed,'--asset':packed,'--raw':out}[mode])
