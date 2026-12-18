#!/usr/bin/env python3
"""Prepare or undo the single-asset R134 shift-reminder patch. Local files only."""
import argparse
import base64
import gzip
import hashlib
import json
import re
from pathlib import Path

BASE_SHA = "7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492"
OLD_JS = "a4d1aeffb815ffa0804b44e6e533c416c73b424dac63dbaceaae1018f0cb6856"
NEW_JS = "7e48070d783fd3b9001e25b7bee1c4c9c5d8b1d650adfa44ea82ae5cbc24c9d7"
R134_HTML = "a8cd2fd9df394152ad2e6178e80239bee2b94ef739453398eb6cfabe7a6ca863"
SOURCE_CHECKPOINT = "fe95600aa817ab63c6e9992f51cfc608738067b3"
ASSET = b"/city2d.js"
ASSET_RE = re.compile(rb'"(/[^"\r\n]{1,200})":"(H4sI[A-Za-z0-9+/=]+)"')
HUNKS = json.loads("[[\"const walkingSheetOpen=()=>walkingOverlaySuspends($,document.hidden);\",\"let shiftViewingGuide=null,openingShiftReminder=false;\\nconst walkingSheetOpen=()=>walkingOverlaySuspends($,document.hidden)||\\n !!(shiftViewingGuide&&waypoint===shiftViewingGuide&&$('society').open);\"],[\"$('shiftAlert').onclick=()=>society.open(undefined,undefined,undefined,3);\",\"$('shiftAlert').onclick=()=>{\\n const reminder=$('shiftAlert'),sheet=$('society');\\n if(reminder.hidden||sheet.open)return;\\n // Viewing the shift reminder is not a request to abandon this foot route.\\n shiftViewingGuide=world63OwnerPlay&&waypoint?.transit===true&&waypoint.mode==='步行'&&\\n  path.length&&!autoTrip&&!busWait&&canPlanAtFeet()?waypoint:null;\\n openingShiftReminder=!!shiftViewingGuide;\\n try{society.open(undefined,undefined,undefined,3)}\\n finally{openingShiftReminder=false;if(!sheet.open)shiftViewingGuide=null}\\n};\\n$('society').addEventListener('close',()=>{if(!$('society').open)shiftViewingGuide=null});\"],[\"},()=>{stop();clearInput()},(firms,projects,districts,sky,records)=>{\",\"},()=>{\\n if(!openingShiftReminder){shiftViewingGuide=null;stop()}\\n clearInput()\\n},(firms,projects,districts,sky,records)=>{\"]]")


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def replace_once(raw, old, new):
    require(raw.count(old) == 1, "missing/nonunique anchor: " + repr(old[:90]))
    return raw.replace(old, new, 1)


def asset_map(worker):
    matches = list(ASSET_RE.finditer(worker))
    assets = {match[1]: match[2] for match in matches}
    require(len(assets) == len(matches), "duplicate gzip resource path")
    return assets


def unpack(entry):
    return gzip.decompress(base64.b64decode(entry, validate=True))


def asset_record(token):
    return b'"' + ASSET + b'":"' + token + b'"'


def patch_js(old):
    require(sha(old) == OLD_JS, "unexpected decompressed R134 map")
    new = old
    for a, b in HUNKS:
        new = replace_once(new, a.encode(), b.encode())
    require(sha(new) == NEW_JS, "unexpected patched map bytes")
    js_undo = new
    for a, b in reversed(HUNKS):
        js_undo = replace_once(js_undo, b.encode(), a.encode())
    require(js_undo == old, "decoded map rollback mismatch")
    return new


def prepare(base):
    require(sha(base) == BASE_SHA, "wrong R134 parent bytes")
    before = asset_map(base)
    old = unpack(before[ASSET])
    new = patch_js(old)
    require(sha(unpack(before[b"/open-world.html"])) == R134_HTML, "unexpected HTML parent")
    packed = bytearray(gzip.compress(new, compresslevel=9, mtime=0))
    packed[9] = 255  # Normalize gzip OS marker for supported Python versions.
    old_record = asset_record(before[ASSET])
    new_record = asset_record(base64.b64encode(packed))
    candidate = replace_once(base, old_record, new_record)
    after = asset_map(candidate)
    require(set(before) == set(after), "embedded resource set changed")
    require({path for path in before if before[path] != after[path]} == {ASSET}, "expected exactly one changed resource")
    require(unpack(after[ASSET]) == new, "embedded map differs from approved map")

    # Retain the exact old gzip token, not a recompression of the old JS.
    rollback = replace_once(candidate, new_record, old_record)
    require(rollback == base, "whole-Worker rollback is not byte-identical")
    return candidate, rollback, {
        "sourceCheckpoint": SOURCE_CHECKPOINT,
        "base": sha(base),
        "candidate": sha(candidate),
        "rollback": sha(rollback),
        "embeddedAssetCount": len(before),
        "changed": {"/city2d.js": {"old": sha(old), "new": sha(new)}},
        "unchangedHtmlSha256": sha(unpack(before[b"/open-world.html"])),
        "merelyPrepared": True,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path, help="byte-exact original R134 Worker")
    parser.add_argument("--out", type=Path, help="optional fresh output; never overwrites")
    parser.add_argument("--rollback-from", type=Path, help="verify this candidate and output its original bytes instead")
    parser.add_argument("--extracted-html", type=Path, help="base is extracted city2d.js; verify this exact HTML witness")
    args = parser.parse_args()
    before = args.base.read_bytes()
    if args.extracted_html:
        require(not args.rollback_from, "decoded-only precheck cannot undo a Worker")
        html = args.extracted_html.read_bytes()
        require(sha(html) == R134_HTML, "unexpected extracted HTML bytes")
        output = patch_js(before)
        report = {
            "sourceCheckpoint": SOURCE_CHECKPOINT,
            "scope": "decoded-assets-only",
            "changed": {"/city2d.js": {"old": sha(before), "new": sha(output), "reverseExact": True}},
            "unchangedHtmlSha256": sha(html),
            "wholeWorkerPrepared": False,
        }
    else:
        candidate, rollback, report = prepare(before)
        output = candidate
        if args.rollback_from:
            require(args.rollback_from.read_bytes() == candidate, "candidate differs; refusing rollback")
            output = rollback
    if args.out:
        with args.out.open("xb") as handle:
            handle.write(output)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
