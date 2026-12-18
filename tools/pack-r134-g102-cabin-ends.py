"""Offline, reversible G102 UI packaging over the exact, pinned R134 Worker."""
import argparse
import base64
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path

ENTRY=rb'"(/[^"\n]+)":"([A-Za-z0-9+/=]+)"'
PIN="7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492"
WHITELIST={"/city2d.js","/city2d-transit.js","/city2d-g102-cabin-ends.js"}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def entry(key,data):
    return b'"'+key+b'":"'+base64.b64encode(gzip.compress(data,mtime=0))+b'"'

def once(data,before,after):
    if not before or data.count(before)!=1:
        raise ValueError("missing or ambiguous edit or rollback anchor")
    return data.replace(before,after,1)

def pack(worker,recipe,module):
    if sha(worker)!=PIN or recipe["baseSha256"]!=PIN:
        raise ValueError("expected exact pinned R134 Worker")
    name=recipe["added"]["path"].encode()
    if name not in {x.encode() for x in WHITELIST} or sha(module)!=recipe["added"]["sha256"]:
        raise ValueError("new module does not match checked-in recipe")
    old_assets=dict(re.findall(ENTRY,worker))
    if name in old_assets:
        raise ValueError("new asset already exists")
    result=worker
    undo=[]
    compiled=[]
    hashes={}
    for a in recipe["edits"]:
        key=a["path"].encode()
        prefix=b'"'+key+b'":"'
        matches=list(re.finditer(re.escape(prefix)+rb'([A-Za-z0-9+/=]+)"',result))
        if len(matches)!=1: raise ValueError("asset key must be unique")
        m=matches[0]
        before=gzip.decompress(base64.b64decode(m[1],validate=True))
        if sha(before)!=a["beforeSha256"]: raise ValueError("unexpected original asset sha")
        after=before
        for h in a["hunks"]: after=once(after,h["before"].encode(),h["after"].encode())
        inverse=after
        for h in reversed(a["hunks"]): inverse=once(inverse,h["after"].encode(),h["before"].encode())
        if inverse!=before: raise ValueError("asset inverse differs")
        changed=entry(key,after)
        if key==b'/city2d-transit.js': changed+=b','+entry(name,module)
        result=once(result,m[0],changed)
        undo.append((changed,m[0]))
        compiled.append(after)
        hashes[key.decode()]=sha(after)
    inverse=result
    for changed,original in reversed(undo): inverse=once(inverse,changed,original)
    if inverse!=worker: raise ValueError("full Worker inverse differs")
    new_assets=dict(re.findall(ENTRY,result))
    changed_keys={k.decode() for k in new_assets if old_assets.get(k)!=new_assets[k]}
    if changed_keys!=WHITELIST or set(new_assets)!=set(old_assets)|{name}:
        raise ValueError("unexpected asset scope")
    for source in compiled+[module,result]:
        subprocess.run(["node","--check","--input-type=module"],input=source,check=True)
    hashes[name.decode()]=sha(module)
    return result,dict(baseSHA256=PIN,candidateSHA256=sha(result),assetsSHA256=hashes,
        originalServerUnchanged=True,wholeWorkerRollbackByteEqual=True)

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base",type=Path)
    parser.add_argument("recipe",type=Path)
    parser.add_argument("module",type=Path)
    parser.add_argument("--output",type=Path,help="explicit optional candidate path; no live upload")
    a=parser.parse_args()
    result,evidence=pack(a.base.read_bytes(),json.loads(a.recipe.read_text()),a.module.read_bytes())
    if a.output:
        with a.output.open("xb") as f: f.write(result)
    print(json.dumps(evidence,sort_keys=True))
