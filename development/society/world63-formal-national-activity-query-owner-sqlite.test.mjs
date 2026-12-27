import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {previousWindows,makeNationalQualificationRanges,nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
import {makeNationalInitializationRanges} from './world63-pop-initial-simulation-control.mjs';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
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
// Local-only fixture: all game Requests below are passed directly to handlers.
// Deny any fetch egress; Miniflare D1 itself is bound to the loopback address.
globalThis.fetch=()=>{throw Error('SQLite fixture forbids ALL network fetch')};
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

test('exact packed initializer + clock inspect with writer OFF + activity owner, true initialized receipt progression',{timeout:900000},async t=>{
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());function prepare(s){let args=[];const statement={sql:s,bind(...a){args=a.map(v=>Array.isArray(v)&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255)?Uint8Array.from(v):v);return this},_all(){const results=sqlite.prepare(s).all(...args).map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,v instanceof Uint8Array?Array.from(v):v])));return {success:true,results,meta:{changes:0}}},async all(){return this._all()},async first(){return this._all().results[0]??null},_run(){const r=sqlite.prepare(s).run(...args);return {success:true,results:[],meta:{changes:Number(r.changes)}}},async run(){return this._run()}};return statement}
 const db={prepare,async batch(stmts){sqlite.exec('BEGIN');try{const result=[];for(const x of stmts)result.push(/^\s*(SELECT|WITH)\b/i.test(x.sql)?x._all():x._run());sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');console.error('local fixture SQL',String(e),stmts.map(x=>x.sql.slice(0,100)));throw e}}};
 const run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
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
 let materialized=new Set(),singleReads=0;
 async function makeSource(q){
  const rows=await Promise.all(Array.from({length:q.count},async(_,i)=>{const ordinal=q.firstOrdinal+i;return {ordinal,registeredCid:await generatedFormalCidProposal({...q,ordinal}),generation:1,materialized:materialized.has(ordinal),lifeState:materialized.has(ordinal)?'active':'unknown',adultQualification:{adult:ordinal%4!==0,source:'verified-c38-current-birth',worldMs:q.worldMs},admissionSource:'append-only-tranche-v1'}}));
  const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});singleReads++;return v;
 }
 const e={XILE_DB:db,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_OWNER_UID:owner};
 const ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
 const m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:600000,ranges};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 const compactWire=process.env.FORMAL_ACTIVITY_COMPACT_INIT==='1';if(compactWire){assert.equal(typeof encodeNationalInitializationScope,'function');const wire=await encodeNationalInitializationScope(m);assert.ok(wire.scopeTextBytes<5000);e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=wire.scopeText;assert.equal(JSON.stringify(await parseInitializationScope(wire.scopeText,now)),JSON.stringify(m))}else e.WORLD63_POP_INITIAL_SIMULATION_SCOPE=JSON.stringify(m);
 const fullPlan=await makeInitializationPlan(m);assert.equal(fullPlan.length,1322);assert.equal(new Set(fullPlan.map(x=>x.receiptId)).size,1322);const distinct=new Set(),plan=[];for(const v of fullPlan){if(v.campaignId===null&&v.count===512&&plan.length<26){distinct.add(v.originDistrict);plan.push(v)}}assert.equal(plan.length,26);plan.sort((a,b)=>a.firstOrdinal-b.firstOrdinal);assert.ok(await parseInitializationScope(e.WORLD63_POP_INITIAL_SIMULATION_SCOPE,now));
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

 for(let i=0;i<plan.length;i++)await admit(plan[i],i);
 for(const i of [0,12]){const ordinal=plan[i].firstOrdinal;materialized.add(ordinal);const cid=await generatedFormalCidProposal({...p,ordinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,ordinal,1,2,'9'.repeat(64),'generated-npc')}
 for(let ordinal=24999999;ordinal<=25000000;ordinal++){const cid=await generatedFormalCidProposal({...p,ordinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,ordinal,1,2,'8'.repeat(64),'generated-npc')}
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 const make=(approval=pin)=>createFormalPopulationInitializationControl({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,deploymentApproval:approval,now:()=>now}),h=make();
 const req=(op='status')=>new Request(host+path+'?feed='+formalPopulationInitializationFeed,{method:'POST',headers:{'X-Fixture-Owner':owner,'Sec-Fetch-Site':'same-origin','Origin':host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op})});
 const call=async(fn=h,op='status')=>{const r=await fn(req(op),e);return [r.status,await r.json()]};
 let init=await call(h,'start');assert.equal(init[0],200,JSON.stringify(init));let iw=1;while(init[1].continueAllowed&&iw<20){init=await call(make(),'next-wave');assert.equal(init[0],200,JSON.stringify(init));iw++}
 assert.equal(init[1].covered,26*512);assert.equal(init[1].initializedSimulationActors,26*512-2);assert.equal(init[1].canonicalOverlayReserved,2);assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),original);
 const {createFormalActivityOwnerRuntime:baselineRuntime,formalActivityOwnerFeed,formalActivityOwnerScopeDigest}=await import(pathToFileURL(process.env.FORMAL_ACTIVITY_BASELINE_RUNTIME).href);
 const {createFormalActivityOwnerRuntime:optimizedRuntime}=await import(pathToFileURL(process.env.FORMAL_ACTIVITY_OPTIMIZED_RUNTIME).href);
 const {createFormalWorldCatchupRuntime}=await import(pathToFileURL(process.env.FORMAL_WORLD_CATCHUP_RUNTIME).href);
 const duration=7200000,target=worldMs+duration,historical=process.env.FORMAL_ACTIVITY_HISTORICAL_CYCLE==='1',settled=historical?target+60000:target;
 let officialWorld=historical?settled+600000:target,writeAttempts=0;const readClock=async()=>({protocol:'world63-dual-phase-v1',worldMs:officialWorld,motionMs:officialWorld,revision:1,paused:false,rate:1.5});
 const forbidden=()=>{writeAttempts++;throw Error('read-only inspect must never invoke formal world writer')};
 const clock=createFormalWorldCatchupRuntime({authorize:async r=>r.headers.get('X-Fixture-Owner'),readClock,readState:forbidden,writeState:forbidden,validWorld63:forbidden,advance:forbidden,beginWorld63LifeCommit:forbidden,finishWorld63LifeCommit:forbidden,shiftMs:14400000});
 const scope={mode:'formal-national-pop-activity-control-v1',jobId:'fixture-national-activity',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-activity-schema',activityApprovalReceipt:'fixture-owner-activity',initializationJobId:m.jobId,initializationApprovalId:m.jobId,issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:600000,sourcePlanDigest:await nationalQualificationRangeDigest(),startWorldMs:worldMs,endWorldMs:historical?target:target+duration,minimumActivityMs:duration};scope.scopeDigest=await formalActivityOwnerScopeDigest(scope);
 const activityPin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','initializationJobId','initializationApprovalId','issuedRealMs','expiresRealMs'].map(k=>[k,scope[k]]))});
 const makeActivity=(factory=baselineRuntime)=>factory({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,readClock,readProcessedClock:env=>clock.inspect(env),activityDeploymentApproval:activityPin,initializationDeploymentApproval:pin,now:()=>now});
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
 let [code,v]=await callActivity();assert.equal(code,200,JSON.stringify(v));assert.equal(v.eligiblePersistedPeople,26*512);assert.equal(v.initializedSimulationActors,26*512-2);assert.equal(v.canonicalReserveAtInitialization,2);assert.equal(v.distinctActorsAtLatestCommittedTicks,0);assert.equal(v.approvedScopePeople,600000);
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

 // Native transport instrumentation; wrappers retain real D1 statements and
 // batch atomicity, no fake latency or substituted SQL results.
 function instrument(mode='normal'){
  const stats={calls:0,batchCalls:0,statementReads:0,statementWrites:0,rowsRead:0,rowsWritten:0,readCalls:0,writeCalls:0};let fault=false;
  const meta=r=>{stats.rowsRead+=r?.meta?.rows_read??0;stats.rowsWritten+=r?.meta?.rows_written??0;return r};
  const count=(sql)=>{if(/^\s*(SELECT|WITH)\b/i.test(sql))stats.statementReads++;else stats.statementWrites++};
  const dbx={prepare(sql){const raw=db.prepare(sql);return {sql,raw,bind(...v){this.raw=this.raw.bind(...v);return this},async first(){stats.calls++;stats.readCalls++;count(sql);return meta(await this.raw.all()).results[0]??null},async all(){stats.calls++;stats.readCalls++;count(sql);return meta(await this.raw.all())},async run(){stats.calls++;stats.writeCalls++;count(sql);return meta(await this.raw.run())}}},
  async batch(stmts){stats.calls++;stats.batchCalls++;const inserts=stmts.some(x=>/^INSERT INTO world63_pop_activity_tick_v1/.test(x.sql));for(const x of stmts)count(x.sql);
   if(inserts&&mode==='revoke-before-insert'&&!fault){fault=true;await run('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)',scope.jobId,'fixture-revoke-race',now)}
   const result=await db.batch(stmts.map(x=>x.raw));result.forEach(meta);
   if(inserts&&mode==='lost-ack'&&!fault){fault=true;throw Error('synthetic acknowledgement lost AFTER native D1 durable commit')}
   return result
  }};return {dbx,stats,fault:()=>fault}
 }
 async function wave(factory,mode='normal'){
  const x=instrument(mode),b0=bridgeReads,start=performance.now(),r=await callActivity('next-wave',{...activityEnv,XILE_DB:x.dbx},makeActivity(factory));
  return {code:r[0],result:r[1],elapsedMs:Math.round(performance.now()-start),bridgeReads:bridgeReads-b0,...x.stats,faultInjected:x.fault()}
 }
 const a=await wave(baselineRuntime);assert.equal(a.code,200,JSON.stringify(a));assert.equal(a.result.confirmedNewTicks,12);assert.equal(a.result.actorsWithMinimumCommittedDuration,6143);
 const b=await wave(optimizedRuntime);assert.equal(b.code,200,JSON.stringify(b));assert.equal(b.result.confirmedNewTicks,12);assert.equal(b.result.actorsWithMinimumCommittedDuration,12286);assert.equal(a.result.activePeopleAtCommittedWaveTicks,b.result.activePeopleAtCommittedWaveTicks);
 assert.equal(b.calls,a.calls);assert.equal(b.bridgeReads,12);assert.equal(a.bridgeReads,12);
 let durable=await all('SELECT COUNT(*) n,SUM(active_count*(through_world_ms-from_world_ms)) personMs FROM world63_pop_activity_tick_v1');assert.deepEqual(durable,[{n:24,personMs:12286*duration}]);
 const lose=await wave(optimizedRuntime,'lost-ack');assert.equal(lose.code,200,JSON.stringify(lose));assert.equal(lose.result.confirmedNewTicks,null);assert.equal(lose.result.confirmedDurableTicks,2);assert.equal(lose.result.noResubmit,true);assert.equal(lose.faultInjected,true);
 durable=await all('SELECT COUNT(*) n,SUM(active_count*(through_world_ms-from_world_ms)) personMs FROM world63_pop_activity_tick_v1');assert.deepEqual(durable,[{n:26,personMs:(26*512-2)*duration}]);
 const noWork=await wave(optimizedRuntime);assert.equal(noWork.code,200);assert.equal(noWork.result.confirmedNewTicks,0);
 // Current job is now complete for initialized fixture; a subsequent revoke
 // invalidates further activity. Old receipts and other domains remain.
 await run('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)',scope.jobId,'fixture-post-wave-revoke',now);
 const revoked=await wave(optimizedRuntime);assert.notEqual(revoked.code,200);assert.deepEqual(await all('SELECT COUNT(*) n,SUM(active_count*(through_world_ms-from_world_ms)) personMs FROM world63_pop_activity_tick_v1'),durable);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),unchanged);assert.equal((await all('SELECT * FROM society_pop_members')).length,4);assert.equal(writeAttempts,0);
 const report=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=='result'));
 t.diagnostic(JSON.stringify({baseline:report(a),optimized:report(b),oldActive:a.result.activePeopleAtCommittedWaveTicks,newActive:b.result.activePeopleAtCommittedWaveTicks,firstCycleTicks:24,firstCycleActors:12286,lostAckRecovered:lose.result.confirmedDurableTicks,noResubmit:lose.result.noResubmit,revocationDenied:true,otherDomainsUnchanged:true,productionWrites:0,actualNativeSQLite:true,actualWorkerd:false}));
 await run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',m.jobId,'fixture-revoke',now);assert.equal((await callActivity())[0],409);
 
});
