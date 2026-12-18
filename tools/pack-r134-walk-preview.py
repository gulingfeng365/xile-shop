"""Offline-only exact Worker packer for r134-walk-survives-public-preview-candidate.json."""
import base64
import gzip
import hashlib
import json
import re
import sys
from pathlib import Path


def digest(data):
    return hashlib.sha256(data).hexdigest()


def exact_edit(data, before, after):
    if not before or data.count(before) != 1:
        raise ValueError("expected one exact edit")
    return data.replace(before, after, 1)


def package(base, recipe):
    if digest(base) != recipe["baseWorkerSHA256"]:
        raise ValueError("not the pinned R134 deployment")
    if [a["path"] for a in recipe["assets"]] != ["/city2d.js", "/open-world.html"]:
        raise ValueError("unexpected asset scope")
    out = base
    inverses = []
    for asset in recipe["assets"]:
        path = asset["path"]
        prefix = b'"' + path.encode() + b'":"'
        packed = list(re.finditer(re.escape(prefix) + rb'([A-Za-z0-9+/=]+)"', out))
        if len(packed) != 1:
            raise ValueError(f"not exactly one packed asset: {path}")
        entry = packed[0]
        before = gzip.decompress(base64.b64decode(entry[1], validate=True))
        if digest(before) != asset["beforeSha"]:
            raise ValueError(f"base asset differs: {path}")
        old, new = asset["old"].encode(), asset["next"].encode()
        after = exact_edit(before, old, new)
        if digest(after) != recipe["newAssetSha256"][path] or exact_edit(after, new, old) != before:
            raise ValueError(f"after digest or inverse differs: {path}")
        new_entry = prefix + base64.b64encode(gzip.compress(after, compresslevel=9, mtime=0)) + b'"'
        out = exact_edit(out, entry[0], new_entry)
        inverses.append((new_entry, entry[0]))
    inverse = out
    for new_entry, old_entry in reversed(inverses):
        inverse = exact_edit(inverse, new_entry, old_entry)
    if inverse != base:
        raise ValueError("Worker rollback bytes differ")
    if digest(out) != recipe["candidateSha256"]:
        raise ValueError("gzip encoding differs from the pinned local preflight; do not substitute")
    return out


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("usage: pack-r134-walk-preview.py <pinned worker> <recipe> <new output>")
    base, recipe, dest = map(Path, sys.argv[1:])
    packed = package(base.read_bytes(), json.loads(recipe.read_text()))
    with dest.open("xb") as stream:
        stream.write(packed)
    print(digest(packed))
