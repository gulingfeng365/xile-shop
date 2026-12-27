import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const {createFormalPopulationInitializationControl,formalPopulationInitializationFeed,initializationScopeDigest,makeInitializationPlan,parseInitializationScope}=process.env.INITIAL_SIMULATION_CONTROL_RUNTIME?await import(pathToFileURL(process.env.INITIAL_SIMULATION_CONTROL_RUNTIME).href):await import('./world63-pop-initial-simulation-control.mjs');
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
const {createFormalBulkSchedulerPilotControl,formalBulkSchedulerPilotFeed,formalBulkSchedulerPilotScopeDigest,parseFormalBulkSchedulerPilotScope}=process.env.FORMAL_BULK_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_BULK_PILOT_RUNTIME).href):await import('./world63-pop-formal-bulk-scheduler-pilot-control.mjs');
import {formalBulkManifestHash} from './world63-pop-bulk-scheduler.mjs';
import {createFormalPopulationParallelInitializationControl} from './world63-pop-initial-simulation-parallel-control.mjs';
import {performance} from 'node:perf_hooks';
// The active R643 baseline was restored after #985. Never silently compare
// the prototype against the later #985 source or a different production build.
const exactBaseline=process.env.INITIAL_SIMULATION_CONTROL_RUNTIME??new URL('./world63-pop-initial-simulation-control.mjs',import.meta.url);
assert.equal(createHash('sha256').update(readFileSync(exactBaseline)).digest('hex'),process.env.INITIAL_SIMULATION_CONTROL_RUNTIME?'fcd141a0ecdd979f250f8b11cf793ce9f68b2424cd6a3793ade5710e4d4b7970':'b0de5a17097f41878c1a77b585960e8222e87cb823809f8cee6bd1ebd486a937','use exact R643 #982 baseline or its original packed runtime');

