"""Rebuild the non-deployed R134 HUD candidate from byte-pinned local inputs.

No network calls. The only write is the explicit candidate destination.
"""
import argparse
import base64
import gzip
import hashlib
import json
import re
from pathlib import Path


def sha(data):
    return hashlib.sha256(data).hexdigest()


def unique_replace(data, old, new):
    if not old or data.count(old) != 1:
        raise ValueError("a non-unique or missing edit anchor")
    return data.replace(old, new, 1)


def pack(raw, recipe, module):
    if sha(raw) != recipe["reference"]["workerSha256"]:
        raise ValueError("base is not the exact pinned R134 Worker")
    assets = recipe["paths"]["assets"]
    addition = assets[-1]
    if addition.get("type") != "add-once" or sha(module) != addition["sha256"]:
        raise ValueError("new module identity differs")
    def entry(path, content):
        payload = base64.b64encode(gzip.compress(content, compresslevel=9, mtime=0))
        return b'"' + path.encode() + b'":"' + payload + b'"'
    out, undo, sums = raw, [], {}
    if (b'"' + addition["path"].encode() + b'":"') in raw:
        raise ValueError("add-only asset already exists")
    for asset in assets[:-1]:
        path = asset["path"]
        prefix = b'"' + path.encode() + b'":"'
        matches = list(re.finditer(re.escape(prefix) + rb'([A-Za-z0-9+/=]+)"', out))
        if len(matches) != 1:
            raise ValueError(f"ambiguous asset: {path}")
        match = matches[0]
        old = gzip.decompress(base64.b64decode(match[1], validate=True))
        expected = asset["verifiedArchiveBeforeSha256"] or asset["localReplayOnlyBeforeSha256"]
        if sha(old) != expected:
            raise ValueError(f"pinned asset digest differs: {path}")
        new = old
        for item in asset["hunks"]:
            new = unique_replace(new, item["before"].encode(), item["after"].encode())
        inverse = new
        for item in reversed(asset["hunks"]):
            inverse = unique_replace(inverse, item["after"].encode(), item["before"].encode())
        if inverse != old:
            raise ValueError(f"asset inverse differs: {path}")
        packed = entry(path, new)
        if path == "/city2d-society.js":
            packed += b"," + entry(addition["path"], module)
        out = unique_replace(out, match[0], packed)
        undo.append((packed, match[0]))
        sums[path] = sha(new)
    restored = out
    for changed, original in reversed(undo):
        restored = unique_replace(restored, changed, original)
    if restored != raw:
        raise ValueError("entire Worker inverse differs")
    sums[addition["path"]] = sha(module)
    if len(sums) != 4:
        raise ValueError("scope changed")
    return out, sums


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("base", "recipe", "adapter", "output"):
        parser.add_argument(arg, type=Path)
    a = parser.parse_args()
    candidate, assets = pack(a.base.read_bytes(), json.loads(a.recipe.read_text()), a.adapter.read_bytes())
    with a.output.open("xb") as output:
        output.write(candidate)
    print(json.dumps({"workerSHA256": sha(candidate), "assetsSHA256": assets}, sort_keys=True))
