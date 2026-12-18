from pathlib import Path
import argparse
import sqlite3

p=argparse.ArgumentParser()
p.add_argument('--synthetic-files', nargs=2, help='test harness inline exact DDL and SQL only')
a=p.parse_args()
root=Path(__file__).resolve().parents[2] if not a.synthetic_files else None
ddl,sql=a.synthetic_files or (
    '\n'.join((root / path).read_text() for path in (
        'database/schema.sql','database/migrations/youdan-bank.sql',
        'database/migrations/youdan-credit.sql','database/migrations/youdan-debit-checkout.sql')),
    Path(__file__).with_name('r119-retail-gross-budget.sql').read_text(),
)
db=sqlite3.connect(':memory:')
db.executescript(ddl)
bounds=('2026-12-11T06:00:00.000Z','2026-12-18T06:00:00.000Z')

try:
    db.execute(sql,(*bounds,3)).fetchall()
except sqlite3.OperationalError as e:
    assert 'no such index: retail_report_orders_created_id' in str(e),e
else:
    raise AssertionError('unsafe date index fallback')

# Never added outside this in-memory fixture.
db.execute('CREATE INDEX retail_report_orders_created_id ON orders(created_at,id)')
start,end=bounds
def order(id,at=start,with_receipt=True):
    db.execute('INSERT INTO orders VALUES(?,?,?,?,?)',(id,'owner','request-'+id,8,at))
    if with_receipt:
        db.execute('INSERT INTO wallet_ledger VALUES(?,?,?,?,?,?,?)',
            ('receipt-'+id,'owner',-8,'purchase',id,'synthetic',at))
        db.execute('INSERT INTO order_items VALUES(?,?,?,?,?,?,?)',
            ('item-'+id,id,'sku','synthetic',4,2,8))
db.execute('INSERT INTO users VALUES(?,?,?,?,?,?)',('owner','owner','none','none',1000,start))
for i in range(128):
    order('old'+str(i),'2026-12-10T06:00:00.000Z')
order('a')
order('b')
order('exclusive-upper',end)
db.set_authorizer(lambda code,*args: sqlite3.SQLITE_OK if code in (
    sqlite3.SQLITE_SELECT,sqlite3.SQLITE_READ,sqlite3.SQLITE_FUNCTION) else sqlite3.SQLITE_DENY)
plan=[r[3] for r in db.execute('EXPLAIN QUERY PLAN '+sql,(*bounds,3))]
assert any('retail_report_orders_created_id' in p and 'created_at>' in p for p in plan),plan
assert not any(p in ('SCAN orders','SCAN w','SCAN c','SCAN d','SCAN i') for p in plan),plan
ok=(0,'ok',None,None,None,None)
over=(0,'over-budget',None,None,None,None)
assert db.execute(sql,(*bounds,3)).fetchall()==[ok,(1,None,'sku',2,4,16)]
assert db.execute(sql,(*bounds,2)).fetchall()==[ok,(1,None,'sku',2,4,16)]
assert db.execute(sql,(*bounds,1)).fetchall()==[over]
assert db.execute(sql,('2026-11-01T06:00:00.000Z','2026-11-08T06:00:00.000Z',1)).fetchall()==[ok]
db.set_authorizer(None)
order('missing-receipt',with_receipt=False)
assert db.execute(sql,(*bounds,2)).fetchall()==[over]
print('6 SQL checks: missing index, time/index plan, normal, exactly budget, whole overflow, empty/unmatched; no report writes')
