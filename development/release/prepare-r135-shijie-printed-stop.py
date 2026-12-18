#!/usr/bin/env python3
"""Local-only reversible patch for exact R135 Worker. Never calls Cloudflare."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re

BASE="34600ee2bbb7fe53836eeab39ab6984db72068ad674d5c58406bc2abedf58339"
HUNKS=json.loads("{\"/city2d.js\":[[\"./city2d-regional-bus.js?v=w63owner2-bridge-walk'\",\"./city2d-regional-bus.js?v=w63owner2-bridge-walk-583437e'\"]],\"/city2d-regional-bus.js\":[[\"   const query=destinationSearchTerm(city+label);\\n   if(!query)continue;\\n   if(!byExactFinder.has(query))byExactFinder.set(query,spec);\\n   else if(byExactFinder.get(query)!==spec)byExactFinder.set(query,null);\",\"   const names=[city+label];\\n   // This registered sign already contains its city; searching the exact\\n   // printed name must request the same survey, not assume it is operating.\\n   if(spec.key==='city-physical-bus:ne-civic-campus:20'&&label==='石阶市市政厅站')names.push(label);\\n   for(const name of names){\\n    const query=destinationSearchTerm(name);\\n    if(!query)continue;\\n    if(!byExactFinder.has(query))byExactFinder.set(query,spec);\\n    else if(byExactFinder.get(query)!==spec)byExactFinder.set(query,null);\\n   }\"]]}")
EXPECTED_SHA=json.loads("{\"/city2d.js\":\"d0467ef01f57660c0090d07998b1780ee2780ffea213855ae0d5ea62c1eb06dd\",\"/open-world.html\":\"ee63626c77551e0d71e2a96da49b87d4966e198a680eeb954170cab5522a3169\",\"/city2d-regional-bus.js\":\"f1e4adab1328f10194d91474143864336506b33693b4f8182e73a04728f5d3f2\"}")
EXPECTED_REGIONAL_AFTER="7b3c183755851349d904e53e24ea36a1c0eb1ddd287443588ea2dd23c6148821"
ASSET=re.compile(rb'"(/[^"\r\n]{1,200})":"(H4sI[A-Za-z0-9+/=]+)"')
sha=lambda raw: hashlib.sha256(raw).hexdigest()

def replace_once(raw,a,b):
    if raw.count(a)!=1:
        raise ValueError("expected exactly one patch anchor: "+repr(a[:100]))
    return raw.replace(a,b,1)

def assets(worker):
    found={}
    for m in ASSET.finditer(worker):
        path=m[1].decode()
        if path in found:
            raise ValueError("duplicate asset "+path)
        found[path]=m[2]
    return found

def raw_asset(token):
    return gzip.decompress(base64.b64decode(token,validate=True))

def prepare(original):
    if sha(original)!=BASE:
        raise ValueError("wrong R135 parent bytes; no output")
    before=assets(original)
    for path,digest in EXPECTED_SHA.items():
        if path not in before or sha(raw_asset(before[path]))!=digest:
            raise ValueError("unexpected exact base asset: "+path)
    candidate=original
    changes={}
    for path,hunks in HUNKS.items():
        old=before[path]
        result=raw_asset(old)
        for a,b in hunks:
            result=replace_once(result,a.encode(),b.encode())
        packed=bytearray(gzip.compress(result,compresslevel=9,mtime=0))
        packed[9]=255  # stable gzip OS marker
        new=base64.b64encode(packed)
        old_entry=b'"'+path.encode()+b'":"'+old+b'"'
        new_entry=b'"'+path.encode()+b'":"'+new+b'"'
        candidate=replace_once(candidate,old_entry,new_entry)
        changes[path]=(old_entry,new_entry)
    after=assets(candidate)
    if set(before)!=set(after) or {k for k in before if before[k]!=after[k]}!=set(HUNKS):
        raise ValueError("asset difference outside the two-resource scope")
    rollback=candidate
    for old_entry,new_entry in reversed(list(changes.values())):
        rollback=replace_once(rollback,new_entry,old_entry)
    if rollback!=original:
        raise ValueError("rollback is not byte-identical")
    html=raw_asset(before["/open-world.html"])
    main=raw_asset(after["/city2d.js"])
    if b'"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b"' not in html:
        raise ValueError("unexpected R135 entry script")
    if b"./city2d-regional-bus.js?v=w63owner2-bridge-walk-583437e'" not in main or b"./city2d-regional-bus.js?v=w63owner2-bridge-walk'" in main:
        raise ValueError("candidate regional import marker missing")
    if sha(raw_asset(after["/city2d-regional-bus.js"]))!=EXPECTED_REGIONAL_AFTER:
        raise ValueError("unexpected Shijie module output")
    report={"parent":BASE,"candidate":sha(candidate),"rollback":sha(rollback),
            "htmlSha256":sha(html),"assetCount":len(before),
            "changed":{k:{"old":sha(raw_asset(before[k])),"new":sha(raw_asset(after[k]))} for k in HUNKS}}
    return candidate,report

def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("base",type=Path,help="exact local R135 worker artifact")
    args.add_argument("--out",type=Path,help="optional new candidate file; never overwrite an existing file")
    parsed=args.parse_args()
    candidate,report=prepare(parsed.base.read_bytes())
    if parsed.out is not None:
        with parsed.out.open("xb") as out:
            out.write(candidate)
    print(json.dumps(report,ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
