import sqlite3
from pathlib import Path

db=sqlite3.connect(":memory:")
db.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER NOT NULL CHECK(balance>=0));
CREATE TABLE telecom_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),sim_at TEXT);
CREATE TABLE telecom_sms(id TEXT PRIMARY KEY,request_id TEXT,sender TEXT,recipient TEXT,
 body TEXT,created_at TEXT,UNIQUE(sender,request_id),CHECK(sender<>recipient));
CREATE TABLE wallet_ledger(id TEXT PRIMARY KEY,user_id TEXT,amount INTEGER,kind TEXT CHECK(kind IN('welcome','purchase')),
 reference_id TEXT,description TEXT,created_at TEXT,UNIQUE(user_id,kind,reference_id));
INSERT INTO users VALUES('a',3),('b',1);
INSERT INTO telecom_profiles VALUES('a','now'),('b',NULL);
INSERT INTO telecom_sms VALUES('historical','history','a','b','hello','now');
""")
sql=Path(__file__).with_name("prepaid-billing.sql").read_text()
db.executescript(sql)
def count(table): return db.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
def credit(): return db.execute("SELECT balance_centi FROM xile_telecom_prepaid WHERE user_id='a'").fetchone()[0]
def coins(): return db.execute("SELECT balance FROM users WHERE id='a'").fetchone()[0]
def reject(sql,code):
 try:
  db.execute(sql)
  raise AssertionError("Unexpected success")
 except sqlite3.IntegrityError as e:
  assert code in str(e),str(e)

# No backfill or live fee while switch is off.
assert count('xile_telecom_usage')==0
db.execute("INSERT INTO telecom_sms VALUES('inactive','inactive','a','b','hello','now')")
assert count('xile_telecom_usage')==0

# Transfer wallet funds once, never charge bad or replayed receipts.
reject("INSERT INTO xile_telecom_topup VALUES('u','b','req',1,'now')",'telecom_sim_required')
reject("INSERT INTO xile_telecom_topup VALUES('u','a','req',4,'now')",'telecom_wallet_insufficient')
assert (coins(),count('xile_telecom_topup'),count('wallet_ledger'))==(3,0,0)
db.execute("INSERT INTO xile_telecom_topup VALUES('u','a','req',1,'now')")
db.execute("INSERT INTO xile_telecom_topup VALUES('u2','a','req',1,'now') ON CONFLICT(user_id,request_id) DO NOTHING")
assert (coins(),credit(),count('xile_telecom_topup'),count('wallet_ledger'))==(2,100,1,1)

# SMS applies exactly once per successful insertion.
db.execute("UPDATE xile_telecom_billing_policy SET sms_enabled=1")
db.execute("INSERT INTO telecom_sms VALUES('s','s','a','b','okay','now')")
db.execute("INSERT INTO telecom_sms VALUES('s2','s','a','b','okay','now') ON CONFLICT(sender,request_id) DO NOTHING")
assert (credit(),count('telecom_sms'),count('xile_telecom_usage'))==(90,3,1)
reject("INSERT INTO telecom_sms VALUES('same','same','a','a','bad','now')",'CHECK constraint failed')
assert credit()==90
db.execute("UPDATE xile_telecom_billing_policy SET sms_centi=100")
reject("INSERT INTO telecom_sms VALUES('poor','poor','a','b','fail','now')",'telecom_prepaid_insufficient')
assert (credit(),coins(),count('telecom_sms'),count('xile_telecom_usage'))==(90,2,3,1)
print("PASS: historical and pre-switch SMS free; top-up and SMS exact once; funds, SIM, duplicate, failed insert guarded")

# Exercise the exact price-match UPDATE predicate used by the live HTTP Worker.
sql_to_send="INSERT INTO telecom_sms(id,request_id,sender,recipient,body,created_at)\n      SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM telecom_sms WHERE sender=? AND created_at>=?)<10\n      AND EXISTS (SELECT 1 FROM xile_telecom_billing_policy WHERE singleton=1 AND (sms_enabled=0 OR sms_centi=?))\n      ON CONFLICT(sender,request_id) DO NOTHING"
def sending(k,expected):
 db.execute(sql_to_send,(k,k,'a','b','body','now','a','zzzz',expected))
db.execute("UPDATE xile_telecom_billing_policy SET sms_centi=10")
sending('absent',-1)
sending('mismatch',11)
assert credit()==90 and count('xile_telecom_usage')==1
sending('confirmed',10)
sending('confirmed',-1)
assert credit()==80 and count('xile_telecom_usage')==2
db.execute("UPDATE xile_telecom_billing_policy SET sms_centi=11")
sending('stale',10)
assert credit()==80 and count('xile_telecom_usage')==2
print("PASS: exact SMS price accepted; missing, stale, duplicate not charged")