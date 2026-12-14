import sqlite3
from datetime import datetime,timezone
from pathlib import Path
db=sqlite3.connect(":memory:")
db.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER NOT NULL CHECK(balance>=0));
CREATE TABLE telecom_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),sim_at TEXT);
CREATE TABLE telecom_sms(id TEXT PRIMARY KEY,request_id TEXT,sender TEXT,recipient TEXT,
 body TEXT,created_at TEXT,UNIQUE(sender,request_id),CHECK(sender<>recipient));
CREATE TABLE telecom_calls(id TEXT PRIMARY KEY,sender TEXT,recipient TEXT,state TEXT,offer TEXT,answer TEXT,expires_at TEXT);
CREATE TABLE wallet_ledger(id TEXT PRIMARY KEY,user_id TEXT,amount INTEGER,kind TEXT,reference_id TEXT,description TEXT,created_at TEXT,UNIQUE(user_id,kind,reference_id));
INSERT INTO users VALUES('a',9),('b',1),('c',1);
INSERT INTO telecom_profiles VALUES('a','now'),('b','now'),('c','now');
""")
root=Path(__file__).parent
db.executescript((root/"prepaid-billing.sql").read_text())
db.executescript((root/"voice-billing.sql").read_text())
T=1800000000000
sdp="v=0\nm=audio "
db.execute("INSERT INTO xile_telecom_topup VALUES('x','a','r',1,'now')")
def utc(ms): return datetime.fromtimestamp(ms/1000,timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
def call(id,state='answered',answer=sdp):
 db.execute("INSERT INTO telecom_calls VALUES(?,?,?,?,?,?,?)",(id,'a','b',state,sdp,answer,utc(T+1800000)))
def pulse(call,user,ms):
 db.execute("INSERT INTO xile_telecom_voice_pulse VALUES(?,?,?,?)",(call,user,ms,utc(ms)))
def reject(fn, code):
 try:
  fn()
  raise AssertionError("expected "+code)
 except sqlite3.IntegrityError as e:
  assert code in str(e),str(e)
def credit():return db.execute("SELECT balance_centi FROM xile_telecom_prepaid WHERE user_id='a'").fetchone()[0]
def bills():return db.execute("SELECT source_id FROM xile_telecom_usage WHERE kind='call' ORDER BY source_id").fetchall()
call('real')
reject(lambda:pulse('real','a',T),'billing_inactive')
db.execute("UPDATE xile_telecom_voice_policy SET enabled=1")
call('ring','ringing')
call('decline','declined')
call('fallback','answered',None)
for id in ['ring','decline','fallback']:
 reject(lambda:pulse(id,'a',T),'not_connected')
reject(lambda:pulse('real','c',T),'not_connected')
pulse('real','a',T)
assert bills()==[]
pulse('real','b',T+1)
assert bills()==[('real:1',)] and credit()==70
pulse('real','b',T+1)
assert credit()==70
for n in range(1,7):
 pulse('real','a',T+n*10000)
 pulse('real','b',T+n*10000+1)
assert bills()==[('real:1',),('real:2',)] and credit()==40
pulse('real','a',T+600000)
pulse('real','b',T+600001)
assert bills()==[('real:1',),('real:2',)] and credit()==40
assert db.execute("SELECT connected_ms FROM xile_telecom_voice_meter WHERE call_id='real'").fetchone()[0]==60000
db.execute("UPDATE telecom_calls SET state='ended' WHERE id='real'")
reject(lambda:pulse('real','a',T+600010),'not_connected')
call('empty');db.execute("UPDATE xile_telecom_voice_policy SET centi_per_minute=50")
pulse('empty','a',T)
reject(lambda:pulse('empty','b',T+1),'prepaid_insufficient')
assert bills()==[('real:1',),('real:2',)] and credit()==40
assert db.execute("SELECT count(*) FROM xile_telecom_voice_meter WHERE call_id='empty'").fetchone()[0]==0
assert db.execute("SELECT count(*) FROM xile_telecom_voice_pulse").fetchone()[0]==0
print("PASS: dark, ringing, declined, non-member, no-audio, one-side, replay and offline gap never debit; exact minute billing; absent funds roll back")
