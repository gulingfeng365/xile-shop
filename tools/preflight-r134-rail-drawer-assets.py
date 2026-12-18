"""Dry-run the frontend-only rail drawer over the exact R134 package.

This is not a release packer; the official server GET is deliberately absent.
No files are written and no package contents are printed.
"""
import argparse
import base64
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path

PIN="7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492"
ASSETS=rb'"(/[^"\n]+)":"([A-Za-z0-9+/=]+)"'
CITY=b"/city2d.js"
PANEL=b"/city2d-rail-purchase-panel.js"
START=b"function showTerminalWayfinding(){"
END=b"function showTerminalAccess(){"
INSERT=b" stop();clearInput();modal.showModal();return true"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def once(data, old, new):
    if not old or data.count(old) != 1:
        raise ValueError("missing or ambiguous anchored edit")
    return data.replace(old,new,1)


def station(src):
    first=src.index(START)
    return src[first:src.index(END,first)]


def entry(path,data):
    return b'"'+path+b'":"'+base64.b64encode(gzip.compress(data,mtime=0))+b'"'


def preflight(worker, repo):
    if sha(worker)!=PIN:
        raise ValueError("not the pinned R134 live package")
    current=dict(re.findall(ASSETS,worker))
    asset_pattern=re.escape(b'"'+CITY+b'":"')+rb'([A-Za-z0-9+/=]+)"'
    matches=list(re.finditer(asset_pattern,worker))
    if len(matches)!=1 or PANEL in current:
        raise ValueError("unexpected assets")
    old=matches[0]
    active=gzip.decompress(base64.b64decode(old[1],validate=True))
    source=(repo/"site/city2d.js").read_bytes()
    drawer=(repo/"site/city2d-rail-purchase-panel.js").read_bytes()
    old_station=station(active)
    new_station=station(source)
    cut=new_station.index(b" const previewScope=",new_station.index(b"modal.close();plan(row.id)"))
    insert=new_station.index(INSERT,cut)
    if old_station!=new_station[:cut]+new_station[insert:]:
        raise ValueError("version drift in existing station code")
    result=once(active,old_station,new_station)
    from_terminal=[line for line in active.splitlines() if b"from './city2d-terminal.js" in line]
    if len(from_terminal)!=1:
        raise ValueError("unexpected terminal module import")
    imp=from_terminal[0]
    drawer_import=b"import {attachRailPurchasePreview} from './city2d-rail-purchase-panel.js';"
    if source.count(drawer_import)!=1:
        raise ValueError("unexpected drawer import")
    result=once(result,imp,imp+b"\n"+drawer_import)
    if result.count(b"modal.close();plan(row.id)")!=1:
        raise ValueError("original station walking action differs")
    for js in (result,drawer):
        subprocess.run(["node","--check","--input-type=module"],input=js,check=True)
    changed=entry(CITY,result)+b","+entry(PANEL,drawer)
    candidate=once(worker,old[0],changed)
    new=dict(re.findall(ASSETS,candidate))
    scope={k for k in new if current.get(k)!=new[k]}
    if set(new)!=set(current)|{PANEL} or scope!={CITY,PANEL}:
        raise ValueError("unexpected changed asset set")
    if once(candidate,changed,old[0])!=worker:
        raise ValueError("full-byte rollback differs")
    if b'rail-purchase-preview' in worker or b'rail-purchase-preview' in candidate:
        raise ValueError("expected legacy Worker without server preview")
    return {
        "baseSha256":sha(worker),
        "assetSha256":{CITY.decode():sha(result),PANEL.decode():sha(drawer)},
        "allOtherAssetsByteEqual":True,
        "wholeWorkerRollbackByteEqual":True,
        "serverPreviewIncluded":False,
        "releaseCandidate":False
    }


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("r134_worker",type=Path)
    parser.add_argument("--source-root",type=Path,default=Path(__file__).resolve().parent.parent)
    args=parser.parse_args()
    print(json.dumps(preflight(args.r134_worker.read_bytes(),args.source_root),sort_keys=True))
