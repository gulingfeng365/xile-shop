import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
import {CURRENT_SEGMENT_MODE,currentSegmentAuthority,currentSegmentSigningBytes,currentSegmentScopeDigest,createCurrentModelSegmentOwner} from './world63-pop-current-activity-epoch.mjs';

// Actual original compiled SQL schema + in-memory SQLite; all persons,
// approval keys, clocks and queue rows below are explicitly synthetic.
const source=(name)=>readFileSync(new URL(name,import.meta.url),'utf8');
const db=new DatabaseSync(':memory:'),checks=[];
const check=(name,fn)=>{fn();checks.push(name)};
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
'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)',
'CREATE TABLE society_entities(kind TEXT,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE bank_fixture(id TEXT PRIMARY KEY,balance INTEGER)'];
for(const q of defs)db.exec(q);
for(const f of ['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql'])db.exec(source(f));
const oldJobSchema="CREATE TABLE world63_pop_activity_queue_job_v1(\n job_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),\n manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),\n origin_district TEXT NOT NULL,initialization_approval_id TEXT NOT NULL,\n approval_hash TEXT NOT NULL REFERENCES world63_pop_activity_approval_v1(approval_hash),\n approved_slots INTEGER NOT NULL CHECK(approved_slots BETWEEN 1 AND 24),\n approved_people INTEGER NOT NULL CHECK(approved_people BETWEEN 1 AND 12288),\n start_world_ms INTEGER NOT NULL,end_world_ms INTEGER NOT NULL CHECK(end_world_ms>start_world_ms),\n issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms),\n max_claims_hour INTEGER NOT NULL CHECK(max_claims_hour BETWEEN 3 AND 240)\n)",oldSlotSchema="CREATE TABLE world63_pop_activity_queue_slot_v1(\n job_id TEXT NOT NULL REFERENCES world63_pop_activity_queue_job_v1(job_id),\n state_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_partition_v1(state_id),\n receipt_id TEXT NOT NULL,state_hash TEXT NOT NULL,first_ordinal INTEGER NOT NULL,last_ordinal INTEGER NOT NULL,\n sequence INTEGER NOT NULL CHECK(sequence>=1),cursor_hash TEXT NOT NULL,through_world_ms INTEGER NOT NULL,\n world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,\n due_world_ms INTEGER,status TEXT NOT NULL CHECK(status IN('ready','claimed','complete')),claim_id TEXT,\n PRIMARY KEY(job_id,state_id),UNIQUE(job_id,receipt_id),\n CHECK((status='claimed')=(claim_id IS NOT NULL)),CHECK((status='complete')=(due_world_ms IS NULL))\n)";
db.exec(oldJobSchema);db.exec(oldSlotSchema);
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},h=x=>x.repeat(64),d=populationIndexInfo().districts.find(v=>v.ordinalLast-v.ordinalFirst>1536),first=d.ordinalFirst,last=first+1535,init=p.epochAt+100000,oldThrough=init+7200000,start=oldThrough+4*86400000,at=Date.now(),vol=p.epochAt;
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''),full=new Uint8Array(64).fill(255),zero=new Uint8Array(64);
const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),insert=(t,...v)=>run('INSERT INTO '+t+' VALUES('+v.map(()=>'?').join(',')+')',...v);
const setWorld=(version,now)=>run('UPDATE society_world SET version=?,body=? WHERE singleton=1',version,JSON.stringify({format:2,now}));
insert('society_world',1,3,JSON.stringify({format:2,now:init}));insert('society_receipts','',p.epochId,'initial-national-world',0,2,p.epochAt);
insert('society_pop_generated_policy',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
insert('world63_c38_allocation_manifest',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,h('f'),JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
insert('society_pop_append_tranche_scope',p.appendTrancheId,p.epochId,p.epochAt,h('f'),p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
insert('society_pop_append_tranche_approvals','S',p.appendTrancheId,2);insert('society_pop_append_tranche_activations',p.appendTrancheId,p.epochId,p.epochAt,'S',2);insert('society_pop_append_tranche_shards',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
insert('society_entities','npcs','synthetic-no-domain-write');insert('users','synthetic-user');insert('bank_fixture','synthetic-user',12);
const vals=Object.values(p),parts=[0,1,2].map((i)=>({receiptId:h(['2','3','4'][i]),stateId:h(['5','6','7'][i]),stateHash:h(['8','9','0'][i]),initializationApprovalId:'init',initializationApprovalHash:h(['a','b','c'][i]),originDistrict:d.district,firstOrdinal:first+i*512,lastOrdinal:first+i*512+511,initializedCount:512,sourceDigest:h(['d','e','f'][i])}));
insert('world63_pop_compact_review_campaign_v1','campaign',...vals,d.district,first,last,'review',h('1'));
insert('world63_pop_simulation_admission_approval_v1','elig','campaign',h('1'),d.district,first,last,'admission',...vals,h('f'));
for(const [idx,e] of parts.entries()){
 insert('world63_pop_compact_identity_review_v1',e.receiptId,'campaign',h('1'),h('d'),...vals,d.district,e.firstOrdinal,e.lastOrdinal,512,full,3,init,h('e'),h('c'));
 insert('world63_pop_simulation_admission_v1',e.receiptId,'elig',h('f'),3,init);
 insert('world63_pop_initial_simulation_approval_v1','init',e.receiptId,'initapproval',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,512,e.initializationApprovalHash);
 insert('world63_pop_initial_simulation_partition_v1',e.stateId,e.receiptId,'init',e.initializationApprovalHash,ACTIVITY_STATE_POLICY,e.sourceDigest,e.stateHash,3,init,3,init,full,full,zero,512,512,0)
}
async function makeApproval(name,from,through,expires=at+3600000){
 const a={activityApprovalId:name,initializationApprovalId:'init',approvalReceipt:'fixture',policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:first,lastOrdinal:last,startWorldMs:from,endWorldMs:through,issuedRealMs:at-1000,expiresRealMs:expires};a.approvalHash=await formalPopulationActivityApprovalHash(a);a.verified=true;
 insert('world63_pop_activity_approval_v1',a.activityApprovalId,a.initializationApprovalId,a.approvalReceipt,a.policyId,...vals,a.originDistrict,first,last,a.startWorldMs,a.endWorldMs,a.issuedRealMs,a.expiresRealMs,a.approvalHash);return a
}
let race=null,clockRevision=2,rawWorld=init,paused=false,batchPostFault=false,nowReal=at;
const XILE_DB={prepare(s){let args=[];return{sql:s,bind(...a){args=a;return this},first:async()=>get(s,...args),all:async()=>({results:all(s,...args)}),run:async()=>({success:true,meta:{changes:run(s,...args).changes}})}},async batch(stmts){if(race){const cb=race;race=null;cb()}db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');if(batchPostFault){batchPostFault=false;throw Error('transport fault after commit')}return out}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}}};
const env={XILE_DB};
async function readPartition(_env,q){const e=parts.find(x=>x.receiptId===q.receiptId),w=get('SELECT * FROM society_world');if(!e)return null;const mask=new Uint8Array(64),overlay=all('SELECT ordinal FROM society_pop_members WHERE ordinal BETWEEN ? AND ? ORDER BY ordinal',e.firstOrdinal,e.lastOrdinal).map(x=>x.ordinal);for(const ord of overlay){let i=ord-e.firstOrdinal;mask[i>>3]|=1<<(i&7)}return {ok:true,...p,...e,policyId:ACTIVITY_STATE_POLICY,baselineCity:d.city,count:512,initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:zero,currentOverlayBitmap:mask,currentOverlayDigest:h(overlay.length?'1':'2'),currentOverlayOrdinals:overlay,initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}};
const readClock=async()=>({protocol:'world63-dual-phase-v1',worldMs:rawWorld,motionMs:rawWorld,revision:clockRevision,paused,rate:paused?0:1.5});
const old=await makeApproval('old',init,start+86400000);
setWorld(4,oldThrough);rawWorld=oldThrough;const oldScheduler=createFormalPopulationActivityScheduler({readInitializedPartition:readPartition,readApprovedActivityScope:async()=>old,readClock,now:()=>nowReal});
const oldQ=e=>({...p,receiptId:e.receiptId,activityApprovalId:'old',expectedSequence:0});
const oldOutcome=await oldScheduler.advanceWave(env,parts.map(oldQ),formalPopulationActivityAuthority);assert.equal(oldOutcome.ok,true,JSON.stringify(oldOutcome));assert.equal(oldOutcome.confirmedNewTicks,3);
const oldRows=all('SELECT * FROM world63_pop_activity_tick_v1 ORDER BY state_id');
insert('world63_pop_activity_revocation_v1','old','fixture-signed-old-revoke',at);
const worldSnapshot=()=>all('SELECT * FROM society_world'),immutableDomain=()=>['society_receipts','society_pop_members','society_entities','users','bank_fixture','world63_pop_activity_tick_v1'].map(t=>all('SELECT * FROM '+t+' ORDER BY 1'));
const domainBefore=immutableDomain();
const j='stale-job',oldClaim=parts[2],o=get('SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=?',oldClaim.stateId);
// The OLD queue row schema is exact; claim and expiry are explicitly synthetic fixtures.
insert('world63_pop_activity_queue_job_v1',j,h('9'),'{}',d.district,'init',old.approvalHash,1,512,oldThrough,oldThrough+7200000,at-7200000,at-3600000,3);
insert('world63_pop_activity_queue_slot_v1',j,oldClaim.stateId,oldClaim.receiptId,oldClaim.stateHash,oldClaim.firstOrdinal,oldClaim.lastOrdinal,o.sequence,o.tick_hash,o.through_world_ms,o.world_version,o.processed_world_ms,o.clock_revision,o.clock_world_ms,oldThrough+7200000,'claimed','old-unresolved-claim');
const oldSlotBefore=all('SELECT * FROM world63_pop_activity_queue_slot_v1');
db.exec(source('world63-pop-current-activity-epoch-candidate.sql'));
setWorld(5,start);rawWorld=start+1000;clockRevision=3;
const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),pub=hex(await crypto.subtle.exportKey('raw',key.publicKey)),dbHash=h('a');
const entries=parts.map(e=>{const t=get('SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=?',e.stateId);const {sourceDigest,...entry}=e;return {...entry,oldSequence:t.sequence,oldHash:t.tick_hash,oldThroughWorldMs:t.through_world_ms,previousScopeId:null,currentSequence:0,currentHash:null,currentThroughWorldMs:start}});
async function sign(entries,patch={}){let v={mode:CURRENT_SEGMENT_MODE,scopeId:'current-epoch',databaseHash:dbHash,migrationApprovalReceipt:'synthetic-ddl-explicit',approvalReceipt:'synthetic-owner-current-only',...p,baselineWorldVersion:5,baselineWorldMs:start,baselineClockRevision:3,baselineClockWorldMs:start+1000,endWorldMs:start+86400000,issuedRealMs:at-1000,expiresRealMs:at+3600000,simulationOnly:true,authorizesActualActivity:false,historicalGapPolicy:'not-simulated',approvedPartitionCount:entries.length,approvedInitializedCount:entries.reduce((n,e)=>n+e.initializedCount,0),entries,...patch};v.scopeDigest=await currentSegmentScopeDigest(v);v.signatureHex=hex(await crypto.subtle.sign('Ed25519',key.privateKey,currentSegmentSigningBytes(v)));return v}
const readerOptions={readVerifiedDatabaseIdentity:async()=>({verified:true,databaseHash:dbHash}),readInitializedPartition:readPartition,readClock,now:()=>nowReal};
const owner=(s,options={})=>createCurrentModelSegmentOwner({deploymentApproval:{mode:CURRENT_SEGMENT_MODE,verifiedFormalDatabase:true,scopeDigest:s.scopeDigest,databaseHash:s.databaseHash,publicKeyHex:pub},...readerOptions,...options});
const scope=await sign(entries.slice(0,2)),a=currentSegmentAuthority,open=()=>owner(scope).open(env,scope,a),baseCount=()=>get('SELECT COUNT(*) n FROM world63_pop_current_activity_epoch_v1').n,tickCount=()=>get('SELECT COUNT(*) n FROM world63_pop_current_activity_tick_v1').n;
let result=await owner(scope).open(env,scope,Symbol());
check('wrong internal authority denies',()=>{assert.equal(result.ok,false);assert.equal(baseCount(),0)});
const forged={...scope,signatureHex:h('a')+h('a')};result=await owner(forged).open(env,forged,a);check('forged Ed25519 signature denied',()=>assert.equal(result.code,'signed-scope-unverified'));
result=await owner(scope,{readVerifiedDatabaseIdentity:async()=>({verified:true,databaseHash:h('b')})}).open(env,scope,a);check('different physical DB proof denied',()=>assert.equal(result.code,'signed-scope-unverified'));
const duplicate=await sign([entries[0],entries[0]]);result=await owner(duplicate).open(env,duplicate,a);check('duplicate partition and overlapping scope rejected',()=>assert.equal(result.code,'signed-scope-unverified'));
const claimed=await sign([entries[0],entries[2]]);result=await owner(claimed).open(env,claimed,a);check('expired old claim remains unresolved and excludes whole scope',()=>{assert.equal(result.ok,false);assert.equal(baseCount(),0);assert.deepEqual(all('SELECT * FROM world63_pop_activity_queue_slot_v1'),oldSlotBefore)});
const live=await makeApproval('old-new-live',oldThrough,start+86400000);result=await open();check('unexpired old activity authority excludes overlapping range',()=>{assert.equal(result.ok,false);assert.equal(baseCount(),0)});insert('world63_pop_activity_revocation_v1','old-new-live','fixture-revoke',at);
rawWorld=start+300001;result=await open();check('stale live clock beyond 5 minutes rejected',()=>assert.equal(result.code,'current-world-head-not-exact'));rawWorld=start+1000;
paused=true;result=await open();check('paused authoritative clock rejected',()=>assert.equal(result.code,'current-world-head-not-exact'));paused=false;
race=()=>setWorld(6,start+1);result=await open();check('actual SQLite CAS world advances before baseline commit; no new row',()=>{assert.equal(result.ok,false);assert.equal(baseCount(),0)});setWorld(5,start);
const beforeOpenWorld=worldSnapshot();result=await open();check('new current baseline persists without writing historical gap ticks',()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.confirmedNewBaselines,1);assert.equal(result.confirmedNewTicks,0);assert.equal(result.historicalGapModeledPersonMs,0);assert.equal(result.historicalGapExcludedPartitionCount,2);assert.equal(baseCount(),1);assert.equal(tickCount(),0);assert.deepEqual(worldSnapshot(),beforeOpenWorld);assert.deepEqual(immutableDomain(),domainBefore)});
result=await open();check('exact baseline replay durable only, no new row',()=>{assert.equal(result.ok,true);assert.equal(result.confirmedNewBaselines,0);assert.equal(baseCount(),1)});
const differentScope=await sign(entries.slice(0,2),{scopeId:'another-segment'});result=await owner(differentScope).open(env,differentScope,a);check('overlapping active segment for same epoch refused without replacing prior baseline',()=>{assert.equal(result.ok,false);assert.equal(baseCount(),1)});
const wave=({list=parts.slice(0,2),sequence=0}={})=>owner(scope).advanceWave(env,{scopeId:scope.scopeId,partitions:list.map(e=>({receiptId:e.receiptId,expectedSequence:sequence}))},a);
result=await wave();check('baseline timestamp itself yields no activity tick',()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(tickCount(),0)});
result=await wave({list:[parts[2]]});check('excluded claimed identity cannot receive current tick',()=>{assert.equal(result.code,'partition-not-in-current-segment');assert.equal(tickCount(),0)});
setWorld(6,start+3600000);rawWorld=start+3601000;
race=()=>insert('society_pop_members','real-in-fixture-only',p.epochId,p.epochAt,parts[1].firstOrdinal,1,1,h('8'),'generated-npc');
result=await wave();check('actual SQL second partition overlay race rolls back entire wave',()=>{assert.equal(result.ok,false,JSON.stringify(result));assert.equal(tickCount(),0)});const changedDomain=immutableDomain();
batchPostFault=true;result=await wave();check('durable unknown transport result reconciles exact rows without resubmission',()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.confirmedNewTicks,null);assert.equal(result.confirmedDurableTicks,2);assert.equal(result.noResubmit,true);assert.equal(result.activeModelActorsAtTicks,1023);assert.equal(result.modeledPersonMs,1023*3600000);assert.equal(result.ticks[0].fromWorldMs,start);assert.equal(result.ticks[1].fromWorldMs,start);assert.equal(result.ticks[0].throughWorldMs,start+3600000);assert.equal(tickCount(),2)});
result=await wave();check('duplicate expected sequence cannot count new activity',()=>{assert.equal(result.code,'current-head-conflict');assert.equal(tickCount(),2)});
setWorld(7,start+4*3600000);rawWorld=start+4*3600000+1000;result=await wave({sequence:1});check('bounded current ticks continue from new head only, at most 2 h',()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.confirmedNewTicks,2);assert.equal(result.ticks[0].fromWorldMs,start+3600000);assert.equal(result.ticks[0].throughWorldMs,start+3*3600000);assert.equal(result.modeledPersonMs,1023*7200000);assert.equal(tickCount(),4)});
setWorld(8,start+5*3600000);rawWorld=start+5*3600000+1000;clockRevision=2;result=await wave({sequence:2});check('lower revision after current ticks denied',()=>{assert.equal(result.ok,false);assert.equal(tickCount(),4)});clockRevision=3;
const oldNew=await makeApproval('old-overlap-after-baseline',oldThrough,start+86400000);
const anotherOld=createFormalPopulationActivityScheduler({readInitializedPartition:readPartition,readApprovedActivityScope:async()=>oldNew,readClock,now:()=>nowReal});
result=await anotherOld.advanceWave(env,[{...p,receiptId:parts[0].receiptId,activityApprovalId:oldNew.activityApprovalId,expectedSequence:1}],formalPopulationActivityAuthority);
check('old writer frozen content cannot append to selected state even under later old approval',()=>{assert.equal(result.ok,false);assert.equal(all('SELECT * FROM world63_pop_activity_tick_v1').length,3)});result=await wave({sequence:2});check('new writer also blocks on live overlapping old approval',()=>{assert.equal(result.ok,false);assert.equal(tickCount(),4)});insert('world63_pop_activity_revocation_v1',oldNew.activityApprovalId,'fixture-revoke-again',at);
check('prior old approvals/old claimed row and real domains retain data',()=>{assert.deepEqual(immutableDomain(),changedDomain);assert.deepEqual(all('SELECT * FROM world63_pop_activity_queue_slot_v1'),oldSlotBefore)});
check('baseline and model tick are immutable',()=>{assert.throws(()=>run("UPDATE world63_pop_current_activity_epoch_v1 SET scope_json='{}'"));assert.throws(()=>run('DELETE FROM world63_pop_current_activity_tick_v1'))});
insert('world63_pop_current_activity_revocation_v1',scope.scopeId,'synthetic-revoke',at+1);result=await wave({sequence:2});check('current segment revocation closes future ticks',()=>{assert.equal(result.code,'baseline-missing-or-revoked');assert.equal(tickCount(),4)});
const renewEntries=entries.slice(0,2).map(e=>{const h=get('SELECT * FROM world63_pop_current_activity_tick_v1 WHERE state_id=? ORDER BY sequence DESC LIMIT 1',e.stateId);return {...e,previousScopeId:scope.scopeId,currentSequence:h.sequence,currentHash:h.tick_hash,currentThroughWorldMs:h.through_world_ms}});
const renew=await sign(renewEntries,{scopeId:'renewed-segment',baselineWorldVersion:8,baselineWorldMs:start+5*3600000,baselineClockWorldMs:rawWorld,endWorldMs:start+6*3600000});
result=await owner(renew).open(env,renew,a);check('revoked prior partition may renew on exact current head',()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.renewedPartitionCount,2);assert.equal(result.historicalGapExcludedPartitionCount,0);assert.equal(baseCount(),2)});
result=await owner(renew).advanceWave(env,{scopeId:renew.scopeId,partitions:renewEntries.map(e=>({receiptId:e.receiptId,expectedSequence:e.currentSequence}))},a);
check('renewed partition advances contiguously from previous durable head without new gap',()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.confirmedNewTicks,2);assert.equal(result.ticks[0].fromWorldMs,start+3*3600000);assert.equal(result.ticks[0].throughWorldMs,start+5*3600000);assert.equal(tickCount(),6)});
check('history remains exactly pre-current rows; no new official position/economy',()=>{assert.deepEqual(all('SELECT * FROM world63_pop_activity_tick_v1 ORDER BY state_id'),oldRows);assert.equal(get("SELECT balance FROM bank_fixture WHERE id='synthetic-user'").balance,12);assert.equal(get('SELECT count(*) n FROM society_entities').n,1);assert.equal(get('SELECT count(*) n FROM users').n,1)});
console.log(JSON.stringify({pass:checks.length,checks,actualSQLite:true,oldImmutableTicks:3,currentTicks:tickCount(),selectedFixturePartitions:2,excludedUnresolvedFixturePartitions:1,oldGapModeledPersonMs:0,currentModelPersonMs:all('SELECT activity_ms_json FROM world63_pop_current_activity_tick_v1').reduce((n,x)=>n+JSON.parse(x.activity_ms_json).reduce((a,b)=>a+b,0),0),productionWrites:0,official:false}));
db.close();
