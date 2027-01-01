import {test} from 'node:test';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
if(!process.env.INITIAL_SIMULATION_OLD_RUNTIME||!process.env.INITIAL_SIMULATION_NEW_RUNTIME)throw Error('exact old/new packed runtime paths required');
const oldRuntime=await import(pathToFileURL(process.env.INITIAL_SIMULATION_OLD_RUNTIME).href),newRuntime=await import(pathToFileURL(process.env.INITIAL_SIMULATION_NEW_RUNTIME).href);
const {createFormalPopulationInitializationControl,formalPopulationInitializationFeed,initializationScopeDigest,makeInitializationPlan,parseInitializationScope}=oldRuntime;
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
 const {Miniflare,convertV4MiniflareOptions}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-init-finish-native-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',workers:[{name:'fixture',modules:true,script:"export default {fetch(){return new Response('fixture only')}}",outboundService:'deny-egress',d1Databases:{DB:'synthetic-initializer-finish'},d1Persist:persistent},{name:'deny-egress',modules:true,script:"export default {fetch(){return new Response('network denied',{status:403})}}",outboundService:{network:{allow:['127.0.0.1/32'],deny:[]}}}]};
 // The V5 converter supports a local deny handler in place of V4 network rules.
 if(convertV4MiniflareOptions)options.workers[1].outboundService=()=>new Response('network denied',{status:403});
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(async()=>{await mf.dispose().catch(()=>{});rmSync(persistent,{recursive:true,force:true})});
 const nativeDb=await mf.getD1Database('DB','fixture'),counts={batch:0},db={prepare:s=>nativeDb.prepare(s),async batch(stmts){counts.batch++;return nativeDb.batch(stmts)}},run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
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
 const ranges=ds.slice(0,6).map((d,i)=>({originDistrict:d.district,firstOrdinal:d.ordinalFirst+1024,lastOrdinal:d.ordinalFirst+1535,campaignId:i===0?null:'fixture-init-review-'+i,approvalId:i===0?null:'fixture-init-admit-'+i})).sort((a,b)=>a.originDistrict<b.originDistrict?-1:1);
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:3072,ranges};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=JSON.stringify(m);
 const plan=await makeInitializationPlan(m);assert.equal(plan.length,6);assert.equal(new Set(plan.map(x=>x.receiptId)).size,6);assert.ok(await parseInitializationScope(e.WORLD63_POP_INITIAL_SIMULATION_SCOPE,now));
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
 await admit(plan[0],0);await admit(plan[1],1);await admit(plan[2],2);alreadyMaterialized=plan[0].firstOrdinal;const oldCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',oldCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const make=(approval=pin,rt=oldRuntime)=>rt.createFormalPopulationInitializationControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make(),newControl=make(pin,newRuntime);
 const req=(op='status',who=owner,extra={})=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,...extra})});
 const call=async(fn=h,op='status',ee=e,who=owner,extra={})=>{const r=await fn(req(op,who,extra),ee);return [r.status,await r.json()]};
 assert.equal((await call(make(null)))[0],404);assert.equal((await call(h,'status',e,'unprivileged'))[0],403);assert.equal((await call(h,'start',e,owner,{receiptId:'forged'}))[0],400);
 const getPage=new Request(host+path+'?feed='+formalPopulationInitializationFeed+'&view=control',{headers:{'X-Fixture-Owner':owner,'Sec-Fetch-Site':'same-origin'}}),pageResponse=await newControl(getPage,e);assert.equal(pageResponse.status,200);const html=await pageResponse.text(),scriptText=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)?.[1];assert.ok(scriptText);new Script(scriptText);assert.match(scriptText,/String\.fromCharCode\(10\)/);
 const before=await call();assert.equal(before[0],200,JSON.stringify(before));assert.equal(before[1].eligible,1536);assert.equal(before[1].covered,0);assert.equal(before[1].pendingEligibility,1536);
 const groupBefore=groupReads,sourceBefore=singleReads,b1=bridgeReads,d1=counts.batch,t1=performance.now();
 const start=await call(h,'start'),oldWave={ms:performance.now()-t1,bridgeCalls:bridgeReads-b1,dbBatches:counts.batch-d1};assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].covered,1536);assert.equal(start[1].initializedSimulationActors,1535);assert.equal(start[1].canonicalOverlayReserved,1);assert.equal(start[1].continueAllowed,false);assert.equal(groupReads,groupBefore+1);assert.equal(singleReads,sourceBefore+3);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 assert.equal((await call(make(),'next-wave'))[0],409);
 const jobBefore=await all('SELECT * FROM world63_pop_initial_simulation_job_v1'),wavesBefore=await all('SELECT * FROM world63_pop_initial_simulation_wave_v1'),partitionsBefore=await all('SELECT * FROM world63_pop_initial_simulation_partition_v1 ORDER BY receipt_id');assert.equal(jobBefore.length,1);assert.equal(wavesBefore.length,1);assert.equal(partitionsBefore.length,3);
 await admit(plan[3],3);await admit(plan[4],4);await admit(plan[5],5);await run('UPDATE society_world SET version=version+1 WHERE singleton=1');
 const late=await call(newControl,'status');assert.equal(late[1].eligible,3072);assert.equal(late[1].covered,1536);assert.equal(late[1].continueAllowed,true);assert.equal(late[1].startAllowed,false);assert.equal((await call(newControl,'start'))[0],409);
 const b2=bridgeReads,d2=counts.batch,t2=performance.now(),source2=singleReads;
 const next=await call(newControl,'next-wave'),newWave={ms:performance.now()-t2,bridgeCalls:bridgeReads-b2,dbBatches:counts.batch-d2};assert.equal(next[0],200,JSON.stringify(next));assert.equal(next[1].covered,3072);assert.equal(next[1].newWaveCovered,1536);assert.equal(next[1].initializedSimulationActors,3071);assert.equal(next[1].complete,true);assert.equal(singleReads,source2+3);
 const oldResult=await call(make(),'status');assert.equal(oldResult[1].complete,true);assert.equal(oldResult[1].covered,3072);assert.deepEqual(await all('SELECT * FROM world63_pop_initial_simulation_job_v1'),jobBefore);assert.equal((await all('SELECT * FROM world63_pop_initial_simulation_wave_v1')).length,2);assert.equal((await all('SELECT * FROM world63_pop_initial_simulation_wave_outcome_v1')).length,2);const allPart=await all('SELECT * FROM world63_pop_initial_simulation_partition_v1 ORDER BY receipt_id');assert.equal(allPart.length,6);for(const a of partitionsBefore)assert.deepEqual(allPart.find(x=>x.receipt_id===a.receipt_id),a);assert.equal((await all('SELECT * FROM world63_pop_initial_simulation_approval_v1')).length,6);assert.equal((await call(newControl,'next-wave'))[0],409);
 const state=createFormalPopulationStateInitializer({c38:C});
 const qs=plan.slice(0,3).map(x=>({...p,receiptId:x.receiptId})),b3=bridgeReads,d3=counts.batch,t3=performance.now(),individually=await Promise.all(qs.map(q=>state.readInitializedPartition(e,q,formalPopulationStateAuthority))),singleProof={ms:performance.now()-t3,bridgeCalls:bridgeReads-b3,dbBatches:counts.batch-d3};assert.ok(individually.every(Boolean));assert.equal(singleProof.bridgeCalls,3);assert.equal(singleProof.dbBatches,3);
 const b4=bridgeReads,d4=counts.batch,t4=performance.now(),values=await state.readInitializedPartitions(e,qs,formalPopulationStateAuthority),groupedProof={ms:performance.now()-t4,bridgeCalls:bridgeReads-b4,dbBatches:counts.batch-d4};assert.deepEqual(values,individually);assert.equal(groupedProof.bridgeCalls,1);assert.equal(groupedProof.dbBatches,1);
 let minor=plan[2].firstOrdinal;while(minor%4!==0)minor++;
 const person=await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority);assert.ok(person);assert.equal(person.cid,await generatedFormalCidProposal({...p,ordinal:minor}));assert.equal(person.simulationState.adultAtInitialization,false);assert.equal(person.simulationState.age,null);assert.equal(person.simulationState.actualEmployment,null);assert.equal(person.simulationState.household.actualHome,null);
 const moveOrdinal=plan[1].firstOrdinal+1,cid=await generatedFormalCidProposal({...p,ordinal:moveOrdinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,moveOrdinal,1,1,'8'.repeat(64),'generated-npc');
 const dynamic=await state.readState(e,{...p,ordinal:moveOrdinal},formalPopulationStateAuthority);assert.equal(dynamic.allowActivityPlanning,false);assert.equal(dynamic.simulationState.status,'canonical-overlay-reserved');
 revokeDuringArchive=true;assert.equal(await state.readInitializedPartitions(e,qs,formalPopulationStateAuthority),null);assert.equal(revokeDuringArchive,false);
 const revoked=await call(make());assert.equal(revoked[1].revoked,true);assert.equal(revoked[1].continueAllowed,false);assert.equal(await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority),null);
 assert.deepEqual(await all('SELECT count(*) n,sum(initialized_count) actors,sum(reserved_count) reserved FROM world63_pop_initial_simulation_partition_v1'),[{n:6,actors:3071,reserved:1}]);
 // Native post-commit lost response during reservation: no source request,
 // no state, no automatic retry; reconciliation is read-only and unresolved.
 const district=ds[6],range={originDistrict:district.district,firstOrdinal:district.ordinalFirst+2048,lastOrdinal:district.ordinalFirst+2559,campaignId:'fixture-lost-review',approvalId:'fixture-lost-admit'};
 const lm={...m,jobId:'fixture-lost-init',migrationApprovalReceipt:'fixture-lost-schema',initializationApprovalReceipt:'fixture-lost-owner',approvedCount:512,ranges:[range]};lm.scopeDigest=await initializationScopeDigest(lm);const lp=await makeInitializationPlan(lm);await admit(lp[0],3);
 const lpin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,lm[k]]))}),lh=make(lpin),le={...e,WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(lm)};
 const tagged=new WeakSet();let loss=0;const wrapped={prepare(sql){const underlying=db.prepare(sql);return {bind(...args){const x=underlying.bind(...args);if(sql.startsWith('INSERT INTO world63_pop_initial_simulation_wave_v1'))tagged.add(x);return x}}},async batch(stmts){if(!loss&&stmts.some(x=>tagged.has(x))){loss++;await db.batch(stmts);throw Error('fixture response lost after native commit')}return db.batch(stmts)}};
 const priorSource=singleReads,ambiguous=await call(lh,'start',{...le,XILE_DB:wrapped});assert.equal(ambiguous[0],409,JSON.stringify(ambiguous));assert.equal(loss,1);assert.equal(singleReads,priorSource);
 const uncertain=await call(lh,'status',le);assert.equal(uncertain[1].quarantined,true);assert.equal(uncertain[1].reconcileAllowed,true);assert.equal(uncertain[1].covered,0);assert.equal((await call(lh,'next-wave',le))[0],409);assert.equal((await call(lh,'reconcile',le))[0],409);assert.equal(singleReads,priorSource);
 t.diagnostic(JSON.stringify({actualNativeD1:true,syntheticSourceOnly:true,exactUnion:3072,oldFirstWave1536:true,resumedNewWave1536:true,oldReadsNewComplete:true,immutableOldPartitions:true,jobNotRecreated:true,oldWave,newWave,singleProof,groupedProof,revocationDuringArchiveDenied:true,htmlScriptParses:true,groupReads:groupReads-groupBefore,initialized:3071,preservedCanonical:1,ordinaryVersionAdvance:true,minorVerified:true,dynamicOverlay:true,revoked:true,reservationResponseLossNoSource:true,noOtherDomainChangesDuringInitialization:true,productionWrites:0}));
});
