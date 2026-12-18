"""Prove a one-asset R134 contact-readout edit without writing any artifacts."""
import argparse
import base64
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path


def sha(data):
    return hashlib.sha256(data).hexdigest()


def replace_one(data, before, after):
    if not before or data.count(before) != 1:
        raise ValueError("missing or ambiguous exact anchor")
    return data.replace(before, after, 1)


def check_module(js):
    subprocess.run(["node", "--input-type=module", "--check"], input=js,
                   capture_output=True, check=True)


def probe_without_registration(block):
    # Actual extracted display block, synthetic DOM. No vehicle or account read.
    source = r"""
const s = {text: '', writes: 0, accountReads: 0};
const meter = {get textContent() { return s.text; }, set textContent(value) { s.writes++; s.text=value; }};
const $=id=>id==='speedometer'?meter:{}, kmh=n=>n, throttle=0, reverse=false;
const world63OwnerPlay=true, drivingRegistered=false;
const society={tradeSnapshot(){s.accountReads++;throw Error('unregistered readout accessed account!');}};
const x=0,y=0,bodyYaw=0,heading=0,drivingDashboard=null,canvas={dataset:{}};
const world={at:()=>({})},inTunnel=()=>false,crossing=()=>null;
const performance={now:()=>250},contactUntil=1050,staticContactUntil=0;
function tick() {
""" + block.decode("utf-8") + r"""
}
for (let i=0;i<20;i++) tick();
console.log(JSON.stringify(s));
"""
    run = subprocess.run(["node", "--input-type=module"], input=source.encode("utf-8"),
                         capture_output=True, check=True)
    return json.loads(run.stdout)


def check(raw, recipe, extracted=None):
    if (recipe.get("kind") != "one-asset-release-preflight-only" or
        recipe.get("asset") != "/city2d.js" or sha(raw) != recipe["base"]["workerSha256"]):
        raise ValueError("not the exact pinned R134 source")
    prefix = b'"/city2d.js":"'
    matches = list(re.finditer(re.escape(prefix) + rb'([A-Za-z0-9+/=]+)"', raw))
    if len(matches) != 1:
        raise ValueError("Worker must contain exactly one map asset")
    match = matches[0]
    old = gzip.decompress(base64.b64decode(match[1], validate=True))
    if sha(old) != recipe["base"]["assetSha256"] or (extracted is not None and extracted != old):
        raise ValueError("map bytes do not match the fixed Worker")
    before, after = (recipe["hunk"][k].encode("utf-8") for k in ("before", "after"))
    new = replace_one(old, before, after)
    if replace_one(new, after, before) != old:
        raise ValueError("raw JS inverse differs from the pinned asset")
    payload = base64.b64encode(gzip.compress(new, compresslevel=9, mtime=0))
    if gzip.decompress(base64.b64decode(payload, validate=True)) != new:
        raise ValueError("replacement could not be decoded")
    a, b = match.span(1)
    candidate = raw[:a] + payload + raw[b:]
    if candidate[:a] != raw[:a] or candidate[a + len(payload):] != raw[b:]:
        raise ValueError("change outside the packed map asset")
    payload_after = prefix + payload + b'"'
    if replace_one(candidate, payload_after, match[0]) != raw:
        raise ValueError("Worker inverse differs from fixed R134")
    check_module(new)
    check_module(candidate)
    before_ui, after_ui = probe_without_registration(before), probe_without_registration(after)
    if (before_ui["text"] != after_ui["text"] or '车况' in after_ui["text"] or
        before_ui["writes"] != 40 or after_ui["writes"] != 1 or
        before_ui["accountReads"] != 0 or after_ui["accountReads"] != 0):
        raise ValueError("unregistered local readout changed meaning or requires account data")
    return {"asset":recipe["asset"], "sourceHunks":1, "beforeAnchorCount":1, "afterAnchorCount":1,
            "baseWorkerSha256":sha(raw), "hypotheticalWorkerSha256":sha(candidate),
            "baseMapSha256":sha(old), "hypotheticalMapSha256":sha(new),
            "mapBytesBefore":len(old), "mapBytesAfter":len(new),
            "otherWorkerBytesUnchanged":True, "mapReverseByteIdentical":True,
            "workerReverseByteIdentical":True, "javascriptParsed":True,
            "localUnregisteredReadout":{"baseline":before_ui,"candidate":after_ui,"physicsSubsteps":20}}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("fixed_worker", type=Path)
    p.add_argument("recipe", type=Path)
    p.add_argument("--extracted-map", type=Path)
    a = p.parse_args()
    print(json.dumps(check(a.fixed_worker.read_bytes(), json.loads(a.recipe.read_text("utf-8")),
                           a.extracted_map.read_bytes() if a.extracted_map else None),
                     ensure_ascii=False, indent=2))
