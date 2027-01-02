#!/usr/bin/env python3
"""Static schema-only review. Never connects to D1; zero row fixture, no game/runtime."""
import hashlib, json, pathlib, sqlite3, subprocess, sys
if len(sys.argv) not in (4, 5):
    raise SystemExit("usage: fixture.py EVIDENCE.json EXACT_GATE.sql EXACT_GRANT.mjs [EXACT_RELEVANT_SCHEMA.json]")
evidence_path, gate_path, grant_path = map(pathlib.Path, sys.argv[1:4])
ev = json.loads(evidence_path.read_text())
sha = lambda b: hashlib.sha256(b).hexdigest()
gate = gate_path.read_bytes()
grant_source = grant_path.read_bytes()
pins = ev["sourcePins"]
assert sha(gate) == pins["gate"]["sha256"]
assert sha(grant_source) == pins["grant"]["sha256"]
# Exact reviewed source is a module containing inert proposedSchema strings.
# No writer, provider or game is imported/mounted; only the text array is read.
grant = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e",
     "import {pathToFileURL} from 'node:url';const m=await import(pathToFileURL(process.argv[1]).href);if(m.originalStationMapGrantProviderReady()!==false||m.createOriginalStationMapGrantOwner()!==null)throw Error('not dormant');process.stdout.write(JSON.stringify(m.proposedSchema));",
     str(grant_path.resolve())], text=True))
assert [sha(s.encode()) for s in grant] == pins["grant"]["statementSha256"]
combined = "\n".join([gate.decode(), *(s+";\n" for s in grant)])
assert sha(combined.encode()) == pins["combinedReviewBytesSha256"]
rows = ev["originalSelectedSchema"]["rows"]
assert sha(json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode()) == ev["originalSelectedSchema"]["sha256"]
mode="limited11"
expected_old=ev["staticSchemaOnly"]["unchangedSubsetSchemaRows"]
if len(sys.argv)==5:
    rows=json.loads(pathlib.Path(sys.argv[4]).read_text())
    if isinstance(rows,dict): rows=rows["rows"]
    rows=[{"type":r["type"],"name":r["name"],"table":r.get("table",r.get("tbl_name")),"sql":r["sql"]} for r in rows]
    assert sha(json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode())==ev["actualCurrentFullSchemaStructuralReadback"]["originalFourTableRelatedSha256"]
    expected_old=ev["actualCurrentFullSchemaStructuralReadback"]["originalFourTableRelatedCount"]
    assert len(rows)==expected_old and sum(r["type"]=="trigger" for r in rows)==26
    mode="all37Relevant"
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
for row in sorted(rows, key=lambda r: 0 if r["type"] == "table" else 1):
    if row["sql"]: db.execute(row["sql"])
db.commit()
def schema():
    return db.execute("SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name").fetchall()
old = schema()
assert len(old) == expected_old
script = gate.decode()+"\n"+"\n".join(s+";" for s in grant)
db.executescript("BEGIN;\n"+script+"\nCOMMIT;")
created = schema()
added = [r for r in created if r not in old]
assert all(r in created for r in old)
assert {r[1] for r in added if r[3] is not None} == set(ev["staticSchemaOnly"]["authoredObjects"])
assert {r[1] for r in added if r[3] is None} == set(ev["staticSchemaOnly"]["implicitIndexes"])
assert all(db.execute("SELECT COUNT(*) FROM "+t).fetchone()[0]==0 for t in ev["staticSchemaOnly"]["emptyRows"])
assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
# Rollback of unused empty metadata only. Never executes on formal D1.
drops = ["DROP TRIGGER "+r[1] for r in added if r[0]=="trigger"] + ["DROP TABLE "+r[1] for r in added if r[0]=="table"]
db.executescript("BEGIN;\n"+";\n".join(drops)+";\nCOMMIT;")
assert schema()==old
db.executescript("BEGIN;\n"+script+"\nROLLBACK;")
assert schema()==old
db.executescript("BEGIN;\n"+script+"\nCOMMIT;")
created=schema()
try:
    db.executescript("BEGIN;\n"+script+"\nCOMMIT;")
    raise AssertionError("duplicate Stage A should not succeed")
except sqlite3.OperationalError:
    db.rollback()
assert schema()==created
print(json.dumps({"sqliteVersion":sqlite3.sqlite_version,"schemaOnly":True,"authored":8,"implicitIndexes":1,"emptyTables":2,"compiledScope":mode,"compiledOldSchemaEqual":True,"wholeDatabaseEqualityClaimed":False,"foreignKeyCheckEmpty":True,"emptyRollbackExact":True,"transactionRollbackExact":True,"duplicateRejected":True,"production":False}))
