import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {populationLifecycleD1Mode as mode,populationLifecycleD1PilotId as pilotId,populationLifecycleD1Epoch as epoch,
 approvedPopulationLifecycleD1Bootstrap as boot,approvedPopulationLifecycleD1Owner as permit,populationBatchScope,populationBatchClockScope,
 prepareD1PopulationBatchSeed,initializeD1PopulationBatchPilot,openD1PopulationBatchOwner} from './world63-occupation-lifecycle-d1.mjs';
// Actual Miniflare 5 native D1. The explicit override is for an already
// installed local package, not a mock or remote Cloudflare service.
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const schema=readFileSync(new URL('./world63-occupation-lifecycle-d1.sql',import.meta.url),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
const year=365*86400000;
const raw=(revision,time,extra={})=>({scope:populationBatchClockScope,synthetic:true,formal:false,epochId:epoch,worldVersion:revision,worldMs:time,motionMs:time,paused:false,...extra});
const config={enabled:mode,pilotId,epoch};
const evt=(cohortId,action,proof={},dueWorldMs=year,sourceRef='test:'+cohortId+':'+action)=>({cohortId,action,proof,dueWorldMs,sourceRef});
const batch=(batchId,expectedRevision,events)=>({scope:populationBatchScope,epoch,batchId,expectedRevision,events});
const edu={source:'approved-synthetic-diploma-register',schoolId:29,diplomaVerified:true,educationLevel:12};
const entry={source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true};
const retire={source:'approved-synthetic-retirement-register',retirementConfirmed:true};
function must(v){assert.ok(v?.ok,JSON.stringify(v));return v;}
function makeWrapper(db,after,before){return {prepare:db.prepare.bind(db),async batch(stmts){const out=await db.batch(before?before(stmts):stmts);if(after)await after(out);return out;}}}
let mf,d1,formal;
test('native Cloudflare D1: seed, crash/retry, exact CAS, cross-batch lifecycle, and formal/mixed guards',async t=>{
 mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'offline-pop-lifecycle-test',compatibilityDate:'2025-04-01',
  manifest:{mainModule:'offline.mjs',modules:{'offline.mjs':{type:'esm',contents:'export default {fetch(){return new Response("offline only")}}'}}},
  env:{POP_LIFE:{type:'d1',id:'11111111-1111-4111-8111-111111111119',dev:{remote:false}},
       FORMAL_CANARY:{type:'d1',id:'22222222-2222-4222-8222-222222222229',dev:{remote:false}}}
 }}]});t.after(async()=>mf.dispose());
 d1=await mf.getD1Database('POP_LIFE');formal=await mf.getD1Database('FORMAL_CANARY');
 for(const db of [d1,formal]){await db.batch(schema.map(s=>db.prepare(s)));}
 await formal.batch([formal.prepare('CREATE TABLE society_world(version INTEGER)'),formal.prepare('INSERT INTO society_world VALUES(3086)')]);
 const all=async(db,table)=>(await db.prepare('SELECT count(*) n FROM '+table).first()).n;
 const count=table=>all(d1,table);
 assert.equal((await initializeD1PopulationBatchPilot(formal,config,boot)).ok,false);
 assert.equal(await all(formal,'pop_lifecycle_meta'),0);
 assert.equal((await formal.prepare('SELECT version FROM society_world').first()).version,3086);
 assert.equal((await initializeD1PopulationBatchPilot(d1,{...config,enabled:false},boot)).ok,false);
 assert.equal(await count('pop_lifecycle_meta'),0);
 const prepared=must(await prepareD1PopulationBatchSeed(boot));
 assert.equal(prepared.summary.population,25000000);assert.equal(prepared.summary.cities,63);assert.equal(prepared.summary.districts,296);
 assert.equal(prepared.summary.declaredMembers,2);assert.equal(prepared.summary.formalWorkersChanged,0);
 const initialized=must(await initializeD1PopulationBatchPilot(d1,config,boot));
 assert.equal(initialized.seedHash,prepared.seedHash);
 assert.equal((await initializeD1PopulationBatchPilot(d1,config,boot)).ok,false);assert.equal(await count('pop_lifecycle_head'),1);
 let clock=raw(1,0);
 const approvedClock=()=>clock;
 const open=(db=d1)=>openD1PopulationBatchOwner(db,{...config,readAuthoritativeClock:approvedClock},permit);
 assert.equal(await openD1PopulationBatchOwner(d1,{...config,enabled:false,readAuthoritativeClock:approvedClock},permit),null);
 assert.equal(await openD1PopulationBatchOwner(formal,{...config,readAuthoritativeClock:approvedClock},permit),null);
 let owner=await open();assert.ok(owner);
 assert.equal((await owner.read(permit)).revision,0);
 const annual=batch('year-1',0,[evt('pilot-student','age'),evt('pilot-older','age')]);
 assert.equal((await owner.enqueue(annual,permit)).reason,'clock-not-ready');
 clock=raw(2,year);
 const badBatch=batch('bad',0,[evt('pilot-student','age'),evt('pilot-student','retire',retire)]);
 const nope=await owner.enqueue(badBatch,permit);assert.equal(nope.failedStep,1);assert.equal(await count('pop_lifecycle_batches'),0);
 const admitted=must(await owner.enqueue(annual,permit));assert.equal(admitted.applied,0);
 assert.equal((await owner.enqueue(batch('extra',0,[evt('pilot-older','retire',retire)]),permit)).reason,'prior-batch-incomplete');
 // One native atomic batch is committed, but D1 response intentionally lost.
 let dropped=0;const lost=await open(makeWrapper(d1,()=>{dropped++;throw Error('synthetic lost committed D1 reply');}));
 const applied=must(await lost.advance(annual.batchId,0,1,permit));
 assert.equal(dropped,1);assert.equal(applied.replay,true);assert.equal(applied.applied,1);
 assert.equal(await count('pop_lifecycle_events'),1);assert.equal(await count('pop_lifecycle_sources'),1);
 // Reconstruct the owner and retry the old exact cursor, which must not
 // advance another event after response loss.
 owner=await open();assert.ok(owner);
 const replay=must(await owner.advance(annual.batchId,0,1,permit));assert.equal(replay.replay,true);assert.equal(replay.applied,1);
 assert.equal((await owner.read(permit)).revision,1);
 clock=raw(2,year,{paused:true});assert.equal((await owner.advance(annual.batchId,1,1,permit)).reason,'clock-reversed-or-paused');
 clock=raw(1,0);assert.equal((await owner.advance(annual.batchId,1,1,permit)).reason,'clock-reversed-or-paused');
 clock=raw(3,2*year);
 // Force native D1 final assertion failure after all prior writes in the
 // same batch. This verifies SQL atomicity, not JS emulated rollback.
 const fail=await open(makeWrapper(d1,null,stmts=>[...stmts.slice(0,-1),d1.prepare('INSERT INTO pop_lifecycle_assert VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(pilotId,epoch,'event',annual.batchId,1,99,'bad','bad',3,2*year,2*year,'bad','bad','[]')]));
 assert.equal((await fail.advance(annual.batchId,1,1,permit)).reason,'event-transaction-conflict');
 assert.equal(await count('pop_lifecycle_events'),1);assert.equal(await count('pop_lifecycle_sources'),1);
 assert.equal(must(await owner.inspect(annual.batchId,permit)).applied,1);assert.equal(must(await owner.read(permit)).revision,1);
 // Mixed schema introduced between preflight and D1 write must also abort
 // the native transaction before the event and roll back the injected DDL.
 const mixedRace=await open(makeWrapper(d1,null,stmts=>[d1.prepare('CREATE TABLE users(uid INTEGER)'),...stmts]));
 assert.equal((await mixedRace.advance(annual.batchId,1,1,permit)).reason,'event-transaction-conflict');
 assert.equal((await d1.prepare("SELECT count(*) n FROM sqlite_master WHERE name='users'").first()).n,0);
 assert.equal(await count('pop_lifecycle_events'),1);
 // Two actual D1 callers race the same cursor; exactly one event persists.
 const alt=await open();
 const competing=await Promise.all([owner.advance(annual.batchId,1,1,permit),alt.advance(annual.batchId,1,1,permit)]);
 assert.ok(competing.some(x=>x.ok));const completed=must(await owner.inspect(annual.batchId,permit));
 assert.equal(completed.state,'complete');assert.equal(completed.applied,2);assert.equal(await count('pop_lifecycle_events'),2);
 assert.equal(completed.summary.population,25000000);assert.equal(completed.summary.counts.minor,0);
 assert.equal(completed.results[0].ageAfter,18);assert.equal(completed.results[1].ageAfter,65);
 // The now-later protected clock never makes the prepared age event 19/66:
 // it records the exact saved annual observation, not unobserved history.
 const later=batch('graduate-enter-retire',2,[evt('pilot-student','age',{},year,'year2:student'),evt('pilot-student','graduate',edu),evt('pilot-student','enter',entry),evt('pilot-older','age',{},year,'year2:older'),evt('pilot-older','retire',retire)]);
 clock=raw(2,year);assert.equal((await owner.enqueue(later,permit)).reason,'clock-not-ready');
 clock=raw(4,2*year);must(await owner.enqueue(later,permit));
 const part=must(await owner.advance(later.batchId,0,4,permit));assert.equal(part.state,'queued');assert.equal(part.applied,4);
 const second=must(await owner.advance(later.batchId,4,1,permit));assert.equal(second.state,'complete');
 assert.deepEqual(second.results.map(x=>x.to),['otherInactive','otherInactive','unemployed','otherInactive','retired']);
 assert.equal(second.summary.population,25000000);assert.equal(second.summary.counts.unemployed,1);assert.equal(second.summary.counts.retired,1);
 assert.equal(second.summary.unknownChanged,0);assert.equal(second.summary.pinnedChanged,0);assert.equal(second.summary.formalWorkersChanged,0);
 assert.equal(await count('pop_lifecycle_events'),7);assert.equal(await count('pop_lifecycle_sources'),7);
 assert.equal((await owner.enqueue(later,permit)).replay,true);assert.equal((await owner.advance(later.batchId,0,3,permit)).replay,true);
 assert.equal(await count('pop_lifecycle_events'),7);
 const reused=batch('reused-source',7,[evt('pilot-student','enroll',{source:'approved-synthetic-school-register',schoolId:29,mode:'full-time',enrollmentConfirmed:true},year,'test:pilot-student:graduate')]);
 assert.equal((await owner.enqueue(reused,permit)).reason,'source-event-already-consumed');
 assert.equal(await count('pop_lifecycle_events'),7);
 // Mixed-schema pollution closes both reads and writes; final canary retained.
 await d1.batch([d1.prepare('CREATE TABLE users(uid INTEGER)'),d1.prepare('INSERT INTO users VALUES(99)')]);
 assert.equal((await owner.read(permit)).ok,false);assert.equal((await owner.advance(later.batchId,0,1,permit)).ok,false);
 assert.equal(await open(),null);assert.equal((await d1.prepare('SELECT uid FROM users').first()).uid,99);
 assert.equal(await count('pop_lifecycle_events'),7);
 assert.equal((await formal.prepare('SELECT version FROM society_world').first()).version,3086);
});


test('native lifecycle dedicated schema rejects any foreign owner view before seed and atomically during event batch',async t=>{
 const local=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'local-lifecycle-view-guard',compatibilityDate:'2025-04-01',manifest:{mainModule:'offline.mjs',modules:{'offline.mjs':{type:'esm',contents:'export default {fetch(){return new Response("offline only")}}'}}},
  env:{POPLIFE:{type:'d1',id:'33333333-3333-4333-8333-333333333339',dev:{remote:false}}}
 }}]});t.after(()=>local.dispose());
 const db=await local.getD1Database('POPLIFE');await db.batch(schema.map(x=>db.prepare(x)));
 const count=async tbl=>(await db.prepare('SELECT count(*) n FROM '+tbl).first()).n;
 const name='PoP_PiLoT_ClInIc_OwNeR';
 await db.prepare('CREATE VIEW '+name+' AS SELECT 1 AS canary').run();
 const rejected=await initializeD1PopulationBatchPilot(db,config,boot);
 console.log(JSON.stringify({stage:'unapproved foreign owner view before seed',result:rejected.ok,markerRows:await count('pop_lifecycle_meta')}));
 assert.equal(rejected.ok,false);assert.equal(await count('pop_lifecycle_meta'),0);
 await db.prepare('DROP VIEW '+name).run();must(await initializeD1PopulationBatchPilot(db,config,boot));
 let clock=raw(2,year);const opts={...config,readAuthoritativeClock:()=>clock};
 const owner=await openD1PopulationBatchOwner(db,opts,permit);assert.ok(owner);
 const q=batch('view-race',0,[evt('pilot-student','age')]);must(await owner.enqueue(q,permit));
 const raced=await openD1PopulationBatchOwner(makeWrapper(db,null,stmts=>[db.prepare('CREATE VIEW '+name+' AS SELECT 1 AS canary'),...stmts]),opts,permit);
 assert.ok(raced);assert.equal((await raced.advance(q.batchId,0,1,permit)).reason,'event-transaction-conflict');
 assert.equal(await count('pop_lifecycle_events'),0);assert.equal(await count('pop_lifecycle_sources'),0);
 assert.equal((await db.prepare('SELECT count(*) n FROM sqlite_master WHERE lower(name)=lower(?)').bind(name).first()).n,0);
 assert.equal(must(await owner.read(permit)).revision,0);assert.equal(must(await owner.inspect(q.batchId,permit)).applied,0);
 const done=must(await owner.advance(q.batchId,0,1,permit));assert.equal(done.applied,1);assert.equal(done.summary.population,25000000);
});
