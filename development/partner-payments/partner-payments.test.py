from pathlib import Path
SQL=Path(__file__).with_name('partner-payments.sql').read_text()

import sqlite3
d=sqlite3.connect(':memory:')
d.executescript("""
CREATE TABLE users(id TEXT PRIMARY KEY,balance INT NOT NULL);
CREATE TABLE xile_partner_deposit_balances_v1(owner TEXT,bank_id TEXT,balance INT, PRIMARY KEY(owner,bank_id));
CREATE TABLE xile_partner_game_card_admin_v1(seq INT,target_uid TEXT,bank_id TEXT,kind TEXT,action TEXT,created_at TEXT);
CREATE TABLE xile_partner_self_credit_v1(user_id TEXT,bank_id TEXT,issued_at TEXT);
CREATE TABLE xile_partner_game_bank_opening_v1(user_id TEXT,bank_id TEXT);
CREATE TABLE xile_active_game_debit_card_by_bank_v2(user_id TEXT,bank_id TEXT);
CREATE TABLE orders(id TEXT PRIMARY KEY,user_id TEXT,request_id TEXT,total INTEGER NOT NULL,created_at TEXT,UNIQUE(user_id,request_id));
INSERT INTO users VALUES('u',1000),('v',1000);
INSERT INTO xile_partner_game_bank_opening_v1 VALUES('u','wangxian'),('u','xueyang'),('v','wangxian');
INSERT INTO xile_partner_deposit_balances_v1 VALUES('u','wangxian',200),('u','xueyang',0),('v','wangxian',10000);
INSERT INTO xile_partner_self_credit_v1 VALUES('u','wangxian','2026-01-01T00:00:00.000Z'),('u','xueyang','2026-01-01T00:00:00.000Z');
INSERT INTO xile_active_game_debit_card_by_bank_v2 VALUES('u','wangxian'),('u','xueyang');
""")
d.executescript(SQL)
def row(b='wangxian'):
 return d.execute("SELECT balance,debt,reserve,credit_limit FROM xile_partner_credit_state_v1 WHERE user_id='u' AND bank_id=?",(b,)).fetchone()
def pay(k,amount,bank='wangxian',id=None):
 id=id or k+str(amount)+bank
 d.execute("INSERT INTO xile_partner_payment_receipts_v1 VALUES('u',?,?,?,?,?,'fp',strftime('%Y-%m-%dT%H:%M:%fZ','now'))",(id,bank,k,amount,None if k=='repay' else id))
def reject(k,amount,expected,bank='wangxian'):
 try: pay(k,amount,bank)
 except sqlite3.IntegrityError as e: assert expected in str(e),str(e)
 else: raise AssertionError('not rejected')
assert row()==(200,0,0,40) and row('xueyang')==(0,0,0,0)
reject('credit',10,'partner-payment-credit')
assert row()==(200,0,0,40)
d.execute("INSERT INTO xile_partner_credit_reserve_v1 VALUES('wangxian',50),('xueyang',50)")
reject('credit',1,'partner-payment-limit','xueyang')
pay('credit',20)
assert row()==(200,20,30,40)
pay('debit',170)
assert row()==(30,20,30,40)  # intra-week actual balance not allowance
d.execute("UPDATE xile_partner_deposit_delta_v1 SET changed_at='2026-01-02T00:00:00.000Z'")
assert row()==(30,20,30,6)
reject('credit',1,'partner-payment-limit')
d.execute("INSERT INTO xile_partner_game_card_admin_v1 VALUES(1,'u','wangxian','bank','revoke','2026-01-01T00:00:00.000Z'),(2,'u','wangxian','credit','revoke','2026-01-01T00:00:00.000Z')")
reject('debit',1,'partner-payment-card')
pay('repay',15)
assert row()==(30,5,45,0)
assert d.execute("SELECT balance FROM users WHERE id='u'").fetchone()==(985,)
try: pay('repay',15)
except sqlite3.IntegrityError: pass
assert d.execute("SELECT balance FROM users WHERE id='u'").fetchone()==(985,)
d.commit()
try:
 with d:
  pay('repay',5)
  d.execute("INSERT INTO orders VALUES('o','u','k',NULL,'z')")
except sqlite3.IntegrityError: pass
assert row()==(30,5,45,0)
print('PASS SQLite issuer isolation; unfunded deny; deposit-only quota; weekly balance anchor; purchase and repayments; revoke retains debt and repay; batch rollback')
