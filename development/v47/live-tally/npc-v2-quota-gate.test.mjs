import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHmac} from 'node:crypto';
import {ledger,install,LIMITS,FRESH_MS} from '../../v40/budget/ops/quota-reservations.mjs';
import {checkNpcQuota,planNpcQuota} from './npc-v2-quota-gate.mjs';

const zero=()=>Object.fromEntries(Object.keys(LIMITS).map(k=>[k,0]));
const now=1_800_000_000_000;
function fixture(){
  return {status:{freshness:'fresh',at:now,coveredThrough:now-1_000,observedAt:now-100,
    periodEnd:now+4_000_000,projected:zero(),level:'ok'},now,
    contestId:'synthetic-1',population:25_000_000,part:0,attempt:0,
    ceiling:{...zero(),worker_requests:1,worker_cpu_ms:1_000,d1_rows_read:50_000,
      d1_rows_written:22,d1_storage_bytes:13_000},reserveForOtherWork:zero()};
}

test('500-shard forecast budgets retries but tickets only the current attempt',()=>{
  const request=fixture(),before=structuredClone(request),out=planNpcQuota(request);
  assert.deepEqual(request,before);
  assert.equal(out.admit,true);
  assert.equal(out.shards,500);
  assert.equal(out.maxAttempts,1_000);
  assert.equal(out.expectedRows,50_000);
  assert.equal(out.projected.worker_cpu_ms,1_000_000);
  assert.equal(out.projected.d1_rows_read,50_000_000);
  assert.equal(out.ticket.estimate.worker_cpu_ms,1_000);
  assert.equal(out.ticket.job,'civic2:synthetic-1:0:0');
  assert.equal(out.enabled,undefined);
  assert.ok(Object.isFrozen(out.ticket.estimate));
  assert.deepEqual(planNpcQuota(request),out);
});

test('partial new cohort, bounded retry and unique ticket identities',()=>{
  const r={...fixture(),population:25_000_001,part:500,attempt:1};
  const out=planNpcQuota(r);
  assert.equal(out.expectedRows,1);
  assert.equal(out.maxAttempts,1);
  assert.equal(out.ticket.job,'civic2:synthetic-1:500:1');
  for(const patch of [{attempt:2},{attempt:-1},{part:501},{part:0.1},{contestId:'evil:0:0'},
    {population:24_999_999},{population:100_000_001},{leaseMs:0}]){
    assert.equal(planNpcQuota({...r,...patch}).admit,false);
  }
});

test('denies missing, malformed or stale telemetry, forged future, short lease and unavailable ledger',async()=>{
  const r=fixture();
  for(const patch of [{freshness:'stale'},{level:'pause'},{level:'limit'},{at:now+1},
    {coveredThrough:now-FRESH_MS},{periodEnd:now+90_000},{projected:null},{projected:{}}]){
    assert.equal(planNpcQuota({...r,status:{...r.status,...patch}}).admit,false);
  }
  assert.equal(planNpcQuota({...r,status:{...r.status,periodEnd:now+90_050}}).ticket.ttlMs,49);
  assert.equal((await checkNpcQuota({status(){throw Error('offline');}},r)).reason,'meter-unavailable');
  assert.equal((await checkNpcQuota({status:async()=>null},r)).admit,false);
});

test('no zero-filling missing CPU/storage/budgets; rejects overflow and new unpriced services',()=>{
  const r=fixture();
  for(const patch of [{worker_cpu_ms:null},{worker_cpu_ms:0},{d1_storage_bytes:undefined},
    {worker_requests:0},{r2_reads:1},{do_requests:-1},{do_gb_seconds:1.2},{d1_rows_read:2**52}]){
    assert.equal(planNpcQuota({...r,ceiling:{...r.ceiling,...patch}}).admit,false);
  }
  assert.equal(planNpcQuota({...r,reserveForOtherWork:undefined}).admit,false);
});

test('exact 70/80/90 thresholds with active leases, headroom, 500 shards and retries',()=>{
  for(const [pct,level,allow] of [[69,'ok',true],[70,'warn',true],[80,'limit',false],[90,'pause',false]]){
    const r=fixture();
    r.reserveForOtherWork.worker_cpu_ms=500_000;
    r.status.projected.worker_cpu_ms=LIMITS.worker_cpu_ms*pct/100-1_500_000;
    const out=planNpcQuota(r);
    assert.deepEqual([out.level,out.admit,!!out.ticket],[level,allow,allow]);
  }
  for(const k of Object.keys(LIMITS)){
    const r=fixture();r.reserveForOtherWork[k]=LIMITS[k]*.8;
    assert.equal(planNpcQuota(r).admit,false);
  }
});

// Exercise the actual signed ops ledger SQL in memory. No remote database or account.
function sqlite(){
  const db=new DatabaseSync(':memory:');
  const wrap=(stmt,args=[])=>({
    bind:(...a)=>wrap(stmt,a),
    first:()=>db.prepare(stmt).get(...args)??null,
    all:()=>({results:db.prepare(stmt).all(...args)})
  });
  return {prepare:s=>wrap(s),batch:stmts=>{
    db.exec('BEGIN');
    try{const result=stmts.map(s=>s.all());db.exec('COMMIT');return result;}
    catch(e){db.exec('ROLLBACK');throw e;}
  },close:()=>db.close()};
}

test('genuine signed ledger status, no mutation until explicit reservation, duplicate claim denied',async t=>{
  const db=sqlite();t.after(()=>db.close());await install(db);
  const secret=new Uint8Array(32).fill(7),account='synthetic-only';
  const ops=ledger(db,account,secret);
  const request=()=>({...fixture(),now:1}); // ignored by the asynchronous gate
  assert.equal((await checkNpcQuota(ops,request())).admit,false);
  const sampled=Date.now()-500;
  const raw=JSON.stringify({account,since:sampled-1000,until:sampled+5_000_000,sampled,through:sampled,
    usage:zero(),profile:LIMITS,scope:'account-billing'});
  const sign=s=>createHmac('sha256',secret).update(s).digest('hex');
  await assert.rejects(ops.ingest(raw,sign(raw+'!')),/Unverified/);
  await ops.ingest(raw,sign(raw));
  const plan=await checkNpcQuota(ops,request());
  assert.equal(plan.admit,true);
  assert.equal(await ops.state(plan.ticket.job),'absent');
  assert.equal((await ops.reserve(plan.ticket)).reserved,true);
  assert.equal((await ops.reserve(plan.ticket)).replay,true);
  assert.equal((await ops.status()).projected.worker_cpu_ms,1000);
  const granted=await ops.claim(plan.ticket.job);
  assert.equal(granted.start,true);
  assert.equal((await ops.claim(plan.ticket.job)).start,false);
  const actual={...plan.ticket.estimate,worker_cpu_ms:900};
  assert.equal((await ops.finish(plan.ticket.job,granted.token,actual)).replay,false);
  assert.equal((await ops.finish(plan.ticket.job,granted.token,actual)).replay,true);
  assert.equal((await ops.status()).projected.worker_cpu_ms,900);
});
