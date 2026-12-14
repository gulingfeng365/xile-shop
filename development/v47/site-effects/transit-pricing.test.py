"""Run with Python 3: tests existing transit admission plus the isolated fare guard."""
import json
import re
import sqlite3
from pathlib import Path

here=Path(__file__).resolve().parent
world_worker=(here.parents[2]/'site'/'_worker.js').read_text()
admit=re.search(r"const admit=db\.prepare\(`(INSERT INTO xile_transit_ticket[^\x60]+)`\)",world_worker).group(1)
seats=re.search(r"const seats=db\.prepare\(`(INSERT INTO xile_transit_seat[^\x60]+)`\)",world_worker).group(1)
gate=(here/'transit-admission-gate.sql').read_text()
schema=(here/'transit-pricing.sql').read_text()

d=sqlite3.connect(':memory:')
d.execute('PRAGMA foreign_keys=ON')
d.executescript("""
CREATE TABLE clock(now INTEGER NOT NULL);
INSERT INTO clock VALUES(0);
CREATE VIEW xile_world_now AS SELECT now AS world_ms FROM clock;
CREATE TABLE xile_transit_ticket(
 id TEXT PRIMARY KEY,owner TEXT,request_id TEXT,route_json TEXT,origin TEXT,dest TEXT,created_ms INTEGER,
 departure_ms INTEGER,arrival_ms INTEGER,cancelled_ms INTEGER,cancel_id TEXT
);
CREATE TABLE xile_transit_seat(
 ticket TEXT REFERENCES xile_transit_ticket(id),seq INTEGER,service TEXT,departure_ms INTEGER,
 capacity INTEGER,seat INTEGER,released INTEGER DEFAULT 0
);
""")
d.executescript(schema)
tariff=['xile-local','tariff1','r1','a'*64,0,1000,json.dumps({'Y1':15,'S1':10})]
d.execute('INSERT INTO xile_transit_fare_tariff_v1 VALUES(?,?,?,?,?,?,?)',tariff)
fx=['exec','d'*64,'a'*64,'c'*64,'xile-local','transit.fare.multiplier.v1',9000,100,200,30,'operator-revenue-waiver',0,'e'*64]
d.execute('INSERT INTO xile_verified_site_effect_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',fx)

def integrity(sql, args=()):
    try:
        d.execute(sql,args)
    except sqlite3.IntegrityError:
        return
    raise AssertionError('expected rejection: '+sql)

integrity('INSERT OR REPLACE INTO xile_verified_site_effect_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',fx)
integrity('INSERT INTO xile_verified_site_effect_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
          ['exec-other','f'*64,*fx[2:7],199,250,*fx[9:]])
integrity('UPDATE xile_verified_site_effect_v1 SET multiplier_bp=10000')
integrity('DELETE FROM xile_transit_fare_tariff_v1')

r=json.dumps([dict(id='Y1@20000',line='Y1',seats=3,departure=20000),
              dict(id='S1@330000',line='S1',seats=3,departure=330000)])

def reserve(name, at, bp, total, effect, base=25):
    d.execute('UPDATE clock SET now=?',(at,))
    with d:
        row=d.execute(admit+'\n'+gate,(
            name,name,name,r,'bus','nw',20000,340000,at-1,'xile-local','tariff1','r1',base,bp,total,effect
        ))
        d.execute(seats,(name,))
        d.execute("""
        INSERT INTO xile_transit_fare_receipt_v1
        SELECT id,?2,'tariff1','r1',?3,?4,?5,?6,created_ms
        FROM xile_transit_ticket WHERE id=?1
        """,(name,'f'*64,effect,base,bp,total))
    return row.rowcount

assert reserve('before',99,9000,23,'d'*64)==0
assert reserve('base-old',99,10000,25,None)==1
assert reserve('stale',100,10000,25,None)==0
assert reserve('math-tamper',100,9000,22,'d'*64)==0
assert reserve('base-tamper',100,9000,27,'d'*64,30)==0
assert reserve('discount',100,9000,23,'d'*64)==1
assert reserve('expired',200,9000,23,'d'*64)==0
assert reserve('base-new',200,10000,25,None)==1
assert d.execute('SELECT ticket,total_minor FROM xile_transit_fare_receipt_v1 ORDER BY ticket').fetchall()==[
 ('base-new',25),('base-old',25),('discount',23)]
assert d.execute('SELECT count(*) FROM xile_transit_seat').fetchone()==(6,)
assert d.execute("SELECT count(*) FROM xile_transit_ticket WHERE id IN ('before','stale','math-tamper','base-tamper','expired')").fetchone()==(0,)
integrity("UPDATE xile_transit_fare_receipt_v1 SET total_minor=25 WHERE ticket='discount'")
integrity("DELETE FROM xile_transit_fare_receipt_v1 WHERE ticket='discount'")
print('PASS: real transit ticket/seat INSERT with World-clock boundary, stale quote guard, immutable receipts; in-memory SQLite only')
