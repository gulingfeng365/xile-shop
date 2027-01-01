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

// Large synthetic shape only: 1291 partitions/585570 initialized + 31 excluded
// across 296 districts. Same original SQLite schemas and original F1 engine.
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},h=x=>x.repeat(64),vals=Object.values(p),init=p.epochAt+100000,oldThrough=init+7200000,start=oldThrough+86400000,at=Date.now();
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''),hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),insert=(t,...v)=>run('INSERT INTO '+t+' VALUES('+v.map(()=>'?').join(',')+')',...v),setWorld=(version,now)=>run('UPDATE society_world SET version=?,body=? WHERE singleton=1',version,JSON.stringify({format:2,now}));
insert('society_world',1,3,JSON.stringify({format:2,now:init}));insert('society_receipts','',p.epochId,'initial-national-world',0,2,p.epochAt);
insert('society_pop_generated_policy',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
insert('world63_c38_allocation_manifest',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,h('f'),JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
insert('society_pop_append_tranche_scope',p.appendTrancheId,p.epochId,p.epochAt,h('f'),p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
insert('society_pop_append_tranche_approvals','S',p.appendTrancheId,2);insert('society_pop_append_tranche_activations',p.appendTrancheId,p.epochId,p.epochAt,'S',2);
insert('society_entities','npcs','synthetic-no-domain-write');insert('users','synthetic-user');insert('bank_fixture','synthetic-user',12);
const districts=populationIndexInfo().districts,parts=[],byReceipt=new Map(),byDistrict=new Map(),selected=[];
const bitmask=n=>{const b=new Uint8Array(Math.ceil(n/8)).fill(255);if(n%8)b[b.length-1]=(1<<(n%8))-1;return b};
let k=0,claimedK=0;
for(const [j,d] of districts.entries()){
 const n=j<291?4+(j<127?1:0):6+(j===291?1:0),group=[];let ordinal=d.ordinalFirst;
 insert('society_pop_append_tranche_shards',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
 for(let z=0;z<n;z++){const excluded=j>=291,len=excluded?465+(claimedK++<14?1:0):453+(k++<747?1:0),first=ordinal,last=first+len-1;ordinal=last+1;
 const id=parts.length,receiptId=await hash('r'+id),stateId=await hash('s'+id),stateHash=await hash('h'+id),initializationApprovalHash=await hash('i'+id),sourceDigest=await hash('d'+id);
 const e={receiptId,stateId,stateHash,initializationApprovalId:'init',initializationApprovalHash,originDistrict:d.district,firstOrdinal:first,lastOrdinal:last,initializedCount:len,sourceDigest,district:d,excluded};parts.push(e);group.push(e);byReceipt.set(receiptId,e);if(!excluded)selected.push(e)
 }
 assert.ok(ordinal<=d.ordinalLast+1);byDistrict.set(d.district,group);
 const first=group[0].firstOrdinal,last=group.at(-1).lastOrdinal,campaign='campaign-'+j,elig='elig-'+j,ch=await hash(campaign),eh=await hash(elig);
 insert('world63_pop_compact_review_campaign_v1',campaign,...vals,d.district,first,last,'review',ch);
 insert('world63_pop_simulation_admission_approval_v1',elig,campaign,ch,d.district,first,last,'admission',...vals,eh);
 for(const e of group){const m=bitmask(e.initializedCount),zero=new Uint8Array(m.length);insert('world63_pop_compact_identity_review_v1',e.receiptId,campaign,ch,h('d'),...vals,d.district,e.firstOrdinal,e.lastOrdinal,e.initializedCount,m,3,init,h('e'),h('c'));insert('world63_pop_simulation_admission_v1',e.receiptId,elig,eh,3,init);
 insert('world63_pop_initial_simulation_approval_v1','init',e.receiptId,'initapproval',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',m,e.initializedCount,e.initializationApprovalHash);
 insert('world63_pop_initial_simulation_partition_v1',e.stateId,e.receiptId,'init',e.initializationApprovalHash,ACTIVITY_STATE_POLICY,e.sourceDigest,e.stateHash,3,init,3,init,m,m,zero,e.initializedCount,e.initializedCount,0)}
}
assert.equal(parts.length,1322);assert.equal(selected.length,1291);assert.equal(selected.reduce((n,e)=>n+e.initializedCount,0),585570);
let rawWorld=oldThrough,clockRevision=2;
const XILE_DB={prepare(s){let args=[];return{sql:s,bind(...a){args=a;return this},first:async()=>get(s,...args),all:async()=>({results:all(s,...args)}),run:async()=>({success:true,meta:{changes:run(s,...args).changes}})}},async batch(stmts){db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');return out}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}}};
const env={XILE_DB};
const readClock=async()=>({protocol:'world63-dual-phase-v1',worldMs:rawWorld,motionMs:rawWorld,revision:clockRevision,paused:false,rate:1.5});
async function readPartition(_env,q){const e=byReceipt.get(q.receiptId),w=get('SELECT * FROM society_world');if(!e)return null;const m=bitmask(e.initializedCount),zero=new Uint8Array(m.length);return {ok:true,...p,...e,policyId:ACTIVITY_STATE_POLICY,baselineCity:e.district.city,count:e.initializedCount,initializedBitmap:m,adultBitmap:m,reservedOverlayBitmap:zero,currentOverlayBitmap:zero,currentOverlayDigest:h('1'),currentOverlayOrdinals:[],initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}}
setWorld(4,oldThrough);
const oldStart=performance.now();
for(const [originDistrict,group] of byDistrict.entries()){
 const first=group[0].firstOrdinal,last=group.at(-1).lastOrdinal,activityApprovalId='old-'+originDistrict,a={activityApprovalId,initializationApprovalId:'init',approvalReceipt:'fixture',policyId:ACTIVITY_POLICY,...p,originDistrict,firstOrdinal:first,lastOrdinal:last,startWorldMs:init,endWorldMs:start+86400000,issuedRealMs:at-1000,expiresRealMs:at+3600000};a.approvalHash=await formalPopulationActivityApprovalHash(a);a.verified=true;
 insert('world63_pop_activity_approval_v1',a.activityApprovalId,a.initializationApprovalId,a.approvalReceipt,a.policyId,...vals,a.originDistrict,first,last,a.startWorldMs,a.endWorldMs,a.issuedRealMs,a.expiresRealMs,a.approvalHash);
 const oldScheduler=createFormalPopulationActivityScheduler({readInitializedPartition:readPartition,readApprovedActivityScope:async()=>a,readClock,now:()=>at});
 const o=await oldScheduler.advanceWave(env,group.map(e=>({...p,receiptId:e.receiptId,activityApprovalId,expectedSequence:0})),formalPopulationActivityAuthority);assert.equal(o.ok,true,JSON.stringify(o));assert.equal(o.confirmedNewTicks,group.length);
 insert('world63_pop_activity_revocation_v1',activityApprovalId,'fixture-revoke',at);
 for(const e of group.filter(x=>x.excluded)){const j='stale-job-'+e.stateId,old=get('SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=?',e.stateId);insert('world63_pop_activity_queue_job_v1',j,await hash(j),'{}',originDistrict,'init',a.approvalHash,1,e.initializedCount,oldThrough,oldThrough+7200000,at-7200000,at-3600000,3);insert('world63_pop_activity_queue_slot_v1',j,e.stateId,e.receiptId,e.stateHash,e.firstOrdinal,e.lastOrdinal,old.sequence,old.tick_hash,old.through_world_ms,old.world_version,old.processed_world_ms,old.clock_revision,old.clock_world_ms,oldThrough+7200000,'claimed','old-claim-'+e.stateId)}
}
const oldMs=performance.now()-oldStart,priorTicks=get('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').n,priorClaims=get("SELECT COUNT(*) n FROM world63_pop_activity_queue_slot_v1 WHERE status='claimed'").n;assert.equal(priorTicks,1322);assert.equal(priorClaims,31);
db.exec(source('world63-pop-current-activity-epoch-candidate.sql'));setWorld(5,start);rawWorld=start+1000;clockRevision=3;
const entries=selected.map(e=>{const t=get('SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=?',e.stateId);const {sourceDigest,district,excluded,...entry}=e;return {...entry,oldSequence:t.sequence,oldHash:t.tick_hash,oldThroughWorldMs:t.through_world_ms,previousScopeId:null,currentSequence:0,currentHash:null,currentThroughWorldMs:start}}).sort((a,b)=>a.firstOrdinal-b.firstOrdinal);
const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),pub=hex(await crypto.subtle.exportKey('raw',key.publicKey)),databaseHash=h('a'),scope={mode:CURRENT_SEGMENT_MODE,scopeId:'large-current',databaseHash,migrationApprovalReceipt:'synthetic-ddl',approvalReceipt:'synthetic-large-scope',...p,baselineWorldVersion:5,baselineWorldMs:start,baselineClockRevision:3,baselineClockWorldMs:start+1000,endWorldMs:start+86400000,issuedRealMs:at-1000,expiresRealMs:at+3600000,simulationOnly:true,authorizesActualActivity:false,historicalGapPolicy:'not-simulated',approvedPartitionCount:entries.length,approvedInitializedCount:585570,entries};
scope.scopeDigest=await currentSegmentScopeDigest(scope);scope.signatureHex=hex(await crypto.subtle.sign('Ed25519',key.privateKey,currentSegmentSigningBytes(scope)));
const owner=createCurrentModelSegmentOwner({deploymentApproval:{mode:CURRENT_SEGMENT_MODE,verifiedFormalDatabase:true,scopeDigest:scope.scopeDigest,databaseHash,publicKeyHex:pub},readVerifiedDatabaseIdentity:async()=>({verified:true,databaseHash}),readInitializedPartition:readPartition,readClock,now:()=>at});
const openStart=performance.now(),out=await owner.open(env,scope,currentSegmentAuthority),openMs=performance.now()-openStart;assert.equal(out.ok,true,JSON.stringify(out));assert.equal(out.confirmedNewBaselines,1);assert.equal(out.approvedInitializedCount,585570);assert.equal(out.confirmedNewTicks,0);
assert.equal(get('SELECT COUNT(*) n FROM world63_pop_current_activity_tick_v1').n,0);assert.equal(get('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').n,1322);assert.equal(get("SELECT COUNT(*) n FROM world63_pop_activity_queue_slot_v1 WHERE status='claimed'").n,31);
const bytes=get('SELECT length(scope_json) n FROM world63_pop_current_activity_epoch_v1').n;setWorld(6,start+3600000);rawWorld=start+3601000;
const wStart=performance.now(),wave=await owner.advanceWave(env,{scopeId:scope.scopeId,partitions:entries.slice(0,12).map(e=>({receiptId:e.receiptId,expectedSequence:0}))},currentSegmentAuthority),waveMs=performance.now()-wStart;
assert.equal(wave.ok,true,JSON.stringify(wave));assert.equal(wave.confirmedNewTicks,12);assert.equal(wave.modeledPersonMs,entries.slice(0,12).reduce((n,e)=>n+e.initializedCount*3600000,0));
console.log(JSON.stringify({test:'full 1291/585570 compact segment',actualSQLite:true,originalModel:true,initialOldRows:1322,excludedUnresolved:31,selected:1291,initialized:585570,scopeJsonBytes:bytes,oldFixtureBuildMs:oldMs,actualAtomicOpenMs:openMs,firstWaveMs:waveMs,confirmedNewTicks:12,modelPersonMs:wave.modeledPersonMs,productionWrites:0,official:false}));db.close();
