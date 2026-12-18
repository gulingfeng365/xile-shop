#!/usr/bin/env python3
"""Rebuild the Finder W0 Worker from the exact deployed R118 rollback gzip.
Read-only toward the repository and Cloudflare. Writes the requested local gzip only.
Fetch the three exact commits if missing and run within their Git checkout:
python tools/finder-w0-r118/package.py R118_ROLLBACK.mjs.gz FINDER_W0.mjs.gz
"""
import argparse
import base64
import gzip
import hashlib
import re
import subprocess
from pathlib import Path

R118 = "a37cbdb4bc2c44e43a20cd744e84c0f282ab1d93"
COMPOSED = "9da556428f9999853fcf43cec4dad2c84941dd7f"
W0 = "5b9e6ccdd3d5336b221873f14a88352041e5226a"
RAW_R118 = "58d6f3481727ea8cf3fbaa8bc9852f09b616bf624e5845d9bd2cabaa3e213208"
RAW_W0 = "250aff945d9a2f118068685f110e0f9a4897be6a54df590cf8fb996a5ac6d019"
W0_ASSET = "5402c6693c86cdda52a2fb3839aa15afbaefd57958fd87b22b449d3db19c71ab"
ASSET = re.compile(rb'"/city2d\.js":"([A-Za-z0-9+/=]+)"')

def digest(blob):
    return hashlib.sha256(blob).hexdigest()

def require(condition, message):
    if not condition:
        raise ValueError(message)

def file_hunks(before, after, count):
    d = subprocess.check_output([
        "git", "--no-pager", "diff", "--no-ext-diff", "--no-textconv",
        "--no-color", "--diff-algorithm=myers", "--indent-heuristic", "--inter-hunk-context=0",
        "--unified=3", before, after, "--", "site/city2d.js"
    ])
    blocks = re.split(rb"^@@.*@@.*$", d, flags=re.M)[1:]
    require(len(blocks) == count, f"Unexpected hunk count for {after}")
    for block in blocks:
        rows = [row for row in block.split(b"\n") if row and row[:1] in (b" ", b"+", b"-")]
        yield tuple(b"\n".join(row[1:] for row in rows if row[:1] != skip)
                    for skip in (b"+", b"-"))

def rewrite(source, pairs):
    for i, (before, after) in enumerate(pairs, 1):
        require(bool(before) and source.count(before) == 1, f"Non-unique hunk {i}")
        source = source.replace(before, after, 1)
    return source

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("rollback", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    source = gzip.decompress(args.rollback.read_bytes())
    require(digest(source) == RAW_R118, "Wrong raw R118 Worker; do not rebase this package implicitly")
    matches = tuple(ASSET.finditer(source))
    require(len(matches) == 1, "Expected one embedded city2d.js asset")
    asset = matches[0]
    old = gzip.decompress(base64.b64decode(asset[1]))
    pairs = list(file_hunks(R118, COMPOSED, 9)) + list(file_hunks(COMPOSED, W0, 5))
    new = rewrite(old, pairs)
    require(rewrite(new, [(b, a) for a, b in pairs[::-1]]) == old, "Reverse check failed")
    require(digest(new) == W0_ASSET, "Packaged asset differs from the verified candidate")
    out = source[:asset.start(1)] + base64.b64encode(gzip.compress(new, mtime=0)) + source[asset.end(1):]
    require(digest(out) == RAW_W0, "Worker differs from the verified candidate")
    with args.output.open("xb") as f:
        f.write(gzip.compress(out, mtime=0))
    print(digest(out), len(out))

if __name__ == "__main__":
    main()
