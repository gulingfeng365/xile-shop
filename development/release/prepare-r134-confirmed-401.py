#!/usr/bin/env python3
"""Reversible frontend candidate for the exact R134 Worker. Local files only."""
import argparse
import base64
import gzip
import hashlib
import json
import re
from pathlib import Path

BASE = "7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492"
OLD_MAP = "a4d1aeffb815ffa0804b44e6e533c416c73b424dac63dbaceaae1018f0cb6856"
HUNKS = json.loads("{\"/city2d.js\":[[\"let mapEntryPainted=!world63OwnerPlay;\",\"let mapEntryPainted=!world63OwnerPlay,mapStreet401Observed=0,mapStreetFenced=false;\"],[\"const paused=(allowPocketFoot=false,allowedPlaceNote=null)=>!mapEntryPainted||\",\"const paused=(allowPocketFoot=false,allowedPlaceNote=null)=>!mapEntryPainted||mapStreetFenced||\"],[\" const state=streetReentryStatus({painted:mapEntryPainted,clockReady:society?.sceneClockReady?.(),\\n  pending:society?.visualReturnPending(),scope:society?.visualReturnScope(),locked:visualReturn?.locked()});\",\" const denial=society?.streetSession401Revision?.();\\n const newlyFenced=world63OwnerPlay&&mapEntryPainted&&!mapStreetFenced&&Number.isSafeInteger(denial)&&denial>mapStreet401Observed;\\n if(Number.isSafeInteger(denial))mapStreet401Observed=denial;\\n // A formally rejected, already painted scene cannot resume on a later\\n // successful read in this document. A transport error or 403 is not a 401.\\n if(newlyFenced)mapStreetFenced=true;\\n const state=streetReentryStatus({painted:mapEntryPainted,clockReady:society?.sceneClockReady?.(),\\n  pending:society?.visualReturnPending(),scope:society?.visualReturnScope(),locked:mapStreetFenced||visualReturn?.locked()});\"],[\"  if(changed&&!document.body.hasAttribute('data-world63-map-loading')){\",\"  if(changed&&(newlyFenced||!document.body.hasAttribute('data-world63-map-loading'))){\"],[\"   const phase=changed?'identity-change':'retry';\",\"   const phase=mapStreetFenced?'session-rejected':changed?'identity-change':'retry';\"],[\"    note.textContent=changed?'当前账号或角色已变更。请重新连接，避免进入上一角色的位置。':'还没核对正式世界时间和角色，未读取上次的位置。';\",\"    note.textContent=mapStreetFenced?'正式会话已失效，已停止旧角色的导航。重新登录后，请重新打开地图。':changed?'当前账号或角色已变更。请重新连接，避免进入上一角色的位置。':'还没核对正式世界时间和角色，未读取上次的位置。';\"],[\"function guideWalkingDestination(name,u,v,{allowBridge=true}={}){\\n if(manualLakeFooting())\",\"function guideWalkingDestination(name,u,v,{allowBridge=true}={}){\\n if(mapStreetFenced)return;\\n if(manualLakeFooting())\"],[\"const canPlanAtFeet=()=>!!world&&!indoor()\",\"const canPlanAtFeet=()=>!mapStreetFenced&&!!world&&!indoor()\"]],\"/city2d-society.js\":[[\" let sessionRejected=false,boardingIssue=\",\" let sessionRejected=false,streetSession401=0,boardingIssue=\"],[\"   if(res.status===401){sessionRejected=true;\",\"   if(res.status===401){if(world63OwnerPlay&&!command)streetSession401++;sessionRejected=true;\"],[\"sessionRejected:()=>sessionRejected,ownerSuperWalkAllowed:\",\"sessionRejected:()=>sessionRejected,streetSession401Revision:()=>streetSession401,ownerSuperWalkAllowed:\"]]}")
ASSET = re.compile(rb'"(/[^"\r\n]{1,200})":"(H4sI[A-Za-z0-9+/=]+)"')

def sha(data):
    return hashlib.sha256(data).hexdigest()

def require(condition, label):
    if not condition:
        raise ValueError(label)

def once(blob, old, new):
    require(blob.count(old) == 1, "missing/nonunique anchor: " + repr(old[:100]))
    return blob.replace(old, new, 1)

def tokens(blob):
    entries = list(ASSET.finditer(blob))
    found = {m[1].decode(): m[2] for m in entries}
    require(len(found) == len(entries), "duplicate asset path")
    return found

def unpack(token):
    return gzip.decompress(base64.b64decode(token, validate=True))

def entry(path, token):
    return b'"' + path.encode() + b'":"' + token + b'"'

def prepare(base):
    require(sha(base) == BASE, "wrong original R134 Worker")
    before = tokens(base)
    require(sha(unpack(before["/city2d.js"])) == OLD_MAP, "wrong original map aid")
    candidate = base
    reverse = []
    report = {}
    for path, hunks in HUNKS.items():
        packed_old = before[path]
        old = unpack(packed_old)
        new = old
        for left, right in hunks:
            new = once(new, left.encode(), right.encode())
        decoded_rollback = new
        for left, right in reversed(hunks):
            decoded_rollback = once(decoded_rollback, right.encode(), left.encode())
        require(decoded_rollback == old, "decoded rollback mismatch " + path)
        zipped = bytearray(gzip.compress(new, compresslevel=9, mtime=0))
        zipped[9] = 255  # deterministic gzip OS byte
        packed_new = base64.b64encode(zipped)
        a, b = entry(path, packed_old), entry(path, packed_new)
        candidate = once(candidate, a, b)
        reverse.append((b, a))
        report[path] = {"before": sha(old), "after": sha(new)}
    after = tokens(candidate)
    require(set(before) == set(after), "asset paths changed")
    require({k for k in before if before[k] != after[k]} == set(HUNKS), "another asset changed")
    rollback = candidate
    for new, old in reversed(reverse):
        rollback = once(rollback, new, old)
    require(rollback == base, "entire Worker rollback mismatch")
    return candidate, rollback, {"base": sha(base), "candidate": sha(candidate), "rollback": sha(rollback),
          "changed": report, "assetCount": len(before), "notOfficiallyAccepted": True}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("base", type=Path)
    ap.add_argument("--out", type=Path, help="optional new output, never overwrite")
    ap.add_argument("--rollback-from", type=Path, help="verify this produced candidate and output old bytes")
    args = ap.parse_args()
    candidate, rollback, report = prepare(args.base.read_bytes())
    result = candidate
    if args.rollback_from:
        require(args.rollback_from.read_bytes() == candidate, "candidate differs from recipe output")
        result = rollback
    if args.out:
        with args.out.open("xb") as out:
            out.write(result)
    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    main()
