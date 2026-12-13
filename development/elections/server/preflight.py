"""Local, no-network, in-memory review of a *proposed* player-only contest.

No D1 credentials, account DB reads, SQL export, publication or vote writes.
Only a designated operator with an approved eligibility snapshot may ever use
real identifiers. This verifies shape and freeze consistency, not eligibility.
"""
import hashlib, json, re, sqlite3, sys, unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

MIGRATION = Path(__file__).with_name('schema.sql').read_bytes()
UID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}')
IDENT = re.compile(r'[a-zA-Z0-9_-]{1,64}')

def check(condition, label):
    if not condition: raise ValueError(label)

def exactly(data, keys):
    check(type(data) is dict and set(data)==set(keys.split()), 'unexpected fields')

def printable(s, cap):
    check(type(s) is str and s.strip()==s and 1<=len(s)<=cap, 'invalid text length or whitespace')
    check(not any(unicodedata.category(c) in {'Cc','Cf','Cs','Zl','Zp'} for c in s),'invisible control in text')
    return unicodedata.normalize('NFKC',s).casefold()

def validate(manifest):
    exactly(manifest,'id title kind opensAt closesAt options roll')
    check(type(manifest['id']) is str and IDENT.fullmatch(manifest['id']), 'invalid contest id')
    check(manifest['kind'] in ('election','referendum'), 'unsupported contest type')
    printable(manifest['title'],150)
    for field in ('opensAt','closesAt'):
        text=manifest[field]
        check(type(text) is str and len(text)==24 and text.endswith('Z'), 'require UTC millisecond ISO with Z')
        dt=datetime.fromisoformat(text)
        check(dt.isoformat(timespec='milliseconds').replace('+00:00','Z')==text, 'unrecognized time format')
    options,roll=manifest['options'],manifest['roll']
    check(type(options) is list and 2<=len(options)<=20, 'require 2–20 options')
    ids=set();labels=set()
    for option in options:
        exactly(option,'id label')
        check(type(option['id']) is str and IDENT.fullmatch(option['id']), 'invalid option id')
        key=option['id'].casefold()
        label=printable(option['label'],100)
        check(key not in ids and label not in labels, 'duplicate option')
        ids.add(key); labels.add(label)
    check(type(roll) is list and len(roll)>0 and all(type(u) is str and UID.fullmatch(u) for u in roll),'require internal account UUIDs')
    check(len(set(roll))==len(roll), 'duplicate account')
    db=sqlite3.connect(':memory:')
    try:
        db.execute('PRAGMA foreign_keys=ON')
        db.executescript(MIGRATION.decode())
        eid=manifest['id']
        with db:
            db.execute('INSERT INTO civic_elections(id,title,kind,opens_at,closes_at) VALUES(?,?,?,?,?)',
                       (eid,manifest['title'],manifest['kind'],manifest['opensAt'],manifest['closesAt']))
            db.executemany('INSERT INTO civic_options(election_id,id,label,position) VALUES(?,?,?,?)',
                           ((eid,o['id'],o['label'],idx) for idx,o in enumerate(options,1)))
            db.executemany('INSERT INTO civic_roll(election_id,user_id) VALUES(?,?)',((eid,u) for u in roll))
            db.execute('INSERT INTO civic_publications(election_id) VALUES(?)',(eid,))
        check(not db.execute('PRAGMA foreign_key_check').fetchall(),'foreign keys')
        check(db.execute('PRAGMA integrity_check').fetchone()[0]=='ok','integrity')
        check(db.execute('SELECT count(*) FROM civic_ballots').fetchone()[0]==0,'unexpected votes')
        check(db.execute('SELECT count(*) FROM civic_receipts').fetchone()[0]==0,'unexpected receipts')
        normalized=json.dumps({**manifest,'roll':sorted(roll)},sort_keys=True,separators=(',',':')).encode()
        return {'mode':'memory-only; no publication','schemaSha256':hashlib.sha256(MIGRATION).hexdigest(),
                'manifestSha256':hashlib.sha256(normalized).hexdigest(),'options':len(options),'registered':len(roll)}
    finally:
        db.close()

def selftest():
    def future(h):
        return (datetime.now(timezone.utc)+timedelta(hours=h)).isoformat(timespec='milliseconds').replace('+00:00','Z')
    sample={'id':'offline','kind':'election','title':'离线校验','opensAt':future(24),'closesAt':future(48),
            'options':[{'id':'A','label':'甲'},{'id':'B','label':'乙'}],
            'roll':[f'00000000-0000-4000-b000-{i:012d}' for i in range(4)]}
    first=validate(sample)
    check(first['registered']==4 and first['options']==2 and first==validate({**sample,'roll':sample['roll'][::-1]}),'expected valid manifest')
    bad=[{'opensAt':future(-1)},{'closesAt':sample['opensAt']},{'kind':'binding_law'},
         {'roll':sample['roll'][:1]*2},{'roll':['NPC-001']},{'roll':['100003']},{'roll':[]},
         {'title':'\u202eA'},{'options':[{'id':'A','label':'X'},{'id':'B','label':'Ｘ'}]},
         {'options':sample['options'][:1]},{'weight':1.25}]
    for change in bad:
        try: validate({**sample,**change})
        except (ValueError,sqlite3.Error): continue
        raise AssertionError('invalid manifest accepted')
    return {'mode':'offline fixtures only','valid':2,'rejected':len(bad),'network':False}

def unique_fields(pairs):
    obj=dict(pairs)
    check(len(obj)==len(pairs),'duplicate field names')
    return obj

if __name__=='__main__':
    try:
        if sys.argv[1:]==['--self-test']: report=selftest()
        elif not sys.argv[1:]: report=validate(json.load(sys.stdin,object_pairs_hook=unique_fields))
        else: raise ValueError('bad invocation')
        print(json.dumps(report,ensure_ascii=False))
    except (ValueError,sqlite3.Error,TypeError,OverflowError) as error:
        # No identifiers, content, or payload details in operator logs.
        print('Rejected local proposal: check UTC window, text, roster and ordered options.',file=sys.stderr)
        sys.exit(2)
