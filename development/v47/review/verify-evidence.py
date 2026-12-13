"""Validate reviewed release artifacts; a clean exit never writes to Cloudflare."""
import argparse
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

SHA = re.compile(r"[0-9a-f]{64}\Z")
EXPECTED_GATES = {
    "existing-main-kept", "browser-desktop-mobile", "permissions-and-privacy",
    "database-backup-migration", "rollback", "cost-cap", "current-prod-baseline",
}
OLD = "567b2a41-d544-4ba1-9164-392ca8da3d7c"

def decode(path):
    return json.loads(path.read_text(encoding="utf-8"))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def verified_proof(evidence_root, claim, variant, worker, case_key):
    if not isinstance(claim,dict):
        return False
    name = claim.get("file")
    expected = claim.get("sha256")
    if not isinstance(name,str) or not isinstance(expected,str) or not SHA.fullmatch(expected):
        return False
    source = (evidence_root / name).resolve()
    if not source.is_relative_to(evidence_root) or not source.is_file() or digest(source)!=expected:
        return False
    try:
        evidence=decode(source)
    except (ValueError,OSError):
        return False
    if not isinstance(evidence,dict) or evidence.get("variant")!=variant or evidence.get("worker")!=worker:
        return False
    if case_key not in evidence.get("cases",{}):
        return False
    case=evidence["cases"][case_key]
    return (
        isinstance(case,dict) and case.get("status")=="pass"
        and isinstance(case.get("reviewer"),str) and bool(case["reviewer"].strip())
        and isinstance(case.get("author"),str) and bool(case["author"].strip())
        and case["reviewer"].strip().casefold()!=case["author"].strip().casefold()
        and case.get("authorVerified") is True
        and case.get("mode") in {"isolated-workerd-d1","isolated-browser-workerd-d1","live-readonly-metadata"}
        and isinstance(case.get("assertions"),list) and len(case["assertions"])>=2
        and all(isinstance(a,dict) and a.get("passed") is True and isinstance(a.get("name"),str) and bool(a["name"].strip()) for a in case["assertions"])
        and len({a["name"] for a in case["assertions"]})==len(case["assertions"])
    )

def verify(snapshot, evidence_root, index, ledger, old, new_audit):
    snapshot=snapshot.resolve()
    evidence_root=evidence_root.resolve()
    manifest=decode(snapshot/"release-manifest.json")
    variant=manifest["sha256"]
    archives=list(snapshot.glob("*.zip"))
    if len(archives)!=1 or digest(archives[0])!=variant: raise ValueError("Candidate ZIP integrity mismatch")
    with zipfile.ZipFile(archives[0]) as z:
        if len(z.namelist())!=len(set(z.namelist())) or set(z.namelist())!=set(manifest["manifest"]):
            raise ValueError("Archive member set mismatch")
        for n in z.namelist():
            if n.startswith("/") or ".." in Path(n).parts or hashlib.sha256(z.read(n)).hexdigest()!=manifest["manifest"][n]:
                raise ValueError("Archive member integrity mismatch: "+n)
    worker=manifest["manifest"]["_worker.js"]
    smoke=decode(snapshot/"integrated-smoke.json")
    if smoke.get("worker")!=worker or smoke.get("manifestZip")!=variant:
        raise ValueError("Smoke does not match exact build")
    if set(index.get("workflows",{}))-set(ledger) or set(index.get("gates",{}))-EXPECTED_GATES:
        raise ValueError("Proof index includes unknown IDs")
    passed=[n for n in ledger if verified_proof(evidence_root,index.get("workflows",{}).get(n),variant,worker,n)]
    gates=[n for n in sorted(EXPECTED_GATES) if verified_proof(evidence_root,index.get("gates",{}).get(n),variant,worker,n)]
    if "current-prod-baseline" in gates and (new_audit.get("canonical")!=OLD or new_audit.get("status")!="success" or new_audit.get("noProdWrites") is not True):
        gates.remove("current-prod-baseline")
    enough=len(passed)>=old["all"] and sum(ledger[n]=="player" for n in passed)>=old["player"]
    return {"candidate":variant,"worker":worker,"baseline":old,"candidateListed":len(ledger),
       "verifiedWorkflowCount":len(passed),"workflowsVerified":passed,"workflowsPending":[n for n in ledger if n not in passed],
       "passedGates":gates,"pendingGates":sorted(EXPECTED_GATES-set(gates)),
       "reviewEligible":enough and set(gates)==EXPECTED_GATES,"deployed":False}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("snapshot",type=Path)
    p.add_argument("index",type=Path)
    p.add_argument("metadata",type=Path)
    a=p.parse_args()
    home=Path(__file__).resolve().parents[1]
    old=decode(home/"ledger/workflows.json")
    old=old if isinstance(old,list) else old["workflows"]
    if len({r["id"] for r in old})!=len(old): raise ValueError("Duplicate baseline ID")
    floor={"all":len(old),"player":sum((r.get("audience") or r.get("scope") or ("administrator" if r.get("kind")=="管理" else "player")) in ("player","玩家") for r in old)}
    if floor["all"]<53 or floor["player"]<45: raise ValueError("Baseline below frozen floor")
    rows=[(m[1],"administrator" if "（超管）" in line else "player") for line in (home/"ledger/CANDIDATE-FLOWS.md").read_text().splitlines() if (m:=re.match(r"^\| (N\d{2}) \|",line))]
    if len(rows)!=len(dict(rows)): raise ValueError("Duplicate candidate ID")
    out=verify(a.snapshot,a.index.parent/"proofs",decode(a.index),dict(rows),floor,decode(a.metadata))
    print(json.dumps(out,ensure_ascii=False,indent=2))
    return 0 if out["reviewEligible"] else 2

if __name__=="__main__":
    sys.exit(main())