const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999,host='https://xn--fjqs1p.shop',path='/api/world/world63/society',url=host+path+'?feed='+formalBulkSchedulerPilotFeed,owner='fixture-owner-not-production',dbHash='1'.repeat(64);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const defs=[
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
 'CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER)',
 'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT,district_ranges_hash TEXT,manifest_json TEXT)',
 'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY)',
 'CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,old_range_hash TEXT,c38_manifest_id TEXT,old_allocation_hash TEXT,old_range_plan_hash TEXT,scope_kind TEXT,selected_count INTEGER,total_admitted INTEGER)',
 'CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT PRIMARY KEY,tranche_id TEXT,expected_world_version INTEGER)',
 'CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,world_version INTEGER)',
 'CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT PRIMARY KEY,tranche_id TEXT)',
 'CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,origin_district TEXT,ordinal_first INTEGER,ordinal_last INTEGER,PRIMARY KEY(tranche_id,origin_district))',
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)','CREATE TABLE world63_c38_alias_index(cid TEXT PRIMARY KEY)','CREATE TABLE society_pop_events(event_id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_npc_economic_principals(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_housing(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_assets(id TEXT PRIMARY KEY)'
];
const split=(filename)=>{const s=readFileSync(new URL(filename,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};
function request({method='POST',auth=owner,body={op:'status'},origin=host,href,site='same-origin',mode='national-63'}={}){
 return new Request(href??url+(method==='GET'?'&view=control':''),{method,headers:{'X-Fixture-Owner':auth,'Sec-Fetch-Site':site,...(method==='POST'?{'Origin':origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})})
}

async function fixture(t,{parallel=false,people=6144,scenario='benchmark',latency=false}={}){
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-bulk-owner-pilot-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local test only')}}",d1Databases:{DB:'synthetic-formal-bulk-owner-pilot'},d1Persist:persistent};
 const mf=new Miniflare(options);t.after(async()=>{await mf.dispose().catch(()=>{});rmSync(persistent,{recursive:true,force:true})});
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 await db.batch(defs.map(s=>db.prepare(s)));
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 const ds=populationIndexInfo().districts.filter(v=>v.ordinalLast-v.ordinalFirst>9000).slice(0,24);assert.equal(ds.length,24);
 await db.batch(ds.map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 const reviewDDL=split('./world63-pop-compact-identity-review-candidate.sql'),admissionDDL=split('./world63-pop-compact-simulation-admission-candidate.sql');assert.equal(reviewDDL.length,12);assert.equal(admissionDDL.length,11);
 await db.batch([...reviewDDL,...admissionDDL].map(s=>db.prepare(s)));
 await run("INSERT INTO society_pop_members(cid) VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const originalBeforeFixture=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-bulk-scheduler-candidate.sql').map(s=>db.prepare(s)));

 let now=1000000,groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;if(latency)await new Promise(r=>setTimeout(r,250));return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatch(_env,q,a){assert.equal(a,formalPopIdentityBatchAuthority);return makeSource(q)},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);groupReads++;activeGroups++;maxActive=Math.max(maxActive,activeGroups);try{if(latency)await new Promise(r=>setTimeout(r,900));if(sourceAtGroup)await sourceAtGroup(qs);return await Promise.all(qs.map(makeSource))}finally{activeGroups--}},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 let alreadyMaterialized=null,singleReads=0,sourceAtGroup=null;
 async function makeSource(q){
  const rows=await Promise.all(Array.from({length:q.count},async(_,i)=>{const ordinal=q.firstOrdinal+i;return {ordinal,registeredCid:await generatedFormalCidProposal({...q,ordinal}),generation:1,materialized:ordinal===alreadyMaterialized,lifeState:ordinal===alreadyMaterialized?'active':'unknown',adultQualification:{adult:ordinal%4!==0,source:'verified-c38-current-birth',worldMs:q.worldMs},admissionSource:'append-only-tranche-v1'}}));
  const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});singleReads++;return v;
 }
 const e={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner};
 const ranges=ds.slice(0,people/512).map((d,i)=>({originDistrict:d.district,firstOrdinal:d.ordinalFirst+1024,lastOrdinal:d.ordinalFirst+1535,campaignId:i===0?null:'fixture-init-review-'+i,approvalId:i===0?null:'fixture-init-admit-'+i})).sort((a,b)=>a.originDistrict<b.originDistrict?-1:1);
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:people,ranges};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=JSON.stringify(m);
 const plan=await makeInitializationPlan(m);assert.equal(plan.length,people/512);assert.equal(new Set(plan.map(x=>x.receiptId)).size,people/512);assert.ok(await parseInitializationScope(e.WORLD63_POP_INITIAL_SIMULATION_SCOPE,now));
 await db.batch(split('./world63-pop-initial-simulation-state-candidate.sql').map(s=>db.prepare(s)));await db.batch(split('./world63-pop-initial-simulation-control-candidate.sql').map(s=>db.prepare(s)));
 async function admit(r,i){
 const q={...p,worldVersion,worldMs,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,count:512},campaignId=r.campaignId??'fixture-prior-review',approvalId=r.approvalId??'fixture-prior-admit',approvalReceipt='fixture-review-'+i,lastOrdinal=q.firstOrdinal+511;
 const v=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);assert.ok(proof);assert.equal(proof.receiptId,r.receiptId);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-admission-'+i},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);
 }

 for(let i=0;i<plan.length;i++)await admit(plan[i],i);
 alreadyMaterialized=plan[0].firstOrdinal;const oldCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',oldCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const dds=(name)=>{const s=readFileSync(new URL(name,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^(?:CREATE |DROP |INSERT INTO )/gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};
 const migrate=()=>db.batch(dds('./world63-pop-initial-simulation-parallel-candidate.sql').map(s=>db.prepare(s)));
 const rollback=()=>db.batch(dds('./world63-pop-initial-simulation-parallel-rollback.sql').map(s=>db.prepare(s)));
 if(parallel)await migrate();
 const make=(isParallel=parallel,approval=pin)=>(isParallel?createFormalPopulationParallelInitializationControl:createFormalPopulationInitializationControl)({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make();
 const req=(op='status',who=owner,extra={})=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,...extra})});
 const call=async(fn=h,op='status',ee=e,who=owner,extra={})=>{const r=await fn(req(op,who,extra),ee);return [r.status,await r.json()]};
 assert.equal((await call(make(parallel,null)))[0],404);assert.equal((await call(h,'status',e,'unprivileged'))[0],403);assert.equal((await call(h,'start',e,owner,{receiptId:'forged'}))[0],400);
 assert.equal((await call())[1].eligible,people);
 const beforeSource=singleReads,beforeGroup=groupReads;
 const counts=async()=>({waves:(await all('SELECT count(*) n FROM world63_pop_initial_simulation_wave_v1'))[0].n,outcomes:(await all('SELECT count(*) n FROM world63_pop_initial_simulation_wave_outcome_v1'))[0].n,partitions:(await all('SELECT count(*) n FROM world63_pop_initial_simulation_partition_v1'))[0].n});
 if(scenario==='benchmark'){
  const times=[],begin=performance.now();let out,op='start';
  do{const mark=performance.now();out=await call(h,op);times.push(performance.now()-mark);assert.equal(out[0],200,JSON.stringify(out));op='next-wave'}while(out[1].continueAllowed);
  const elapsed=performance.now()-begin;assert.equal(out[1].covered,people);assert.equal(out[1].initializedSimulationActors,people-1);assert.equal(out[1].canonicalOverlayReserved,1);assert.equal(out[1].complete,true);
  const c=await counts();assert.deepEqual(c,{waves:people/1536,outcomes:people/1536,partitions:people/512});assert.equal(singleReads-beforeSource,people/512);assert.equal(groupReads-beforeGroup,people/1536);
  assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
  if(parallel){assert.ok(maxActive>=1&&maxActive<=2);
   const d=ds[people/512],range={originDistrict:d.district,firstOrdinal:d.ordinalFirst+2048,lastOrdinal:d.ordinalFirst+2559,campaignId:'fixture-outsider-review',approvalId:'fixture-outsider-admit'};
   const outside={...m,ranges:[range],approvedCount:512};outside.scopeDigest=await initializationScopeDigest(outside);const [outsider]=await makeInitializationPlan(outside);await admit(outsider,500);
   await assert.rejects(run('INSERT INTO world63_pop_initial_simulation_parallel_round_v1 VALUES(?,?,?,?,?)','1'.repeat(64),m.jobId,c.waves+1,JSON.stringify([['2'.repeat(64),[outsider.receiptId]]]),now),/outside exact approved range/);
   await rollback();assert.equal((await call(make(false)))[1].complete,true)}
  else assert.equal(maxActive,1);
  const partitions=await all('SELECT * FROM world63_pop_initial_simulation_partition_v1 ORDER BY receipt_id'),waves=await all('SELECT * FROM world63_pop_initial_simulation_wave_v1 ORDER BY sequence'),outcomes=await all('SELECT * FROM world63_pop_initial_simulation_wave_outcome_v1 ORDER BY wave_id');
  await mf.dispose();return {elapsed,times,maxActive,partitions,waves,outcomes,people,perHour:people*3600000/elapsed};
 }
 if(scenario==='conflict-rollback'){
  const start=await call(h,'start');assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].covered,3072);const prev=await all('SELECT * FROM world63_pop_initial_simulation_partition_v1 ORDER BY receipt_id');
  let release;const suspended=new Promise(r=>release=r);let reached;const started=new Promise(r=>reached=r);sourceAtGroup=async()=>{reached();await suspended};
  const inProgress=call(h,'next-wave');await Promise.race([started,inProgress.then(x=>{throw Error('source unexpectedly not reached '+JSON.stringify(x))})]);
  // A second owner operation cannot reserve the same or a third wave.
  const competitor=await call(make(),'next-wave');assert.equal(competitor[0],409,JSON.stringify(competitor));assert.equal((await counts()).waves,4);await assert.rejects(rollback());
  release();const second=await inProgress;assert.equal(second[0],200,JSON.stringify(second));assert.equal(second[1].covered,6144);
  assert.deepEqual((await all('SELECT * FROM world63_pop_initial_simulation_partition_v1 ORDER BY receipt_id')).filter(r=>prev.some(p=>p.receipt_id===r.receipt_id)),prev);
  await rollback();const old=make(false);const final=await call(old,'next-wave');assert.equal(final[0],200,JSON.stringify(final));assert.equal(final[1].covered,7680);assert.equal(final[1].complete,true);
  assert.equal((await counts()).partitions,15);assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
  return {concurrentReservationDenied:true,rollbackBusyDenied:true,oldRuntimeResume:true,covered:7680};
 }
 if(scenario==='revocation'){
  let revocation;sourceAtGroup=async()=>{revocation??=run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',m.jobId,'fixture-revoke',now);await revocation};
  const res=await call(h,'start');assert.equal(res[0],409,JSON.stringify(res));assert.equal(res[1].revoked,true);assert.deepEqual(await counts(),{waves:2,outcomes:0,partitions:0});assert.equal((await call(h,'next-wave'))[0],409);assert.equal((await call(h,'reconcile'))[0],409);
  assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
  return {revocationStopsBothWaves:true,partitions:0};
 }
 if(scenario==='outcome-loss'){
  let losses=0;const wrapped={prepare(sql){const underlying=db.prepare(sql);return {bind(...args){const x=underlying.bind(...args);if(sql.startsWith('INSERT INTO world63_pop_initial_simulation_wave_outcome_v1'))return {async run(){await x.run();losses++;throw Error('fixture outcome response lost')}};return x}}},batch(stmts){return db.batch(stmts)}};
  const res=await call(h,'start',{...e,XILE_DB:wrapped});assert.equal(res[0],200,JSON.stringify(res));assert.equal(res[1].covered,3072);assert.equal(losses,2);assert.deepEqual(await counts(),{waves:2,outcomes:2,partitions:6});assert.equal(singleReads-beforeSource,6);return {bothCommittedOutcomeLossesRecoveredReadOnly:true,partitions:6};
 }
 if(scenario==='one-wave-source-failure'){
  let denied=0;sourceAtGroup=async qs=>{if(qs.some(q=>q.originDistrict===plan[0].originDistrict)){denied++;throw Error('one independent wave source unavailable')}};
  const res=await call(h,'start');assert.equal(res[0],409,JSON.stringify(res));assert.equal(res[1].covered,1536);assert.equal(denied,1);assert.deepEqual(await counts(),{waves:2,outcomes:1,partitions:3});
  const readCount=singleReads;assert.equal((await call(h,'reconcile'))[0],409);assert.equal((await call(h,'next-wave'))[0],409);assert.equal(singleReads,readCount);await assert.rejects(rollback());
  return {oneIndependentWaveDurable:true,otherWaveQuarantined:true,noSourceResubmit:true,covered:1536};
 }
 if(scenario==='reservation-loss'){
  const tagged=new WeakSet();let loss=0;const wrapped={prepare(sql){const underlying=db.prepare(sql);return {bind(...args){const x=underlying.bind(...args);if(sql.startsWith('INSERT INTO world63_pop_initial_simulation_parallel_round_v1'))tagged.add(x);return x}}},async batch(stmts){if(!loss&&stmts.some(x=>tagged.has(x))){loss++;await db.batch(stmts);throw Error('fixture response lost after native commit')}return db.batch(stmts)}};
  const res=await call(h,'start',{...e,XILE_DB:wrapped});assert.equal(res[0],409,JSON.stringify(res));assert.equal(loss,1);assert.equal(singleReads,beforeSource);assert.deepEqual(await counts(),{waves:2,outcomes:0,partitions:0});assert.equal((await call(h,'next-wave'))[0],409);assert.equal((await call(h,'reconcile'))[0],409);assert.equal(singleReads,beforeSource);
  await assert.rejects(rollback());return {lostCommittedReservationNoSourceOrResubmit:true,rollbackBusyDenied:true};
 }
}
test('native D1 exact serial versus two disjoint waves, same source and receipt parity',{timeout:420000},async t=>{
 const serial=await fixture(t,{parallel:false}),parallel=await fixture(t,{parallel:true});
 assert.deepEqual(parallel.partitions,serial.partitions);assert.deepEqual(parallel.waves,serial.waves);assert.deepEqual(parallel.outcomes,serial.outcomes);
 t.diagnostic(JSON.stringify({nativeWorkerdD1:true,syntheticSourceOnly:true,serial:{elapsed:serial.elapsed,times:serial.times,perHour:serial.perHour,maxActive:serial.maxActive},parallel:{elapsed:parallel.elapsed,times:parallel.times,perHour:parallel.perHour,maxActive:parallel.maxActive},wallSpeedup:serial.elapsed/parallel.elapsed,exactReceiptParity:true,people:serial.people,productionWrites:0}));
});
test('parallel safety and serial rollback resume',{timeout:420000},async t=>{
 for(const scenario of ['conflict-rollback','revocation','reservation-loss','outcome-loss','one-wave-source-failure'])t.diagnostic(JSON.stringify(await fixture(t,{parallel:true,people:scenario==='conflict-rollback'?7680:3072,scenario})));
});

test('explicit synthetic source latency sensitivity, still native D1',{timeout:420000},async t=>{
 const serial=await fixture(t,{parallel:false,latency:true}),parallel=await fixture(t,{parallel:true,latency:true});
 assert.deepEqual(parallel.partitions,serial.partitions);assert.deepEqual(parallel.waves,serial.waves);assert.deepEqual(parallel.outcomes,serial.outcomes);
 t.diagnostic(JSON.stringify({nativeD1:true,syntheticSourceOnly:true,syntheticBridgeDelayMs:250,syntheticGroupDelayMs:900,serialMs:serial.elapsed,parallelMs:parallel.elapsed,serialMaxActive:serial.maxActive,parallelMaxActive:parallel.maxActive,serialPerHour:serial.perHour,parallelPerHour:parallel.perHour,speedup:serial.elapsed/parallel.elapsed,people:serial.people,notProductionBenchmark:true}));
});
