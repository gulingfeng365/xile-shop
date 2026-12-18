"""Offline: prepare a single /city2d.js correction from the exact R134 Worker."""
import argparse
import base64
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path

BASE = "7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492"
ASSET = "/city2d.js"
OLD = "a4d1aeffb815ffa0804b44e6e533c416c73b424dac63dbaceaae1018f0cb6856"
NEW = "d0a4651fcf6bb3e9454362417378ec20526697bb11ac8914e002d43369363f4d"
SOURCE = "acef5e0e86d3832a48b67004a61dc3efc1427d34"
ENTRY = re.compile(rb'"(/[^"\n]+)":"([A-Za-z0-9+/=]+)"')

def sha(data):
    return hashlib.sha256(data).hexdigest()

def once(data, before, after):
    if not before or before == after or data.count(before) != 1:
        raise ValueError("edit or rollback locator is missing or ambiguous")
    return data.replace(before, after, 1)

def edit_map(before, recipe):
    if sha(before) != recipe["baseAssetSha256"]:
        raise ValueError("map source hash does not match the recorded locator")
    edits = [(h["before"].encode(), h["after"].encode()) for h in recipe["hunks"]]
    after = before
    for old, new in edits:
        after = once(after, old, new)
    inverse = after
    for old, new in reversed(edits):
        inverse = once(inverse, new, old)
    if inverse != before:
        raise ValueError("map rollback differs")
    if sha(after) != NEW:
        raise ValueError("candidate asset differs from the verified acef5e0 result")
    return after

def patch_asset(worker, recipe):
    locator = [(m.start(), m.end(), m[0], m[2]) for m in ENTRY.finditer(worker)
               if m[1] == ASSET.encode()]
    if len(locator) != 1:
        raise ValueError("expected exactly one compressed map asset")
    start, end, original, encoded = locator[0]
    before = gzip.decompress(base64.b64decode(encoded, validate=True))
    after = edit_map(before, recipe)
    changed = b'"' + ASSET.encode() + b'":"' + base64.b64encode(gzip.compress(after, mtime=0)) + b'"'
    result = once(worker, original, changed)
    if once(result, changed, original) != worker:
        raise ValueError("full Worker rollback differs")
    old_entries = ENTRY.findall(worker)
    new_entries = ENTRY.findall(result)
    if [k for k, _ in old_entries] != [k for k, _ in new_entries] or (
        {k.decode() for (k, v), (_, w) in zip(old_entries, new_entries) if v != w} != {ASSET}
    ):
        raise ValueError("asset scope differs")
    if result[:start] != worker[:start] or result[start+len(changed):] != worker[end:]:
        raise ValueError("bytes outside the sole asset entry differ")
    return result, after

def verify_recipe(recipe):
    if (recipe["baseWorkerSha256"] != BASE or
        recipe["baseAssetSha256"] != OLD or recipe["assetPath"] != ASSET or
        recipe["sourceCommit"] != SOURCE or len(recipe["hunks"]) != 3):
        raise ValueError("expected exact R134 Worker and the independent acef5e0 map recipe")
def precheck_asset(before, recipe):
    verify_recipe(recipe)
    after = edit_map(before, recipe)
    subprocess.run(["node", "--check", "--input-type=module"], input=after, check=True)
    return after, dict(baseMapSha256=OLD, candidateMapSha256=sha(after),
        target=ASSET, locatorsUnique=len(recipe["hunks"]), mapInverseByteEqual=True,
        wholeRealWorkerTested=False, deployed=False)

def pack(worker, recipe):
    verify_recipe(recipe)
    if sha(worker) != BASE:
        raise ValueError("expected exact R134 Worker")
    result, after = patch_asset(worker, recipe)
    for data in (after, result):
        subprocess.run(["node", "--check", "--input-type=module"], input=data, check=True)
    return result, dict(
        baseWorkerSha256=BASE, baseMapSha256=OLD, candidateWorkerSha256=sha(result),
        candidateMapSha256=sha(after), changedAssets=[ASSET],
        mapAndWholeWorkerInverseByteEqual=True, otherBytesUnchanged=True,
        routeMotionOrPaymentExercised=False, deployed=False)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("recipe", type=Path)
    parser.add_argument("--output", type=Path, help="optional fresh local path; does not deploy")
    parser.add_argument("--asset-only", action="store_true",
                        help="precheck actual extracted map; not a complete Worker package")
    args = parser.parse_args()
    operation = precheck_asset if args.asset_only else pack
    result, evidence = operation(args.base.read_bytes(), json.loads(args.recipe.read_text()))
    if args.output:
        with args.output.open("xb") as output:
            output.write(result)
    print(json.dumps(evidence, sort_keys=True))
