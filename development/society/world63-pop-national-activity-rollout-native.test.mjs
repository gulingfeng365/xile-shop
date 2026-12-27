import {test} from 'node:test';
import {previousWindows,makeNationalQualificationRanges,nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
import {makeNationalInitializationRanges} from './world63-pop-initial-simulation-control.mjs';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const {createFormalPopulationInitializationControl,formalPopulationInitializationFeed,initializationScopeDigest,makeInitializationPlan,parseInitializationScope,encodeNationalInitializationScope}=process.env.INITIAL_SIMULATION_CONTROL_RUNTIME?await import(pathToFileURL(process.env.INITIAL_SIMULATION_CONTROL_RUNTIME).href):await import('./world63-pop-initial-simulation-control.mjs');
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
const {createFormalBulkSchedulerPilotControl,formalBulkSchedulerPilotFeed,formalBulkSchedulerPilotScopeDigest,parseFormalBulkSchedulerPilotScope}=process.env.FORMAL_BULK_PILOT_RUNTIME?await import(pathToFileURL(process.env.FORMAL_BULK_PILOT_RUNTIME).href):await import('./world63-pop-formal-bulk-scheduler-pilot-control.mjs');
import {formalBulkManifestHash} from './world63-pop-bulk-scheduler.mjs';
import {performance} from 'node:perf_hooks';
import {createServer} from 'node:http';import {spawn} from 'node:child_process';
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

test('exact packed initializer + clock inspect with writer OFF + activity owner, true initialized receipt progression',{timeout:process.env.FORMAL_ACTIVITY_BROWSER==='1'?480000:180000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const persistent=mkdtempSync(join(tmpdir(),'formal-bulk-owner-pilot-fixture-')),options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local test only')}}",d1Databases:{DB:'synthetic-formal-bulk-owner-pilot'},d1Persist:persistent};
 const mf=new Miniflare(options);t.after(async()=>{await mf.dispose().catch(()=>{});rmSync(persistent,{recursive:true,force:true})});
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 await db.batch(defs.map(s=>db.prepare(s)));
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs,tick:Math.floor(worldMs/14400000)}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 const ds=populationIndexInfo().districts;assert.equal(ds.length,296);
 for(let i=0;i<ds.length;i+=32)await db.batch(ds.slice(i,i+32).map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 const reviewDDL=split('./world63-pop-compact-identity-review-candidate.sql'),admissionDDL=split('./world63-pop-compact-simulation-admission-candidate.sql');assert.equal(reviewDDL.length,12);assert.equal(admissionDDL.length,11);
 await db.batch([...reviewDDL,...admissionDDL].map(s=>db.prepare(s)));
 await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const originalBeforeFixture=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 await db.batch(split('./world63-pop-bulk-scheduler-candidate.sql').map(s=>db.prepare(s)));

 let now=Date.now(),groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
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
 const ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:600000,ranges};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 const compactWire=process.env.FORMAL_ACTIVITY_COMPACT_INIT==='1';if(compactWire){assert.equal(typeof encodeNationalInitializationScope,'function');const wire=await encodeNationalInitializationScope(m);assert.ok(wire.scopeTextBytes<5000);e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=wire.scopeText;assert.equal(JSON.stringify(await parseInitializationScope(wire.scopeText,now)),JSON.stringify(m))}else e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=JSON.stringify(m);
 const fullPlan=await makeInitializationPlan(m);assert.equal(fullPlan.length,1322);assert.equal(new Set(fullPlan.map(x=>x.receiptId)).size,1322);const distinct=new Set(),plan=[];for(const v of fullPlan){if(v.campaignId===null&&v.count===512&&!distinct.has(v.originDistrict)&&plan.length<3){distinct.add(v.originDistrict);plan.push(v)}}assert.equal(plan.length,3);assert.ok(await parseInitializationScope(e.WORLD63_POP_INITIAL_SIMULATION_SCOPE,now));
 await db.batch(split('./world63-pop-initial-simulation-state-candidate.sql').map(s=>db.prepare(s)));await db.batch(split('./world63-pop-initial-simulation-control-candidate.sql').map(s=>db.prepare(s)));
 async function admit(r,i){
 const q={...p,worldVersion,worldMs,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,count:512},campaignId=r.campaignId??'fixture-prior-review-'+i,approvalId=r.approvalId??'fixture-prior-admit-'+i,approvalReceipt='fixture-review-'+i,lastOrdinal=q.firstOrdinal+511;
 const v=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);assert.ok(proof);assert.equal(proof.receiptId,r.receiptId);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-admission-'+i},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);
 }
 await admit(plan[0],0);await admit(plan[1],1);alreadyMaterialized=plan[0].firstOrdinal;const oldCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',oldCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');for(let ordinal=24999998;ordinal<=25000000;ordinal++){const cid=await generatedFormalCidProposal({...p,ordinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,ordinal,1,2,'8'.repeat(64),'generated-npc');}
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const make=(approval=pin)=>createFormalPopulationInitializationControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make();
 const req=(op='status',who=owner,extra={})=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op,...extra})});
 const call=async(fn=h,op='status',ee=e,who=owner,extra={})=>{const r=await fn(req(op,who,extra),ee);return [r.status,await r.json()]};
 assert.equal((await call(make(null)))[0],404);assert.equal((await call(h,'status',e,'unprivileged'))[0],403);assert.equal((await call(h,'start',e,owner,{receiptId:'forged'}))[0],400);
 const before=await call();assert.equal(before[0],200,JSON.stringify(before));assert.equal(before[1].eligible,1024);assert.equal(before[1].covered,0);assert.equal(before[1].pendingEligibility,598976);
 const groupBefore=groupReads,sourceBefore=singleReads;
 const start=await call(h,'start');assert.equal(start[0],200,JSON.stringify(start));assert.equal(start[1].covered,1024);assert.equal(start[1].initializedSimulationActors,1023);assert.equal(start[1].canonicalOverlayReserved,1);assert.equal(start[1].continueAllowed,false);assert.equal(groupReads,groupBefore+1);assert.equal(singleReads,sourceBefore+2);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 assert.equal((await call(make(),'next-wave'))[0],409);
 await admit(plan[2],2);await run('UPDATE society_world SET version=version+1 WHERE singleton=1');
 const late=await call(make(),'status');assert.equal(late[1].eligible,1536);assert.equal(late[1].continueAllowed,true);
 const next=await call(make(),'next-wave');assert.equal(next[0],200,JSON.stringify(next));assert.equal(next[1].covered,1536);assert.equal(next[1].initializedSimulationActors,1535);assert.equal(next[1].complete,false);
 const state=createFormalPopulationStateInitializer({c38:C});
 let minor=plan[2].firstOrdinal;while(minor%4!==0)minor++;
 const person=await state.readState(e,{...p,ordinal:minor},formalPopulationStateAuthority);assert.ok(person);assert.equal(person.cid,await generatedFormalCidProposal({...p,ordinal:minor}));assert.equal(person.simulationState.adultAtInitialization,false);assert.equal(person.simulationState.age,null);assert.equal(person.simulationState.actualEmployment,null);assert.equal(person.simulationState.household.actualHome,null);

 const {createFormalActivityOwnerRuntime,formalActivityOwnerFeed,formalActivityOwnerScopeDigest}=await import(pathToFileURL(process.env.FORMAL_ACTIVITY_OWNER_RUNTIME).href);
 const {createFormalWorldCatchupRuntime}=await import(pathToFileURL(process.env.FORMAL_WORLD_CATCHUP_RUNTIME).href);
 const duration=7200000,target=worldMs+duration,historical=process.env.FORMAL_ACTIVITY_HISTORICAL_CYCLE==='1',settled=historical?target+60000:target;
 let officialWorld=historical?settled+600000:target,writeAttempts=0;const readClock=async()=>({protocol:'world63-dual-phase-v1',worldMs:officialWorld,motionMs:officialWorld,revision:1,paused:false,rate:1.5});
 const forbidden=()=>{writeAttempts++;throw Error('read-only inspect must never invoke formal world writer')};
 const clock=createFormalWorldCatchupRuntime({authorize:async r=>r.headers.get('X-Fixture-Owner'),readClock,readState:forbidden,writeState:forbidden,validWorld63:forbidden,advance:forbidden,beginWorld63LifeCommit:forbidden,finishWorld63LifeCommit:forbidden,shiftMs:14400000});
 const scope={mode:'formal-national-pop-activity-control-v1',jobId:'fixture-national-activity',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-activity-schema',activityApprovalReceipt:'fixture-owner-activity',initializationJobId:m.jobId,initializationApprovalId:m.jobId,issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:600000,sourcePlanDigest:await nationalQualificationRangeDigest(),startWorldMs:worldMs,endWorldMs:historical?target:target+duration,minimumActivityMs:duration};scope.scopeDigest=await formalActivityOwnerScopeDigest(scope);
 const activityPin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','initializationJobId','initializationApprovalId','issuedRealMs','expiresRealMs'].map(k=>[k,scope[k]]))});
 const makeActivity=()=>createFormalActivityOwnerRuntime({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,readClock,readProcessedClock:env=>clock.inspect(env),activityDeploymentApproval:activityPin,initializationDeploymentApproval:pin,now:()=>now});
 const activityEnv={...e,WORLD63_POP_INITIAL_SIMULATION_SCOPE:undefined,WORLD63_FORMAL_CATCHUP_MODE:historical?'owner-approved-formal-world-catchup-v1':'disabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE:JSON.stringify(scope)};
 let signed=null,signer=null;
 if(historical){
  const pair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
  activityEnv.WORLD63_FORMAL_CATCHUP_OWNER_KEY=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
  const signedKeys=['domain','approvalId','epochId','epochAt','issuedRealMs','expiresRealMs','throughWorldMs','allowScheduled'];
  signer=async s=>JSON.stringify({scope:s,signature:hex(await crypto.subtle.sign('Ed25519',pair.privateKey,new TextEncoder().encode(JSON.stringify(signedKeys.map(k=>s[k])))))});
  signed={domain:'formal-world-idle-catchup-v1',approvalId:'fixture-signed-normal-catchup',epochId:p.epochId,epochAt:p.epochAt,issuedRealMs:now-1000,expiresRealMs:now+1200000,throughWorldMs:settled,allowScheduled:false};
  activityEnv.WORLD63_FORMAL_CATCHUP_SCOPE=await signer(signed);
 }
 await db.batch(split('./world63-pop-national-daily-activity-candidate.sql').map(s=>db.prepare(s)));
 const activity=(op='status',env=activityEnv,handler=makeActivity())=>handler(new Request(host+path+'?feed='+formalActivityOwnerFeed,{method:op==='status'?'GET':'POST',headers:{'X-Fixture-Owner':owner,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},...(op==='status'?{}:{body:JSON.stringify({op})})}),env);
 const callActivity=async(...a)=>{const r=await activity(...a);return [r.status,await r.json()]};
 const previousClosed=await callActivity('status',{...activityEnv,WORLD63_POP_INITIAL_SIMULATION_SCOPE:JSON.stringify(m)});assert.equal(previousClosed[0],404);
 let [code,v]=await callActivity();assert.equal(code,200,JSON.stringify(v));assert.equal(v.eligiblePersistedPeople,1536);assert.equal(v.initializedSimulationActors,1535);assert.equal(v.canonicalReserveAtInitialization,1);assert.equal(v.distinctActorsAtLatestCommittedTicks,0);assert.equal(v.approvedScopePeople,600000);
 const firstClock=await clock.inspect(activityEnv);assert.equal(firstClock.ok,true,JSON.stringify(firstClock));assert.equal(firstClock.readyForActualActivities,false);assert.equal(firstClock.clockWrites,0);
 [code,v]=await callActivity('next-wave');assert.equal(code,409,JSON.stringify(v));assert.equal(v.code,'ordinary-committed-world-clock-catchup-needed');assert.equal(writeAttempts,0);
 if(!historical){const deniedWriter=await clock.fetch(new Request(host+'/api/world/world63/society/formal-world-catchup/control',{method:'POST'}),activityEnv);assert.equal(deniedWriter.status,404)}
 // Synthetic fixture models committed normal elapsed cursor/receipts, not a
 // production writer operation. Historical requires actual durable signed-
 // ceiling-compatible deterministic receipt, not just an advanced clock.
 const prior=(await all('SELECT version FROM society_world WHERE singleton=1'))[0].version;
 if(historical){
  await run("INSERT INTO society_receipts VALUES('','fixture-prior-ordinary-tick','tick',0,?,?)",prior,worldMs);
  const boundary=(Math.floor(worldMs/14400000)+1)*14400000;assert.ok(boundary<settled);
  await run('UPDATE society_world SET version=?,body=? WHERE singleton=1',prior+2,JSON.stringify({format:2,now:settled,tick:Math.floor(settled/14400000)}));
  const missing=await callActivity('next-wave');assert.equal(missing[0],409,JSON.stringify(missing));assert.equal((await all('SELECT count(*) n FROM world63_pop_activity_tick_v1'))[0].n,0);
  await run("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)",'formal-idle-catchup:'+hash([p.epochId,p.epochAt,prior,worldMs,boundary]),prior+1,boundary);
  await run("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)",'formal-idle-catchup:'+hash([p.epochId,p.epochAt,prior+1,boundary,settled]),prior+2,settled);
  const bad=JSON.parse(activityEnv.WORLD63_FORMAL_CATCHUP_SCOPE);bad.signature=(bad.signature[0]==='0'?'1':'0')+bad.signature.slice(1);
  assert.equal((await callActivity('next-wave',{...activityEnv,WORLD63_FORMAL_CATCHUP_SCOPE:JSON.stringify(bad)}))[0],409);
  assert.equal((await callActivity('next-wave',{...activityEnv,WORLD63_FORMAL_CATCHUP_SCOPE:await signer({...signed,allowScheduled:true})}))[0],409);
  assert.equal((await callActivity('next-wave',{...activityEnv,WORLD63_FORMAL_CATCHUP_SCOPE:await signer({...signed,expiresRealMs:now-1})}))[0],409);
  assert.equal((await callActivity('next-wave',{...activityEnv,WORLD63_FORMAL_CATCHUP_SCOPE:await signer({...signed,throughWorldMs:target-1})}))[0],409);
  officialWorld=settled-1;assert.equal((await callActivity('next-wave'))[0],409);officialWorld=settled+600000;
 }else await run('UPDATE society_world SET version=version+1,body=? WHERE singleton=1',JSON.stringify({format:2,now:target,tick:Math.floor(target/14400000)}));
 const secondClock=await clock.inspect(activityEnv);assert.equal(secondClock.ok,true,JSON.stringify(secondClock));assert.equal(secondClock.readyForActualActivities,!historical);assert.equal(secondClock.processedWorldMs,settled);assert.equal(writeAttempts,0);
 const durableJob=await all('SELECT manifest_json,scope_digest FROM world63_pop_initial_simulation_job_v1 WHERE job_id=?',m.jobId);assert.deepEqual(durableJob,[{manifest_json:JSON.stringify(m),scope_digest:m.scopeDigest}]);
 const unchanged=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 if(process.env.FORMAL_ACTIVITY_BROWSER==='1'){assert.equal(historical,true);
 const handler=makeActivity(),browserPath='/api/world/world63/society?feed='+formalActivityOwnerFeed;
 const denied=await handler(new Request(host+browserPath,{headers:{Accept:'text/html','X-Fixture-Owner':'anonymous'}}),activityEnv);assert.equal(denied.status,403);assert.match(denied.headers.get('content-type'),/application\/json/);
 const server=createServer(async(req,res)=>{try{assert.equal(req.url,browserPath);const chunks=[];for await(const ch of req)chunks.push(ch);const localOrigin='http://127.0.0.1:'+server.address().port;if(req.method==='POST')assert.equal(req.headers.origin,localOrigin);const r=await handler(new Request(host+req.url,{method:req.method,headers:{'X-Fixture-Owner':owner,Accept:req.headers.accept||'',...(req.method==='POST'?{Origin:host,'X-Xile-Map-Mode':req.headers['x-xile-map-mode'],'Content-Type':req.headers['content-type']}:{} )},...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),activityEnv);if(req.method==='POST')await new Promise(r=>setTimeout(r,700));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){res.writeHead(500);res.end(String(e))}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));try{await new Promise((resolve,reject)=>{const child=spawn('python',[fileURLToPath(new URL('./world63-pop-national-activity-browser.test.py',import.meta.url)),'http://127.0.0.1:'+server.address().port+browserPath],{stdio:['ignore','pipe','pipe']});let out='',err='';child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);child.on('exit',n=>{t.diagnostic(out);if(n)reject(Error(err));else resolve()})})}finally{await new Promise(r=>server.close(r))}
 [code,v]=await callActivity('next-wave');assert.equal(code,200,JSON.stringify(v));assert.equal(v.confirmedNewTicks,0);
 }else{ [code,v]=await callActivity('next-wave');assert.equal(code,200,JSON.stringify(v));assert.equal(v.confirmedNewTicks,3);}
assert.equal(v.distinctActorsAtLatestCommittedTicks,1535);assert.equal(v.actorsWithMinimumCommittedDuration,1535);assert.equal(v.initializedSimulationActors,1535);assert.equal(v.eligiblePersistedPeople,1536);assert.equal(v.actualCurrentPhysicalPresence,null);if(historical){assert.equal(v.activityClockMode,'historical-first-cycle-committed');assert.equal(v.historicalFirstCycleOnly,true);assert.equal(v.currentContinuousSimulationProven,false);assert.equal(v.frozenActivityWindowEndWorldMs,target)}
 [code,v]=await callActivity('next-wave');assert.equal(code,200,JSON.stringify(v));assert.equal(v.confirmedNewTicks,0);assert.equal(v.distinctActorsAtLatestCommittedTicks,1535);assert.deepEqual(await all('SELECT COUNT(*) n,SUM(active_count*(through_world_ms-from_world_ms)) personMs FROM world63_pop_activity_tick_v1'),[{n:3,personMs:1535*duration}]);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),unchanged);assert.equal((await all('SELECT * FROM society_pop_members')).length,4);assert.equal(writeAttempts,0);
 // Same native persisted initialization and activity receipts power a local
 // view, not merely an independently mocked scheduler response.
 if(process.env.FORMAL_COMMITTED_SCENE_NATIVE==='1'){
  const {createCommittedLocalSceneReader,committedLocalSceneAuthority,committedSceneOrdinals,annotateCommittedScenePlan}=await import('./world63-pop-committed-local-scene.mjs');
  const {modelDailyActivity}=await import('./world63-pop-national-daily-activity.mjs');
  const reader=createCommittedLocalSceneReader({c38:C}),sceneScope={epochId:p.epochId,epochAt:p.epochAt,worldVersion:secondClock.worldVersion??worldVersion+1,worldMs:officialWorld};
  const d=populationIndexInfo().districts.find(x=>x.district===plan[0].originDistrict),origin={district:d.district,city:d.city,index:0,count:1,anchorKey:'fixture-public-tile',slot:0,slots:1};
  const local=reader.open(e,sceneScope,committedLocalSceneAuthority);
  assert.ok(local);assert.equal(reader.open(e,sceneScope,Symbol('untrusted')),null);
  const ordinals=Array.from({length:20},(_,i)=>plan[0].firstOrdinal+i+1);
  const ordinal=ordinals.find(o=>!['rest','self_care'].includes(modelDailyActivity(o,o%4!==0,worldMs,target).activity));assert.ok(ordinal);
  const proof=await local.find(ordinal,origin);assert.ok(proof,JSON.stringify({ordinal,sceneScope,target,origin,activity:modelDailyActivity(ordinal,ordinal%4!==0,worldMs,target)}));
  assert.equal(proof.cid,await generatedFormalCidProposal({...p,ordinal}));assert.equal(proof.asOfWorldMs,target);assert.equal(proof.formalPresence,false);assert.equal(proof.rightsAuthority,false);assert.equal(await local.stillActive(proof),true);
  const annotated=annotateCommittedScenePlan({ordinal,registeredCid:proof.cid,registeredGeneration:1,originDistrict:origin.district,formalPresence:false,originAnchor:{type:'街区公共步行点',confirmedHome:false},destination:{confirmedAssignment:false,confirmedEnrollment:false,confirmedPurchase:false}},proof);assert.equal(annotated.committedRoutine.tickHash,proof.tickHash);assert.equal(annotated.committedRoutine.actualLocation,false);
  assert.equal(await local.find(alreadyMaterialized,origin),null);assert.equal(await local.find(plan[0].lastOrdinal+1000000,origin),null);
  assert.equal(local.stats().verifiedPartitions,1);
  const fresh=reader.open(e,sceneScope,committedLocalSceneAuthority);assert.equal((await fresh.find(ordinal,origin)).cid,proof.cid);
  await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',proof.cid,p.epochId,p.epochAt,ordinal,1,3,'7'.repeat(64),'generated-npc');
  assert.equal(await local.stillActive(proof),false);assert.equal(await reader.open(e,sceneScope,committedLocalSceneAuthority).find(ordinal,origin),null);
  await run('DELETE FROM society_pop_members WHERE cid=?',proof.cid);
  if(process.env.FORMAL_COMMITTED_SCENE_DENSITY_NATIVE==='1'){
   const denv={...e,WORLD63_COMMITTED_LOCAL_SCENE_DENSITY:'verified-activity-balanced-v1'},dense=reader.open(denv,sceneScope,committedLocalSceneAuthority),origins=[];
   assert.equal(dense.dense,true);
   for(const lane of plan){
    const baseline=populationIndexInfo().districts.find(x=>x.district===lane.originDistrict);let found;
    for(let i=0;i<128&&!found;i++){const candidate={district:baseline.district,city:baseline.city,index:i,count:128,anchorKey:'fixture-dense-'+i,slot:0,slots:1};
     if(dense.ordinals(candidate).some(o=>o>=lane.firstOrdinal&&o<=lane.lastOrdinal))found=candidate;}
    assert.ok(found);origins.push(found);
   }
   const before=bridgeReads;await dense.prepare(origins);const proofs=[];
   for(const o of origins)for(const ordinal of dense.ordinals(o)){const proof=await dense.find(ordinal,o);if(proof)proofs.push(proof)}
   const accepted=await dense.stillActiveMany(proofs);assert.ok(proofs.length>0);assert.equal(accepted.size,proofs.length);assert.equal(new Set(proofs.map(p=>p.cid)).size,proofs.length);assert.ok(dense.stats().checkedIdentities<=48);assert.ok(dense.stats().verifiedPartitions<=8);
   assert.ok(bridgeReads-before<=3,'grouped read verified the three source lanes without one archive RPC per NPC');
   t.diagnostic(JSON.stringify({denseNativeProofs:proofs.length,denseAccepted:accepted.size,archiveProofReads:bridgeReads-before,checked:dense.stats().checkedIdentities,partitions:dense.stats().verifiedPartitions,grouped:true,durableNoWrites:true}));
  }
  const doomed=reader.open(e,sceneScope,committedLocalSceneAuthority),beforeRevoke=await doomed.find(ordinal,origin);assert.ok(beforeRevoke);
  await run('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)',scope.jobId,'fixture-activity-revoke',now);
  assert.equal(await doomed.stillActive(beforeRevoke),false);
  assert.equal(await reader.open(e,sceneScope,committedLocalSceneAuthority).find(ordinal,origin),null);
  assert.equal(writeAttempts,0);assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),unchanged);
  t.diagnostic(JSON.stringify({actualCommittedSceneReceipt:true,stableCid:true,notActualResidenceOrWork:true,canonicalAndActivityRevocationExcluded:true,readOnly:true,fixtureOrdinal:ordinal,activity:proof.activity,asOfWorldMs:proof.asOfWorldMs}));
 }
 await run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',m.jobId,'fixture-revoke',now);assert.equal((await callActivity())[0],409);
 t.diagnostic(JSON.stringify({nativeWorkerdD1:true,exactPackedInitAndActivityAndClock:true,compactInitializerWire:compactWire,initializerWireBytes:Buffer.byteLength(e.WORLD63_POP_INITIAL_SIMULATION_SCOPE),durableInitializerFullManifestExact:true,approvedScope:600000,plannedPartitions:1322,eligible:1536,initialized:1535,canonicalReserved:1,activityActors:1535,committedTicks:3,personMs:1535*duration,elapsedWorldMs:duration,ordinaryFixtureClockAdvance:true,clockWriterOFF:!historical,historicalFirstCycle:historical,signedManualScopeRetained:historical,liveLagMs:officialWorld-settled,writerCalls:0,syntheticCanonicalMembersPreserved:4,otherDomainsUnchanged:true,productionWrites:0}));
});
