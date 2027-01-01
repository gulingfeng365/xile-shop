"""Native SQLite read-query budget fixture, NOT D1 rows_read or production.
Use exact queue/index schema; synthetic rows only, no writer trigger claims."""
from pathlib import Path
import sqlite3, json, math, statistics, time, re
ROOT=Path(__file__).resolve().parent
DUE="SELECT * FROM world63_pop_activity_queue_slot_v1 INDEXED BY world63_pop_activity_queue_due_v1 WHERE job_id=? AND status='ready' AND due_world_ms<=? ORDER BY due_world_ms,state_id LIMIT ?"
GLOBAL="SELECT job_id,state_id,due_world_ms FROM world63_pop_activity_queue_slot_v1 INDEXED BY world63_pop_activity_queue_global_due_v1 WHERE status='ready' AND due_world_ms<=? AND (due_world_ms,job_id,state_id)>(?,?,?) ORDER BY due_world_ms,job_id,state_id LIMIT ?"
CLAIMED="SELECT state_id FROM world63_pop_activity_queue_slot_v1 INDEXED BY world63_pop_activity_queue_due_v1 WHERE job_id=? AND status='claimed' LIMIT 1"
BUDGET="SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1 WHERE job_id=? AND real_hour=?"
JOB="SELECT job_id,scope_digest,origin_district,issued_real_ms,expires_real_ms,json_extract(manifest_json,'$.epochId') epochId,json_extract(manifest_json,'$.epochAt') epochAt FROM world63_pop_activity_queue_job_v1 j WHERE job_id=?1 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=j.job_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 s INDEXED BY world63_pop_activity_queue_due_v1 WHERE s.job_id=j.job_id AND s.status='claimed' LIMIT 1) AND (SELECT COUNT(*) FROM world63_pop_activity_queue_claim_v1 c INDEXED BY world63_pop_activity_queue_hour_v1 WHERE c.job_id=j.job_id AND c.real_hour=?2)<j.max_claims_hour"
# Guard against accidentally benchmarking a different query than actual JS.
assert DUE in (ROOT/'world63-pop-activity-incremental-queue.mjs').read_text()
actual=(ROOT/'world63-pop-activity-incremental-directory.mjs').read_text()
assert GLOBAL in actual and JOB in actual
def card(n):
    db=sqlite3.connect(':memory:');db.execute('PRAGMA foreign_keys=OFF')
    for file in ('world63-pop-activity-incremental-candidate.sql','world63-pop-activity-incremental-directory-candidate.sql'):
        buf=''
        for line in (ROOT/file).read_text().splitlines(True):
            if line.lstrip().startswith('--'):continue
            buf+=line
            if sqlite3.complete_statement(buf):
                if re.match(r'^\s*CREATE (TABLE|(?:UNIQUE )?INDEX) ',buf):db.executescript(buf)
                buf=''
    db.execute('CREATE TABLE world63_pop_activity_revocation_v1(activity_approval_id TEXT PRIMARY KEY,revocation_receipt TEXT,revoked_at INTEGER)')
    # Read-only budget fixture: exact table/index shapes, not registered real jobs.
    base=1111111110000;now=1800000000000;hour=now//3600000;nj=math.ceil(n/24)
    def jid(i):return f'fixture-job-{i:06d}'
    jobs=[];slots=[];claims=[]
    for k in range(nj):
        c=min(24,n-k*24);j=jid(k)
        jobs.append((j,format(k+1,'064x'),json.dumps({'epochId':'fixture','epochAt':base}),f'district-{k%296:03d}','fixture-init',format(k+2,'064x'),c,c*512,base-7200000,base+72000000,now-3600000,now+3600000,240))
    for x in range(n):
        j=jid(x//24);state=format(x+1,'064x');rid=format(x+100000,'064x');due=base+(x%47)*1000
        status='complete' if x%23==0 else 'claimed' if x%113==0 else 'ready'
        slot=(j,state,rid,'a'*64,1+x*512,(x+1)*512,2,'b'*64,due-7200000,4,due-7200000,1,due-7200000,None if status=='complete' else due,status,'c'*64 if status=='claimed' else None)
        slots.append(slot)
    for k in range(nj):
        for i in range(18):
            j=jid(k);state=format(k*24+1,'064x');rid=format(k*24+100000,'064x')
            claims.append((format(k*18+i+1,'064x'),format(k+1,'064x'),j,state,rid,1,'b'*64,base-STEP,base,4,base,1,base,now,hour))
    db.executemany('INSERT INTO world63_pop_activity_queue_job_v1 VALUES('+','.join('?'*13)+')',jobs)
    db.executemany('INSERT INTO world63_pop_activity_queue_slot_v1 VALUES('+','.join('?'*16)+')',slots)
    db.executemany('INSERT INTO world63_pop_activity_queue_claim_v1 VALUES('+','.join('?'*15)+')',claims);db.commit()
    def measure(sql,args):
        plan=[x[3] for x in db.execute('EXPLAIN QUERY PLAN '+sql,args)]
        count=0
        def counter():
            nonlocal count
            count+=1
            return 0
        db.set_progress_handler(counter,1);rows=db.execute(sql,args).fetchall();db.set_progress_handler(None,0)
        times=[]
        for _ in range(75):
            t=time.perf_counter_ns();db.execute(sql,args).fetchall();times.append((time.perf_counter_ns()-t)/1e6)
        return {'plan':plan,'nativeVmSteps':count,'resultRows':len(rows),'hotStatementWallP50Ms':round(statistics.median(times),5),'hotStatementWallP95Ms':round(sorted(times)[int(.95*len(times))-1],5)}
    t=base+46000;j=jid(nj//2);eligible=next(jid(i) for i in range(nj) if db.execute(JOB,(jid(i),hour)).fetchone())
    # Offset only chooses a synthetic benchmark cursor, never part of tested production window query.
    ready=db.execute("SELECT COUNT(*) FROM world63_pop_activity_queue_slot_v1 WHERE status='ready' AND due_world_ms<=?",(t,)).fetchone()[0]
    tail=db.execute("SELECT due_world_ms,job_id,state_id FROM world63_pop_activity_queue_slot_v1 WHERE status='ready' AND due_world_ms<=? ORDER BY due_world_ms,job_id,state_id LIMIT 1 OFFSET ?",(t,ready*9//10)).fetchone()
    out={'partitionRows':n,'jobRows':nj,'syntheticClaimRows':len(claims),'readyRows':ready,'perJobDue3':measure(DUE,(j,t,3)),'claimedLookup':measure(CLAIMED,(j,)),'hourBudget18':measure(BUDGET,(j,hour)),
         'globalHead64':measure(GLOBAL,(t,-1,'','',64)),'global90PercentCursor64':measure(GLOBAL,(t,*tail,64)),'jobHintPKAndBudget':measure(JOB,(j,hour)),'eligibleJobHintPKAndBudget':measure(JOB,(eligible,hour))}
    for col in ('world_version','processed_world_ms','clock_revision','clock_world_ms'):
        out['head_'+col]=measure('SELECT '+col+' n FROM world63_pop_activity_queue_slot_v1 WHERE job_id=? ORDER BY '+col+' DESC LIMIT 1',(j,))
    out['requiredAt1_5xPartitionTicksPerHour']=n*1.5/2;out['idealFull3WaveEventsPerHour']=math.ceil(n*1.5/6)
    db.close();return out
STEP=7200000
print(json.dumps({'nativeSQLiteActualReadQueryFixture':True,'sourceOnly':True,'NOTD1RowsRead':True,'syntheticSourceOnly':True,'cards':[card(1322),card(math.ceil(25000000/512))]},ensure_ascii=False,indent=2))
