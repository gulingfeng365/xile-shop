import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ledger,LIMITS,SCHEMA} from '../../v40/budget/ops/quota-reservations.mjs';
import {hex} from './official-custody-wire.mjs';
import {newOfficialC38MeteredScheduler} from './official-c38-metered-scheduler.mjs';
import {createC38D1Observer} from './official-c38-d1-observer.mjs';
import {advanceC38Preparation,createC38PlatformReader,createC38OpsProvider,preflightC38Envelope,
 assertC38SchedulerBudget,C38_BUDGET_POLICY} from './official-c38-ops-provider.mjs';
const id='c38-ref-budget-case',account='synthetic-budget',version='11111111-2222-3333-4444-555555555555';
const readPlatform=createC38PlatformReader(async (script,id)=>({success:true,result:{id,
 resources:{script_runtime:{limits:script.endsWith('scheduler')?{cpu_ms:200,subrequests:24}:{cpu_ms:3000,subrequests:256}}}}}));
function connection(sql){
 const db={withSession(m){assert.equal(m,'first-primary');return db;},prepare(q){
  const bind=(...values)=>{
   const args=values.length?[Object.fromEntries(values.map((v,i)=>['?'+(i+1),v]))]:[];
   const all=()=>({success:true,results:sql.prepare(q).all(...args),
    meta:{rows_read:7,rows_written:0}}); // response metadata fixture; NOT real D1 readings
   return {first:()=>sql.prepare(q).get(...args),all,run:all};
  };
  return {bind,...bind()};
 },async batch(stmts){
  sql.exec('BEGIN');try{const out=stmts.map(x=>x.all());sql.exec('COMMIT');return out;}
  catch(e){sql.exec('ROLLBACK');throw e;}
 }};
 return db;
}
async function fixture({cpu=1,age=20,ingest=true}={}){
 const sql=new DatabaseSync(':memory:'),db=connection(sql),business=new DatabaseSync(':memory:');
 for(const q of SCHEMA)sql.exec(q);
 sql.exec(readFileSync(new URL('./official-c38-budget.sql',import.meta.url),'utf8'));
 business.exec("CREATE TABLE xile_ref_basis(election_id,political_population);CREATE TABLE xile_new_referendum(id,closed_by_ms,chunks,commitment);CREATE TABLE xile_npc_v2_count_cursor(contest_id,next_part,commitment,manifest);ALTER TABLE xile_ref_basis ADD COLUMN npc_manifest TEXT;");
 business.prepare('INSERT INTO xile_ref_basis VALUES(?,?,?)').run(id,25000000,'manifest');
 business.prepare('INSERT INTO xile_new_referendum VALUES(?,?,?,?)').run(id,1000,500,'c');
 const env={ENVIRONMENT:'production',XILE_C38_COST_MODE:'held-ceiling-v1',XILE_OPS_ACCOUNT:account,
  XILE_ELECTION_DB:connection(business),XILE_WORLD_DB:connection(new DatabaseSync(':memory:')),XILE_OPS_DB:db,
  BUILD_DIGEST:'b'.repeat(64),TRUST_ROOT:'c'.repeat(64),CF_VERSION_METADATA:{id:version}};
 const secret=crypto.getRandomValues(new Uint8Array(32)),key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const budget=ledger(db,account,secret),t=Date.now();
 if(ingest){
  const body=JSON.stringify({scope:'account-billing',account,since:t-86400000,sampled:t-age,through:t-age,
    until:t+86400000,profile:LIMITS,usage:{...Object.fromEntries(Object.keys(LIMITS).map(k=>[k,1])),worker_cpu_ms:cpu}});
  const mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(body)));
  assert.equal((await budget.ingest(body,mac)).updated,true);
 }
 let invoked=0;
 const prepare=e=>({async runPart(input){
  invoked++;
  assert.equal(e.XILE_OPS_DB,undefined);
  const d=e.XILE_ELECTION_DB.withSession('first-primary');
  assert.equal(await d.prepare('SELECT ?1 AS n').bind(99).first('n'),99);
  await d.batch([d.prepare('SELECT 1'),d.prepare('SELECT 2')]);
  return {...input,status:'checkpointed',checkpointRoot:'e'.repeat(64)};
 }});
 const step=(phase='profile',part=0,extra={})=>advanceC38Preparation({env,readPlatform,contestId:id,phase,part,prepare,...extra});
 return {step,sql,budget,env,business,invoked:()=>invoked};
}
test('signed account snapshot + versioned platform caps + private D1 + whole workflow estimate',async()=>{
 const {env}=await fixture();
 const r=await preflightC38Envelope(env);assert.equal(r.status,'forecast-only');
 assert.equal(r.upperBound.worker_cpu_ms,16000000);assert.equal(r.upperBound.d1_storage_bytes,2097152000);
 await assertC38SchedulerBudget(env,readPlatform);
 for(const x of [{XILE_DB:{}},{ENVIRONMENT:'preview'},{CF_VERSION_METADATA:{}},{XILE_OPS_DB:env.XILE_ELECTION_DB}])
  assert.equal((await preflightC38Envelope({...env,...x})).status,x.CF_VERSION_METADATA?'forecast-only':'budget-unavailable');
 for(const x of [{cpuMs:3001},{at:Date.now()-400000},{subrequests:257},{id:'bad'}])
  await assert.rejects(createC38OpsProvider({env,readPlatform:async t=>({...await readPlatform(t),...x})}));
 for(const [input,expected] of [[{ingest:false},'account-usage-unavailable'],[{age:310000},'account-usage-unavailable'],
    [{cpu:3000000},'insufficient-headroom'],[{cpu:29000000},'insufficient-headroom']]){
  const f=await fixture(input);
  assert.equal((await preflightC38Envelope(f.env)).status,expected);
  if(input.cpu!==3000000){assert.notEqual((await f.step()).status,'ceiling-held');assert.equal(f.invoked(),0);}
 }
});
test('separate phase identities, concurrent duplicate suppression, no fabricated CPU or cost release',async()=>{
 const f=await fixture();
 const a=await Promise.all([f.step(),f.step()]);
 assert.equal(a.filter(x=>x.status==='ceiling-held').length,1);assert.equal(f.invoked(),1);
 assert.equal((await f.step()).status,'not-scheduled');
 for(const p of ['roll','partition'])assert.deepEqual(await f.step(p),{status:'ceiling-held',checkpointed:true});
 const j=f.sql.prepare('SELECT * FROM ops_job ORDER BY job').all();
 assert.equal(j.length,3);assert.ok(j.every(x=>x.actual===null&&x.state==='running'));
 assert.deepEqual(j.map(x=>x.job),['partition','profile','roll'].map(p=>'civic2:'+id+':'+p+':0:0'));
 const m=f.sql.prepare('SELECT * FROM xile_c38_ceiling').all();
 assert.ok(m.every(x=>x.rows_read===21&&x.statements===3&&x.rows_written===0&&x.version===version));
 assert.equal((await f.budget.status()).projected.worker_cpu_ms,12001);
 assert.throws(()=>f.sql.exec('DELETE FROM xile_c38_ceiling'),/immutable/);
});
test('missing D1 response data after a debit stops later phases and final certification',async()=>{
 const f=await fixture();
 const out=await f.step('profile',0,{prepare:()=>({runPart:async t=>({...t,status:'checkpointed',checkpointRoot:'d'.repeat(64)})})});
 assert.equal(out.status,'metering-reconciliation');
 assert.equal((await f.step('roll')).status,'budget-unavailable');
 await assert.rejects(assertC38SchedulerBudget(f.env,readPlatform));
 assert.equal((await f.budget.status()).projected.worker_cpu_ms,4001);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM xile_c38_ceiling').get().n,0);
});
test('counter reads the primary cursor, refuses a lost claim, caps retries, never settles a measured charge by proxy',async()=>{
 const f=await fixture();
 async function run(){
  const p=await createC38OpsProvider({env:f.env,readPlatform});
  return newOfficialC38MeteredScheduler({quota:p.quota,readNeed:p.readNeed,
   async runMeteredShard(ticket){
    const m=await p.measure(ticket,async()=>{
     const b=await p.readBudget({part:ticket.part,potentialRows:ticket.expectedRows,serverMs:Date.now()});
     assert.equal(b.units,50000);
    });
    return {...m,result:{status:'retry-pending',part:0}};
   }})(id);
 }
 for(let i=0;i<2;i++)assert.deepEqual(await run(),{status:'ceiling-held',checkpointed:false});
 assert.equal((await run()).status,'not-scheduled');
 const j=f.sql.prepare('SELECT job FROM ops_job ORDER BY job').all();
 assert.deepEqual(j.map(x=>x.job),['civic2:'+id+':0:0','civic2:'+id+':0:1']);
 const invalid={...C38_BUDGET_POLICY.charge,worker_cpu_ms:1},job='civic2:'+id+':9:0';
 assert.equal((await f.budget.reserve({job,kind:'population',estimate:invalid})).reserved,true);
 await assert.rejects(f.budget.claim(job),/unknown-ceiling/);
});
test('bad D1 responses, cross-DB statements and read overruns invalidate the complete observation',async()=>{
 const db=connection(new DatabaseSync(':memory:'));
 const a=createC38D1Observer({reads:6}),d=a.wrap(db);
 await assert.rejects(d.prepare('SELECT 1').all());assert.throws(()=>a.report());
 const b=createC38D1Observer();
 assert.throws(()=>b.wrap(db).batch([db.prepare('SELECT 1')]));
 const c=createC38D1Observer();
 const bad=c.wrap({batch:()=>[],prepare:()=>({all:()=>({success:true,results:[]})})});
 await assert.rejects(bad.prepare('SELECT 1').first());assert.throws(()=>c.report());
});
test('rolling daily + 32-day debit caps are enforced by SQL even when bypassing the forecast helper',async()=>{
 for(const [count,age,reason] of [[1200,10000,'day-limit'],[4000,172800000,'month-limit']]){
  const f=await fixture(),created=Date.now()-age;
  f.sql.prepare(`WITH RECURSIVE n(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM n WHERE i+1<?)
   INSERT INTO ops_job(account,job,kind,estimate,born,expires,state,ended,actual)
   SELECT ?, 'civic2:old:'||i||':0','population',?,?,?,'finished',?,NULL FROM n`)
   .run(count,account,JSON.stringify(C38_BUDGET_POLICY.charge),created,created+1000,created+2000);
  const job='civic2:'+id+':10:0';
  assert.equal((await f.budget.reserve({job,kind:'population',estimate:C38_BUDGET_POLICY.charge})).reserved,true);
  await assert.rejects(f.budget.claim(job),new RegExp(reason));
  assert.equal(await f.budget.state(job),'held');
 }
});
test('preparation cannot mint a closed-count job or change its declared stage',async()=>{
 const f=await fixture();
 const run=async (selected,phase,scope)=>{
  const p=await createC38OpsProvider({env:f.env,readPlatform,phase:'profile',part:0});
  return newOfficialC38MeteredScheduler({phase:selected,quota:p.quota,
    readNeed:async target=>({...await p.readNeed(target),phase,scope}),
    runMeteredShard:async()=>assert.fail('cross-phase execution')})(id);
 };
 assert.equal((await run(undefined,'profile','official-c38-closed')).status,'not-scheduled');
 assert.equal((await run('roll','profile','official-c38-preparation')).status,'not-scheduled');
 assert.equal((await run('profile','profile','official-c38-closed')).status,'not-scheduled');
 assert.equal((await run('profile',undefined,'official-c38-closed')).status,'not-scheduled');
 await assert.rejects(run('count','count','official-c38-closed'),/wrong-phase/);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM ops_job').get().n,0);
});

test('a registered birth creates a real last partial chunk, never an assumed zero or full batch',async()=>{
 const f=await fixture();
 f.business.exec('UPDATE xile_ref_basis SET political_population=25000001; UPDATE xile_new_referendum SET chunks=501;');
 f.business.prepare('INSERT INTO xile_npc_v2_count_cursor VALUES(?,?,?,?)').run(id,500,'c','manifest');
 const p=await createC38OpsProvider({env:f.env,readPlatform});
 const out=await newOfficialC38MeteredScheduler({quota:p.quota,readNeed:p.readNeed,async runMeteredShard(ticket){
  assert.equal(ticket.part,500);assert.equal(ticket.expectedRows,1);
  const m=await p.measure(ticket,async()=>{
   const b=await p.readBudget({part:500,potentialRows:1,serverMs:Date.now()});
   assert.equal(b.units,1);
   await assert.rejects(p.readBudget({part:499,potentialRows:1,serverMs:Date.now()}),/missing-debit/);
  });
  return {...m,result:{status:'checkpointed',part:500}};
 }})(id);
 assert.deepEqual(out,{status:'ceiling-held',checkpointed:true});
});
