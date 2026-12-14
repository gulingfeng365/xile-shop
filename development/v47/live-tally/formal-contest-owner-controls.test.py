import sqlite3, json
from pathlib import Path
db=sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE xile_chamber_ballot_seal(contest_id TEXT PRIMARY KEY);
CREATE TABLE xile_presidential_ballot_pin(contest_id TEXT PRIMARY KEY, owner_uid TEXT);
CREATE TABLE xile_chamber_ballot_receipt(contest_id TEXT, payload TEXT);
CREATE TABLE xile_presidential_receipt(contest_id TEXT, payload TEXT);
INSERT INTO xile_chamber_ballot_seal VALUES('chamber');
INSERT INTO xile_presidential_ballot_pin VALUES('president','site-owner');
INSERT INTO xile_chamber_ballot_receipt VALUES ('chamber','old vote');
INSERT INTO xile_presidential_receipt VALUES ('president','old vote');
""")
db.executescript((Path(__file__).with_name('formal-contest-owner-controls.sql')).read_text())
def insert(kind,id,rev,action,owner='site-owner',nonce=None):
 db.execute('INSERT INTO xile_formal_contest_owner_action VALUES (?,?,?,?,?,?,?)',(kind,id,rev,action,owner,nonce or f'{kind}-{rev}',1))
def rejected(fn,why):
 try:fn()
 except sqlite3.IntegrityError as e:
  assert why in str(e),(why,str(e))
 else:raise AssertionError(f'expected {why}')
rejected(lambda:insert('presidential','president',1,'cancel','other'),'formal_owner_missing_contest')
rejected(lambda:insert('parliamentary','unknown',1,'delete'),'formal_owner_missing_contest')
insert('parliamentary','chamber',1,'cancel')
insert('presidential','president',1,'delete')
rejected(lambda:db.execute("INSERT INTO xile_chamber_ballot_receipt VALUES ('chamber','late')"),'formal_contest_stopped')
rejected(lambda:db.execute("INSERT INTO xile_presidential_receipt VALUES ('president','late')"),'formal_contest_stopped')
rejected(lambda:insert('parliamentary','chamber',1,'delete'),'formal_owner_action_stale')
rejected(lambda:insert('parliamentary','chamber',2,'cancel'),'formal_owner_action_stale')
insert('parliamentary','chamber',2,'delete')
rejected(lambda:db.execute("UPDATE xile_formal_contest_owner_action SET action='cancel'"),'formal_owner_action_immutable')
rejected(lambda:db.execute("DELETE FROM xile_formal_contest_owner_action"),'formal_owner_action_immutable')
assert db.execute('SELECT payload FROM xile_chamber_ballot_receipt').fetchall()==[('old vote',)]
assert db.execute('SELECT payload FROM xile_presidential_receipt').fetchall()==[('old vote',)]
print('12 lifecycle SQLite assertions passed')
