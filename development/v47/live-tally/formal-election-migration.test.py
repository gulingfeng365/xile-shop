import sqlite3,hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parent
LIVE=ROOT
ORDER=('schema','certification-persistence','referendum-publication-persistence','referendum-revocation-barrier',
'npc-v2-private-ballots','referendum-entropy','npc-v2-snapshot-authority','npc-v2-count-runner','official-c38-player-cast-guard','official-station-read-store')
def schema(db):
 return tuple(db.execute("SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY name"))
def old_rows(db):
 return {table:list(db.execute('SELECT * FROM '+table+' ORDER BY 1,2')) for table in ('civic_elections','civic_options','civic_roll','civic_publications','civic_ballots','civic_receipts')}
def one():
 db=sqlite3.connect(':memory:')
 db.execute('PRAGMA foreign_keys=ON')
 db.executescript((ROOT.parent.parent/'elections/server/schema.sql').read_text())
 db.execute("INSERT INTO civic_elections VALUES('qa-existing','原有场次','referendum','2099-12-12T12:00:00.000Z','2099-12-13T12:00:00.000Z')")
 db.executemany("INSERT INTO civic_options VALUES('qa-existing',?,?,?)",[('yes','赞成',1),('no','反对',2)])
 db.execute("INSERT INTO civic_roll VALUES('qa-existing','SYNTHETIC-ONLY')")
 db.execute("INSERT INTO civic_publications(election_id) VALUES('qa-existing')")
 db.commit()
 return db
def objects(entries):return {x[1]:x for x in entries}
db=one()
legacy=objects(schema(db));baseline=old_rows(db)
modules={n:(LIVE/(n+'.sql')).read_bytes() for n in ORDER}
for _ in range(2):
 for n in ORDER:db.executescript(modules[n].decode())
 tree=objects(schema(db))
 assert all(tree[k]==v for k,v in legacy.items())
 assert old_rows(db)==baseline
 assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
 assert not list(db.execute('PRAGMA foreign_key_check'))
 assert db.execute("SELECT COUNT(*) FROM xile_new_referendum").fetchone()==(0,)
 assert db.execute("SELECT COUNT(*) FROM xile_npc_v2_count_gate").fetchone()==(1,)
 assert len([k for k in tree if k.startswith('xile_c38_civic_')])==2
 if _==0:first=tree
 else:assert first==tree,'non-idempotent schema'
print(json.dumps({'migrationParts':len(ORDER),'newSqlObjects':len(first)-len(legacy),'preexistingObjectsUnchanged':len(legacy),
  'passCount':2,'newContestCount':0,'fixtureRowsUnchanged':True,'modules':{n:hashlib.sha256(b).hexdigest() for n,b in modules.items()}},sort_keys=True))
