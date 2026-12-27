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
import {performance} from 'node:perf_hooks';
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

test('protected initializer expiry renewal preserves exact job, receipts and authorization',{timeout:420000},async t=>{
 const {Miniflare,convertV4MiniflareOptions}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-bulk-owner-pilot-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local test only')}}",d1Databases:{DB:'synthetic-formal-bulk-owner-pilot'},d1Persist:persistent};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(async()=>{await mf.dispose().catch(()=>{});rmSync(persistent,{recursive:true,force:true})});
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
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatch(_env,q,a){assert.equal(a,formalPopIdentityBatchAuthority);return makeSource(q)},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);groupReads++;activeGroups++;maxActive=Math.max(maxActive,activeGroups);try{return await Promise.all(qs.map(makeSource))}finally{activeGroups--}},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 let alreadyMaterialized=null,singleReads=0;
 async function makeSource(q){
  const rows=await Promise.all(Array.from({length:q.count},async(_,i)=>{const ordinal=q.firstOrdinal+i;return {ordinal,registeredCid:await generatedFormalCidProposal({...q,ordinal}),generation:1,materialized:ordinal===alreadyMaterialized,lifeState:ordinal===alreadyMaterialized?'active':'unknown',adultQualification:{adult:ordinal%4!==0,source:'verified-c38-current-birth',worldMs:q.worldMs},admissionSource:'append-only-tranche-v1'}}));
  const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});singleReads++;return v;
 }
 const e={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner};
 const ranges=ds.slice(0,3).map((d,i)=>({originDistrict:d.district,firstOrdinal:d.ordinalFirst+1024,lastOrdinal:d.ordinalFirst+1535,campaignId:i===0?null:'fixture-init-review-'+i,approvalId:i===0?null:'fixture-init-admit-'+i})).sort((a,b)=>a.originDistrict<b.originDistrict?-1:1);
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:1536,ranges};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=JSON.stringify(m);
 const plan=await makeInitializationPlan(m);assert.equal(plan.length,3);assert.equal(new Set(plan.map(x=>x.receiptId)).size,3);assert.ok(await parseInitializationScope(e.WORLD63_POP_INITIAL_SIMULATION_SCOPE,now));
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
 await admit(plan[0],0);await admit(plan[1],1);alreadyMaterialized=plan[0].firstOrdinal;const oldCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',oldCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const make=(approval=pin)=>createFormalPopulationInitializationControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make();
 const req=(op='status',who=owner,extra={})=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,...extra})});
 const call=async(fn=h,op='status',ee=e,who=owner,extra={})=>{const r=await fn(req(op,who,extra),ee);return [r.status,await r.json()]};
 assert.equal((await call(make(null)))[0],404);assert.equal((await call(h,'status',e,'unprivileged'))[0],403);assert.equal((await call(h,'start',e,owner,{receiptId:'forged'}))[0],400);
 const before=await call();assert.equal(before[0],200,JSON.stringify(before));assert.equal(before[1].eligible,1024);assert.equal(before[1].covered,0);assert.equal(before[1].pendingEligibility,512);
 const groupBefore=groupReads,sourceBefore=singleReads;
 const start=await call(h,'start');assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].covered,1024);assert.equal(start[1].initializedSimulationActors,1023);assert.equal(start[1].canonicalOverlayReserved,1);assert.equal(start[1].continueAllowed,false);assert.equal(groupReads,groupBefore+1);assert.equal(singleReads,sourceBefore+2);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 assert.equal((await call(make(),'next-wave'))[0],409);
 // Introduce the journal only after a confirmed old-schema wave. Force
 // a rollback first, proving that an interrupted migration stays usable.
 const existing=async()=>Promise.all(['job','wave','wave_outcome','partition'].map(k=>all('SELECT * FROM world63_pop_initial_simulation_'+k+'_v1 ORDER BY rowid')));
 const old=await existing(),ddl=split('./world63-pop-initial-simulation-renewal-candidate.sql');
 assert.equal(ddl.length,9);
 const objects=async()=>all("SELECT name FROM sqlite_master WHERE name IN ('world63_pop_initial_simulation_renewal_v1','world63_pop_initial_simulation_termination_v1') OR name GLOB 'world63_pop_init_renewal_*' OR name GLOB 'world63_pop_init_termination_*'");
 assert.equal((await objects()).length,0);
 await assert.rejects(db.batch([...ddl,ddl[0]].map(s=>db.prepare(s))));
 assert.equal((await objects()).length,0);assert.deepEqual(await existing(),old);
 assert.equal((await call())[1].covered,1024);
 await db.batch(ddl.map(s=>db.prepare(s)));
 assert.equal((await objects()).length,9);assert.deepEqual(await existing(),old);
 assert.equal((await call())[1].covered,1024);assert.equal(singleReads,sourceBefore+2);
 // Initial scope expired: old pin cannot continue, new owner receipt is
 // independent and exact same identities/state approval hashes, no replay.
 now=m.expiresRealMs+1000;const expiredSource=singleReads;assert.equal((await call(make(),'next-wave'))[0],404);assert.equal(singleReads,expiredSource);
 const renewed={...m,issuedRealMs:now-100,expiresRealMs:now+1200000,priorScopeDigest:m.scopeDigest,renewalApprovalReceipt:'fixture-independent-renewal'};renewed.scopeDigest=await initializationScopeDigest(renewed);
 const rp=await makeInitializationPlan(renewed);assert.deepEqual(rp.map(x=>[x.receiptId,x.approvalHash]),plan.map(x=>[x.receiptId,x.approvalHash]));
 const renewalPin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs','priorScopeDigest','renewalApprovalReceipt'].map(k=>[k,renewed[k]]))}),rh=make(renewalPin),re={...e,WORLD63_POP_INITIAL_SIMULATION_RENEWAL:'owner-approved-renewal-v1',WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(renewed)};
 // Neither an independently pinned scope nor the deployment flag is sufficient on its own.
 for(const flag of [undefined,'enabled',true]){
  const blocked={...re,WORLD63_POP_INITIAL_SIMULATION_RENEWAL:flag,XILE_DB:{prepare(){assert.fail('unexpected query')},batch(){assert.fail('unexpected batch')}}};
  assert.equal((await call(rh,'start',blocked))[0],404);
  assert.equal((await rh(request({method:'GET',href:host+path+'?feed='+formalPopulationInitializationFeed+'&view=control'}),blocked)).status,404);
 }
 assert.equal((await call(make(pin),'start',re))[0],404);
 assert.equal((await call(make(Object.freeze({...renewalPin,renewalApprovalReceipt:'wrong-receipt'})),'start',re))[0],404);
 assert.deepEqual(await all('SELECT count(*) n FROM world63_pop_initial_simulation_renewal_v1'),[{n:0}]);
 const pending=await call(rh,'status',re);assert.equal(pending[0],200,JSON.stringify(pending));assert.equal(pending[1].renewalRequired,true);assert.equal(pending[1].covered,1024);assert.equal(pending[1].continueAllowed,false);assert.equal((await call(rh,'next-wave',re))[0],409);assert.equal(singleReads,expiredSource);
 const wrong={...renewed,ranges:structuredClone(renewed.ranges)};wrong.ranges[2].firstOrdinal++;wrong.ranges[2].lastOrdinal++;wrong.scopeDigest=await initializationScopeDigest(wrong);
 const wrongPin=Object.freeze({...renewalPin,scopeDigest:wrong.scopeDigest});assert.equal((await call(make(wrongPin),'status',{...re,WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(wrong)}))[0],503);
 const registered=await call(rh,'start',re);assert.equal(registered[0],200,JSON.stringify(registered));assert.equal(registered[1].covered,1024);assert.equal(singleReads,expiredSource);assert.equal(registered[1].renewalRequired,false);
 // Turning the switch off cannot restore the prior head, even under a stale clock.
 const currentTime=now;now=m.issuedRealMs+100;
 assert.equal((await call(make(),'start',e))[0],503);
 now=currentTime;
 assert.equal((await call(rh,'next-wave',{...re,WORLD63_POP_INITIAL_SIMULATION_RENEWAL:undefined}))[0],404);
 await admit(plan[2],2);await run('UPDATE society_world SET version=version+1 WHERE singleton=1');const next=await call(rh,'next-wave',re);assert.equal(next[0],200,JSON.stringify(next));assert.equal(next[1].covered,1536);assert.equal(next[1].initializedSimulationActors,1535);assert.equal(next[1].complete,true);
 assert.deepEqual(await all('SELECT count(*) n FROM world63_pop_initial_simulation_job_v1'),[{n:1}]);assert.deepEqual(await all('SELECT count(*) n FROM world63_pop_initial_simulation_renewal_v1'),[{n:1}]);
 // Explicit terminal owner action does not delete old receipts; even an
 // independently verified fresh pin cannot reopen a terminated job.
 await run('INSERT INTO world63_pop_initial_simulation_termination_v1 VALUES(?,?,?)',m.jobId,'fixture-final-termination',now);
 const terminated=await call(rh,'status',re);assert.equal(terminated[1].terminated,true);assert.equal(terminated[1].continueAllowed,false);
 now=renewed.expiresRealMs+1000;const second={...renewed,issuedRealMs:now-100,expiresRealMs:now+1200000,priorScopeDigest:renewed.scopeDigest,renewalApprovalReceipt:'fixture-second-renewal'};second.scopeDigest=await initializationScopeDigest(second);
 const secondPin=Object.freeze({...renewalPin,scopeDigest:second.scopeDigest,priorScopeDigest:second.priorScopeDigest,renewalApprovalReceipt:second.renewalApprovalReceipt,issuedRealMs:second.issuedRealMs,expiresRealMs:second.expiresRealMs}),se={...re,WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(second)};
 const noRestart=await call(make(secondPin),'start',se);assert.equal(noRestart[0],409,JSON.stringify(noRestart));assert.equal(noRestart[1].terminated,true);
 assert.deepEqual(await all('SELECT count(*) n,sum(initialized_count) actors,sum(reserved_count) reserved FROM world63_pop_initial_simulation_partition_v1'),[{n:3,actors:1535,reserved:1}]);
 t.diagnostic(JSON.stringify({actualNativeD1:true,syntheticSourceOnly:true,exactUnion:1536,initialCovered1024:true,atomicMigrationRollback:true,priorWavePreserved:true,missingRenewalFlagDenied:true,elapsedScopeRejected:true,renewalNewIndependentReceipt:true,stateApprovalHashesUnchanged:true,noPriorReplay:true,late512AfterRenewal:true,terminatedCannotRestart:true,productionWrites:0}));
});
