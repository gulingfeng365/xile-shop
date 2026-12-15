from pathlib import Path
import sqlite3
root=Path(__file__).parent
db=sqlite3.connect(":memory:")
db.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER NOT NULL CHECK(balance>=0));
CREATE TABLE telecom_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),sim_at TEXT);
CREATE TABLE mail_restrictions(uid TEXT PRIMARY KEY);
CREATE TABLE telecom_sms(id TEXT PRIMARY KEY,request_id TEXT,sender TEXT,recipient TEXT,
 body TEXT,created_at TEXT,UNIQUE(sender,request_id),CHECK(sender<>recipient));
CREATE TABLE wallet_ledger(id TEXT PRIMARY KEY,user_id TEXT,amount INTEGER,kind TEXT,
 reference_id TEXT,description TEXT,created_at TEXT,UNIQUE(user_id,kind,reference_id));
CREATE TABLE xile_telecom_sim_registry(sim_id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),carrier_id TEXT,phone_number TEXT UNIQUE,
 legacy_routing INTEGER,assigned_at TEXT,active INTEGER,UNIQUE(user_id,carrier_id));
CREATE VIEW xile_telecom_sim_status AS SELECT * FROM xile_telecom_sim_registry;
INSERT INTO users VALUES('a',10),('b',10);
INSERT INTO telecom_profiles VALUES('a','now'),('b','now');
INSERT INTO xile_telecom_sim_registry VALUES('primary','a','federal','G-101',1,'now',1),('h','a','huacheng','G-H-101',0,'now',1),
 ('x','a','xielian','G-X-101',0,'now',1),('bh','b','huacheng','G-H-102',0,'now',1);
""")
db.executescript((root/"prepaid-billing.sql").read_text())
db.executescript((root/"sim-prepaid-billing.sql").read_text())
def post(id,sim,user,request,coins=1):
 db.execute("INSERT INTO xile_telecom_sim_topup VALUES(?,?,?,?,?,'now') ON CONFLICT(user_id,request_id) DO NOTHING",(id,sim,user,request,coins))
def reject(fn,k):
 try:
  fn()
  raise AssertionError("unexpected accepted transfer")
 except sqlite3.IntegrityError as e:
  assert k in str(e),str(e)
db.execute("INSERT INTO xile_telecom_topup VALUES('legacy','a','req',2,'now')")
reject(lambda:post('pre','h','a','new'),'sim_funding_unavailable')
assert db.execute("SELECT count(*) FROM xile_telecom_sim_topup").fetchone()[0]==0
db.execute("UPDATE xile_telecom_sim_funding_policy SET enabled=1")
for id in ('primary','bh'):
 reject(lambda:post('wrong',id,'a','new'),'sim_funding_unavailable')
post('r','h','a','new',3)
post('r2','h','a','new',3)
post('duplicate-other-sim','x','a','new',3)
post('r3','x','a','x1',1)
reject(lambda:post('r4','x','a','x2',5),'wallet_insufficient')
assert db.execute("SELECT balance FROM users WHERE id='a'").fetchone()[0]==4
assert db.execute("SELECT balance_centi FROM xile_telecom_prepaid WHERE user_id='a'").fetchone()[0]==200
assert db.execute("SELECT sim_id,balance_centi FROM xile_telecom_sim_prepaid ORDER BY sim_id").fetchall()==[('h',300),('x',100)]
assert db.execute("SELECT count(*) FROM wallet_ledger").fetchone()[0]==3
db.execute("UPDATE xile_telecom_sim_registry SET active=0 WHERE sim_id='x'")
reject(lambda:post('revoked','x','a','revoked'),'sim_funding_unavailable')
assert db.execute("SELECT balance_centi FROM xile_telecom_sim_prepaid WHERE sim_id='x'").fetchone()[0]==100
print("PASS: default off; same-player SIM funds independent, same-request cross-SIM replay and foreign/legacy/revoked insufficient transfer rejected")

db.executescript((root/"sim-sms.sql").read_text())
def sms(i,request,src='h',dest='bh',fee=10):
 db.execute("INSERT INTO xile_telecom_sim_sms VALUES(?,?,?,?,'b',?,'hi',?,'now') ON CONFLICT(sender_user_id,request_id) DO NOTHING",(i,request,'a',src,dest,fee))
def secondary_credit(id):
 return db.execute("SELECT balance_centi FROM xile_telecom_sim_prepaid WHERE sim_id=?",(id,)).fetchone()[0]
def primary_credit():
 return db.execute("SELECT balance_centi FROM xile_telecom_prepaid WHERE user_id='a'").fetchone()[0]
reject(lambda:sms('off','one'),'sim_sms_consent')
db.execute("UPDATE xile_telecom_sim_sms_policy SET enabled=1")
sms('h1','one')
sms('h2','one')
sms('retry','one','primary')
assert (secondary_credit('h'),secondary_credit('x'),primary_credit())==(290,100,200)
sms('f1','two','primary')
assert (secondary_credit('h'),secondary_credit('x'),primary_credit())==(290,100,190)
reject(lambda:sms('revoked','three','x'),'sim_sms_unavailable')
reject(lambda:sms('wrong','four',fee=11),'sim_sms_consent')
db.execute("INSERT INTO mail_restrictions VALUES('a')")
reject(lambda:sms('restricted','five'),'sim_sms_unavailable')
assert db.execute("SELECT sim_id,charge_centi FROM xile_telecom_sim_usage ORDER BY sim_id").fetchall()==[('h',10),('primary',10)]
assert db.execute("SELECT count(*) FROM xile_telecom_usage").fetchone()[0]==0
assert db.execute("SELECT count(*) FROM telecom_sms").fetchone()[0]==0
print("PASS: fee attaches to explicit active sender SIM only; disabled, repeated, stale price, banned sender and revoked SIM cannot bill")
