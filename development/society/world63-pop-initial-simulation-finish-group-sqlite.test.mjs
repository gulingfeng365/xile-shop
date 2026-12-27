import {test} from 'node:test';
import {Script} from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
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

test('protected owner initializer exact prior/new union, late eligibility and grouped source',{timeout:420000},async t=>{
 // Native SQLite transaction-backed local D1-shaped adapter, entirely offline.
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());const counts={first:0,all:0,run:0,batch:0,statements:0};
 const db={prepare(sql){return {bind(...args){const stmt=sqlite.prepare(sql);const exec=()=>{counts.statements++;if(stmt.columns().length>0)return {success:true,results:stmt.all(...args).map(r=>({...r})),meta:{changes:0}};const x=stmt.run(...args);return {success:true,results:[],meta:{changes:Number(x.changes)}}};
 return {exec,async first(){counts.first++;return exec().results[0]??null},async all(){counts.all++;return exec()},async run(){counts.run++;return exec()}}},async run(){return this.bind().run()},async all(){return this.bind().all()}}},async batch(stmts){counts.batch++;sqlite.exec('BEGIN');try{const out=stmts.map(s=>(s.exec?s:s.bind()).exec());sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};
 const run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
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

 let now=1000000,groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0,revokeDuringArchive=false;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);if(revokeDuringArchive){revokeDuringArchive=false;await run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',m.jobId,'fixture-revoke',now)}return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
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
 const allEligible=process.env.INIT_FIXTURE_THREE_LANE==='1',firstWavePeople=allEligible?1536:1024;await admit(plan[0],0);await admit(plan[1],1);if(allEligible)await admit(plan[2],2);alreadyMaterialized=plan[0].firstOrdinal;const oldCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',oldCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const make=(approval=pin)=>createFormalPopulationInitializationControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make();
 const req=(op='status',who=owner,extra={})=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,...extra})});
 const call=async(fn=h,op='status',ee=e,who=owner,extra={})=>{const r=await fn(req(op,who,extra),ee);return [r.status,await r.json()]};
 assert.equal((await call(make(null)))[0],404);assert.equal((await call(h,'status',e,'unprivileged'))[0],403);assert.equal((await call(h,'start',e,owner,{receiptId:'forged'}))[0],400);
 // Preserve the R643 page fix and pre-journal database behavior.
 const ownerPage=()=>new Request(host+path+'?feed='+formalPopulationInitializationFeed+'&view=control',{headers:{'X-Fixture-Owner':owner,'Sec-Fetch-Site':'same-origin'}});
 const page=await h(ownerPage(),e);assert.equal(page.status,200);
 const script=(await page.text()).match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script?.includes('String.fromCharCode(10)'));assert.doesNotThrow(()=>new Script(script));
 const before=await call();assert.equal(before[0],200,JSON.stringify(before));assert.equal(before[1].eligible,firstWavePeople);assert.equal(before[1].covered,0);assert.equal(before[1].pendingEligibility,1536-firstWavePeople);
 const groupBefore=groupReads,sourceBefore=singleReads,bridgeBefore=bridgeReads,batchBefore=counts.batch,begin=performance.now();
 const start=await call(h,'start');const groupedWave={ms:performance.now()-begin,bridgeCalls:bridgeReads-bridgeBefore,dbBatches:counts.batch-batchBefore};assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].covered,firstWavePeople);assert.equal(start[1].initializedSimulationActors,firstWavePeople-1);assert.equal(start[1].canonicalOverlayReserved,1);assert.equal(start[1].continueAllowed,false);assert.equal(groupReads,groupBefore+1);assert.equal(singleReads,sourceBefore+firstWavePeople/512);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 assert.equal((await call(make(),'next-wave'))[0],409);
 if(!allEligible){await admit(plan[2],2);await run('UPDATE society_world SET version=version+1 WHERE singleton=1');
 const late=await call(make(),'status');assert.equal(late[1].eligible,1536);assert.equal(late[1].continueAllowed,true);
 const next=await call(make(),'next-wave');assert.equal(next[0],200,JSON.stringify(next));assert.equal(next[1].covered,1536);assert.equal(next[1].initializedSimulationActors,1535);assert.equal(next[1].complete,true);
 }else assert.equal(start[1].complete,true);
 const state=createFormalPopulationStateInitializer({c38:C});
 const qs=plan.map(x=>({...p,receiptId:x.receiptId}));
 const singleStart=performance.now(),singleBridge=bridgeReads,singleBatch=counts.batch;
 const individually=await Promise.all(qs.map(q=>state.readInitializedPartition(e,q,formalPopulationStateAuthority)));assert.ok(individually.every(Boolean));
 const singleProof={ms:performance.now()-singleStart,bridgeCalls:bridgeReads-singleBridge,dbBatches:counts.batch-singleBatch};assert.equal(singleProof.bridgeCalls,3);assert.equal(singleProof.dbBatches,3);
 let groupedProof=null,candidateGroup=typeof state.readInitializedPartitions==='function';
 if(candidateGroup){const bs=bridgeReads,ds=counts.batch,ts=performance.now(),values=await state.readInitializedPartitions(e,qs,formalPopulationStateAuthority);groupedProof={ms:performance.now()-ts,bridgeCalls:bridgeReads-bs,dbBatches:counts.batch-ds};assert.deepEqual(values,individually);assert.equal(groupedProof.bridgeCalls,1);assert.equal(groupedProof.dbBatches,1);
 const denyBefore=bridgeReads;assert.equal(await state.readInitializedPartitions(e,[qs[0],qs[0]],formalPopulationStateAuthority),null);assert.equal(await state.readInitializedPartitions(e,[qs[0],{...qs[1],manifestId:'f'.repeat(64)}],formalPopulationStateAuthority),null);assert.equal(await state.readInitializedPartitions(e,qs,Symbol('wrong')),null);assert.equal(bridgeReads,denyBefore);
 }
 let minor=plan[2].firstOrdinal;while(minor%4!==0)minor++;
 const person=await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority);assert.ok(person);assert.equal(person.cid,await generatedFormalCidProposal({...p,ordinal:minor}));assert.equal(person.simulationState.adultAtInitialization,false);assert.equal(person.simulationState.age,null);assert.equal(person.simulationState.actualEmployment,null);assert.equal(person.simulationState.household.actualHome,null);
 const moveOrdinal=plan[1].firstOrdinal+1,cid=await generatedFormalCidProposal({...p,ordinal:moveOrdinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,moveOrdinal,1,1,'8'.repeat(64),'generated-npc');
 const dynamic=await state.readState(e,{...p,ordinal:moveOrdinal},formalPopulationStateAuthority);assert.equal(dynamic.allowActivityPlanning,false);assert.equal(dynamic.simulationState.status,'canonical-overlay-reserved');
 if(candidateGroup){const dynamicGroup=await state.readInitializedPartitions(e,qs,formalPopulationStateAuthority);assert.ok(dynamicGroup);assert.equal(dynamicGroup[1].currentOverlayOrdinals.includes(moveOrdinal),true);revokeDuringArchive=true;assert.equal(await state.readInitializedPartitions(e,qs,formalPopulationStateAuthority),null);assert.equal(revokeDuringArchive,false)}else await run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',m.jobId,'fixture-revoke',now);
 const revoked=await call(make());assert.equal(revoked[1].revoked,true);assert.equal(revoked[1].continueAllowed,false);assert.equal(await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority),null);
 assert.deepEqual(await all('SELECT count(*) n,sum(initialized_count) actors,sum(reserved_count) reserved FROM world63_pop_initial_simulation_partition_v1'),[{n:3,actors:1535,reserved:1}]);
 // Native post-commit lost response during reservation: no source request,
 // no state, no automatic retry; reconciliation is read-only and unresolved.
 const district=ds[3],range={originDistrict:district.district,firstOrdinal:district.ordinalFirst+2048,lastOrdinal:district.ordinalFirst+2559,campaignId:'fixture-lost-review',approvalId:'fixture-lost-admit'};
 const lm={...m,jobId:'fixture-lost-init',migrationApprovalReceipt:'fixture-lost-schema',initializationApprovalReceipt:'fixture-lost-owner',approvedCount:512,ranges:[range]};lm.scopeDigest=await initializationScopeDigest(lm);const lp=await makeInitializationPlan(lm);await admit(lp[0],3);
 const lpin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,lm[k]]))}),lh=make(lpin),le={...e,WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(lm)};
 const tagged=new WeakSet();let loss=0;const wrapped={prepare(sql){const underlying=db.prepare(sql);return {bind(...args){const x=underlying.bind(...args);if(sql.startsWith('INSERT INTO world63_pop_initial_simulation_wave_v1'))tagged.add(x);return x}}},async batch(stmts){if(!loss&&stmts.some(x=>tagged.has(x))){loss++;await db.batch(stmts);throw Error('fixture response lost after native commit')}return db.batch(stmts)}};
 const priorSource=singleReads,ambiguous=await call(lh,'start',{...le,XILE_DB:wrapped});assert.equal(ambiguous[0],409,JSON.stringify(ambiguous));assert.equal(loss,1);assert.equal(singleReads,priorSource);
 const uncertain=await call(lh,'status',le);assert.equal(uncertain[1].quarantined,true);assert.equal(uncertain[1].reconcileAllowed,true);assert.equal(uncertain[1].covered,0);assert.equal((await call(lh,'next-wave',le))[0],409);assert.equal((await call(lh,'reconcile',le))[0],409);assert.equal(singleReads,priorSource);
 // A partial migration, unverifiable probe or replaced guard must never
 // fall through to the old path. No renewal can replay a lost response.
 const previous=now;now=lm.expiresRealMs+1000;
 const renewed={...lm,issuedRealMs:now-100,expiresRealMs:now+1200000,priorScopeDigest:lm.scopeDigest,renewalApprovalReceipt:'fixture-journal-renewal'};
 renewed.scopeDigest=await initializationScopeDigest(renewed);
 const rh=make(Object.freeze({...lpin,scopeDigest:renewed.scopeDigest,issuedRealMs:renewed.issuedRealMs,expiresRealMs:renewed.expiresRealMs,priorScopeDigest:renewed.priorScopeDigest,renewalApprovalReceipt:renewed.renewalApprovalReceipt}));
 const re={...le,WORLD63_POP_INITIAL_SIMULATION_RENEWAL:'owner-approved-renewal-v1',WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(renewed)};
 const blocked=async()=>{assert.equal((await rh(ownerPage(),re)).status,503);assert.equal((await call(rh,'start',re))[0],503);assert.equal(singleReads,priorSource)};
 await blocked();
 const ddl=split('./world63-pop-initial-simulation-renewal-candidate.sql');assert.equal(ddl.length,9);
 await db.batch(ddl.slice(0,-1).map(sql=>db.prepare(sql)));await blocked();
 now=previous;assert.equal((await call(lh,'status',le))[0],503);now=lm.expiresRealMs+1000;
 await db.prepare(ddl.at(-1)).run();
 for(const alter of [()=>({success:false,results:[]}),r=>{r.results[0].sql='CREATE TRIGGER invalid';return r}]){
  const faulty={...db,prepare(sql){
   if(!sql.includes('sqlite_master'))return db.prepare(sql);
   return {bind(...args){return {async all(){return alter(await db.prepare(sql).bind(...args).all())}}}};
  }};
  assert.equal((await call(rh,'start',{...re,XILE_DB:faulty}))[0],503);
 }
 assert.equal((await rh(ownerPage(),re)).status,200);
 const pending=await call(rh,'status',re);assert.equal(pending[0],200);assert.equal(pending[1].renewalRequired,true);
 assert.deepEqual(await all('SELECT count(*) n FROM world63_pop_initial_simulation_renewal_v1'),[{n:0}]);
 now=previous;
 await run('INSERT INTO world63_pop_initial_simulation_termination_v1 VALUES(?,?,?)',lm.jobId,'fixture-terminal',now);
 const terminal=await call(lh,'status',le);assert.equal(terminal[1].terminated,true);assert.equal(terminal[1].reconcileAllowed,false);
 assert.equal((await call(lh,'reconcile',le))[0],409);assert.equal(singleReads,priorSource);
 t.diagnostic(JSON.stringify({actualNativeSQLite:true,legacySchema:true,malformedJournalDenied:true,terminationWithSwitchOff:true,ownerScriptParses:true,syntheticSourceOnly:true,exactUnion:1536,groupedWave,singleProof,groupedProof,candidateGroup,samePartitionProjection:candidateGroup,revokedDuringArchiveDenied:candidateGroup,firstWavePeople,lateEligibility512:!allEligible,groupReads:groupReads-groupBefore,initialized:1535,preservedCanonical:1,ordinaryVersionAdvance:true,minorVerified:true,dynamicOverlay:true,revoked:true,reservationResponseLossNoSource:true,noOtherDomainChangesDuringInitialization:true,productionWrites:0}));
});
