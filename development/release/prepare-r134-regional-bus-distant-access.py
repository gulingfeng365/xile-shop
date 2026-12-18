#!/usr/bin/env python3
"""Local-only reversible patch for exact R134 Worker. Never calls Cloudflare."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re

BASE="7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492"
HUNKS=json.loads("{\"/city2d.js\":[[\"const regionalPlanningAccess=12000;\",\"const regionalPlanningAccess=12000;\\nconst regionalFarPlanningAccess=48000;\"],[\"{from,to:destination,accessUnits:regionalPlanningAccess}:undefined)??[]),\",\"{from,to:destination,accessUnits:regionalFarPlanningAccess}:undefined)??[]),\"],[\"./city2d-regional-bus.js?v=w63owner2-bridge-walk'\",\"./city2d-regional-bus.js?v=w63owner2-bridge-walk-22f8385'\"]],\"/city2d-regional-bus.js\":[[\"   shortlist=specs.filter(s=>boxDistance(s,from)<=Math.min(accessUnits,12000))\\n    .sort((a,b)=>boxDistance(a,from)+boxDistance(a,to)-boxDistance(b,from)-boxDistance(b,to)||\\n      distance(a,from.x,from.y)-distance(b,from.x,from.y)||a.key.localeCompare(b.key)).slice(0,3);\",\"   const scored=specs.map(spec=>{\\n    const access=boxDistance(spec,from);\\n    return {spec,access,lower:access+boxDistance(spec,to)};\\n   });\\n   const compare=(a,b)=>a.lower-b.lower||\\n     distance(a.spec,from.x,from.y)-distance(b.spec,from.x,from.y)||a.spec.key.localeCompare(b.spec.key);\\n   // Keep nearby candidates and the existing compile budget first. A farther\\n   // catalog entry can use spare capacity only if even its lower bound beats\\n   // straight walking; the regular verifier must still prove both connectors.\\n   const near=Math.min(accessUnits,12000),far=Math.min(accessUnits,48000);\\n   const local=scored.filter(q=>q.access<=near).sort(compare).slice(0,3);\\n   const direct=Math.hypot(from.x-to.x,from.y-to.y);\\n   const extra=far>near&&local.length<3?scored\\n    .filter(q=>q.access>near&&q.access<=far&&q.lower<direct).sort(compare).slice(0,3-local.length):[];\\n   shortlist=[...local,...extra].map(q=>q.spec);\"]]}")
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
        raise ValueError("wrong R134 parent bytes; no output")
    before=assets(original)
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
    if b"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit" not in html:
        raise ValueError("unexpected R134 entry script")
    if b"./city2d-regional-bus.js?v=w63owner2-bridge-walk-22f8385" not in main:
        raise ValueError("candidate regional import marker missing")
    report={"parent":BASE,"candidate":sha(candidate),"rollback":sha(rollback),
            "htmlSha256":sha(html),"assetCount":len(before),
            "changed":{k:{"old":sha(raw_asset(before[k])),"new":sha(raw_asset(after[k]))} for k in HUNKS}}
    return candidate,report

def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("base",type=Path,help="exact local R134 worker artifact")
    args.add_argument("--out",type=Path,help="optional new candidate file; never overwrite an existing file")
    parsed=args.parse_args()
    candidate,report=prepare(parsed.base.read_bytes())
    if parsed.out is not None:
        with parsed.out.open("xb") as out:
            out.write(candidate)
    print(json.dumps(report,ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
