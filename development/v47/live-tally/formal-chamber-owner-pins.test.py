import sqlite3
from pathlib import Path
db=sqlite3.connect(":memory:")
db.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE xile_chamber_contest(contest_id TEXT PRIMARY KEY,tier TEXT);
CREATE TABLE xile_chamber_release_pin(contest_id TEXT,kind TEXT,digest TEXT,PRIMARY KEY(contest_id,kind));
CREATE TABLE xile_federal_owner_review_v1(owner_uid TEXT,subject TEXT,subject_digest TEXT,revision INTEGER,decision TEXT);
INSERT INTO xile_chamber_contest VALUES ('governed','federal'),('legacy','federal'),('local','city');
""")
db.executescript(Path(__file__).with_name('formal-chamber-owner-pins.sql').read_text())
def deny(fn,code):
 try:fn()
 except sqlite3.IntegrityError as e: assert code in str(e),str(e)
 else:raise AssertionError('missing '+code)
d='1'*64;e='2'*64;s='3'*64
mode=lambda id:db.execute("INSERT INTO xile_chamber_owner_release_mode VALUES(?, 'owner', 'authenticated-site-owner/v1')",(id,))
approve=lambda subject,d,ver,action:db.execute("INSERT INTO xile_federal_owner_review_v1 VALUES('owner',?,?,?,?)",(subject,d,ver,action))
ev=lambda kind,digest,version:db.execute("INSERT INTO xile_chamber_owner_release_evidence VALUES('governed',?,?,?,?)",(kind,digest,e,version))
pin=lambda c,k,d:db.execute("INSERT INTO xile_chamber_release_pin VALUES(?,?,?)",(c,k,d))
mode('governed')
deny(lambda:mode('local'),'chamber_owner_mode_conflict')
pin('legacy','eligibility',d)
deny(lambda:mode('legacy'),'chamber_owner_mode_conflict')
deny(lambda:pin('governed','eligibility',d),'chamber_owner_release_approval_withdrawn')
approve('voter-eligibility',d,1,'approve')
ev('eligibility',d,1)
deny(lambda:pin('governed','eligibility',s),'chamber_owner_release_approval_withdrawn')
pin('governed','eligibility',d)
approve('candidate-slate',s,1,'approve')
ev('slate',s,1)
approve('candidate-slate',s,2,'return')
deny(lambda:pin('governed','slate',s),'chamber_owner_release_approval_withdrawn')
deny(lambda:db.execute("UPDATE xile_chamber_owner_release_evidence SET review_revision=2"),'chamber_owner_evidence_immutable')
deny(lambda:db.execute("DELETE FROM xile_chamber_owner_release_evidence"),'chamber_owner_evidence_immutable')
assert db.execute('select count(*) from xile_chamber_release_pin').fetchone()==(2,)
print('9 SQLite assertions passed for exact owner approval at release pin writes')
