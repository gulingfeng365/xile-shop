from pathlib import Path
import sqlite3,sys
s=sqlite3.connect(':memory:')
s.executescript("""
CREATE TABLE orders(id TEXT,user_id TEXT,total INTEGER,created_at TEXT);
CREATE TABLE order_items(order_id TEXT,product_id TEXT,unit_price INTEGER,quantity INTEGER,subtotal INTEGER);
CREATE TABLE wallet_ledger(reference_id TEXT,user_id TEXT,kind TEXT,amount INTEGER);
CREATE TABLE bank_debit_purchases(order_id TEXT,user_id TEXT,amount INTEGER);
CREATE TABLE bank_credit_events(event_key TEXT,user_id TEXT,kind TEXT,amount INTEGER);
""")
def order(n,price,sku='r',quantity=1,day='2026-01-01T12:00:00.000Z',subtotal=None):
 s.execute('INSERT INTO orders VALUES(?,?,?,?)',(n,'A',price,day))
 s.execute('INSERT INTO order_items VALUES(?,?,?,?,?)',(n,sku,price//quantity,quantity,price if subtotal is None else subtotal))
def wallet(n,price,who='A'):
 s.execute('INSERT INTO wallet_ledger VALUES(?,?,?,?)',(n,who,'purchase',-price))
def debit(n,price):
 s.execute('INSERT INTO bank_debit_purchases VALUES(?,?,?)',(n,'A',price))
def credit(n,price):
 s.execute('INSERT INTO bank_credit_events VALUES(?,?,?,?)',(n,'A','purchase',price))
order('w',12,quantity=2);wallet('w',12)
order('d',60);debit('d',60)
order('c',28,'s',2);credit('c',28)
order('multi',30);wallet('multi',30);credit('multi',30)
order('repeat',30);wallet('repeat',30);wallet('repeat',30)
order('mismatch',30);wallet('mismatch',29)
order('missing',30);wallet('missing',30,'OTHER')
order('linewrong',30,subtotal=31);wallet('linewrong',30)
order('late',20,day='2026-01-02T00:00:00.000Z');wallet('late',20)
order('early',20,day='2025-12-31T23:59:59.999Z');wallet('early',20)
s.set_authorizer(lambda action,*args: sqlite3.SQLITE_OK if action in (sqlite3.SQLITE_SELECT,sqlite3.SQLITE_READ,sqlite3.SQLITE_FUNCTION) else sqlite3.SQLITE_DENY)
expected=[('r',2,3,72),('s',1,2,28)]
got=s.execute(Path(__file__).with_suffix('.sql').read_text(),{'from_iso':'2026-01-01T00:00:00.000Z','until_iso':'2026-01-02T00:00:00.000Z'}).fetchall()
assert got==expected,got
print('read-only SQL fixture: 3 admitted, 7 excluded; exact totals; 0 writes')
