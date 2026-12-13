"""Deterministic single-millisecond probes; actual worker SQL, in-memory SQLite only.
This supplements, not replaces, the separate real-time workerd/D1 integration run.
"""
from pathlib import Path
from datetime import datetime, timedelta, timezone
import hashlib, json, re, sqlite3

root = Path(__file__).resolve().parent
sql = (root / 'schema.sql').read_text()
worker = (root / 'elections.js').read_text()
clock_sql = re.search(r'const timeSQL = "([^"]+)";', worker)[1]

def statement(name):
    value = re.search(r'const ' + name + r' = `([^`]+)`;', worker)[1]
    result = value.replace('${timeSQL}', clock_sql)
    assert '${' not in result, 'Unexpected SQL interpolation'
    return result

# Synthetic 1.000 s poll crosses the New Year and uses millisecond precision.
start = datetime(2028,12,31,23,59,59,875000,tzinfo=timezone.utc)
def instant(ms):
    return (start + timedelta(milliseconds=ms)).isoformat(timespec='milliseconds').replace('+00:00','Z')

def check():
    db = sqlite3.connect(':memory:')
    db.execute('PRAGMA foreign_keys=ON')
    db.executescript(sql)
    now = instant(-5000)
    # Override only the 2-argument now function. Real SQLite validates all dates.
    def fake_now(fmt, arg):
        if arg!='now' or fmt!='%Y-%m-%dT%H:%M:%fZ':
            raise ValueError('Clock changed unexpectedly')
        return now
    db.create_function('strftime',2,fake_now)
    db.row_factory=sqlite3.Row
    db.execute('INSERT INTO civic_elections VALUES(?,?,?,?,?)',('edge','时限边界','referendum',instant(0),instant(1000)))
    db.executemany('INSERT INTO civic_options VALUES(?,?,?,?)',[('edge','yes','赞成',1),('edge','no','反对',2)])
    db.executemany('INSERT INTO civic_roll VALUES(?,?)',[('edge',f'user{i}') for i in range(6)])
    db.execute('INSERT INTO civic_publications(election_id) VALUES(?)',('edge',))
    db.commit()
    probes=[]
    for i, (ms,accepted) in enumerate([(-1,False),(0,True),(999,True),(1000,False),(1001,False)]):
        now=instant(ms)
        uid=f'user{i}'
        # Choosing alternating options avoids identical test votes counting as a single vote.
        params=('edge',uid,hashlib.sha256(uid.encode()).hexdigest(),['yes','no'][i%2])
        written=db.execute(statement('castSQL'),params).fetchone()
        db.commit()
        assert (written is not None) == accepted
        q=db.execute(statement('explainSQL'),('edge',uid,params[3])).fetchone()
        assert bool(q['not_yet'])==(ms<0) and bool(q['ended'])==(ms>=1000)
        assert (q['prior'] is not None)==accepted
        snapshot=db.execute(statement('listSQL'),(uid,)).fetchall()
        assert len(snapshot)==2 and all(row['ts']==now for row in snapshot)
        assert [row['option_votes'] for row in snapshot]==([1,1] if ms>=1000 else [None,None])
        assert all(row['counted']==row['cast_total']==sum(p['accepted'] for p in probes)+accepted for row in snapshot)
        probes.append({'offset_ms':ms,'UTC':now,'accepted':accepted,'released':ms>=1000})
    assert db.execute('PRAGMA foreign_key_check').fetchall()==[]
    assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    db.close()
    return {'scope':'SQLite :memory:, deterministic test clock replacing only strftime(fmt,now); not a production test',
            'sqlite':sqlite3.sqlite_version,'migration':hashlib.sha256(sql.encode()).hexdigest(),
            'module':hashlib.sha256(worker.encode()).hexdigest(),'probes':probes}

if __name__=='__main__': print(json.dumps(check(),indent=2))
