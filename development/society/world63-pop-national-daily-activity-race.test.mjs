import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
for(const firstCycleOnly of [false,true])test('actual SQLite atomic daily tick and canonical-owner takeover race (synthetic) '+(firstCycleOnly?'bounded first cycle':'existing cycle'),async()=>{
const db=new DatabaseSync(':memory:');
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
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)'
];for(const q of defs)db.exec(q);
for(const f of ['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql'])db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},h=x=>x.repeat(64),d=populationIndexInfo().districts[0],first=d.ordinalFirst,last=first+511,init=p.epochAt+100000,world=init+(firstCycleOnly?3600000:7200000),now=Date.now();
const insert=(t,...v)=>db.prepare('INSERT INTO '+t+' VALUES('+v.map(()=>'?').join(',')+')').run(...v);
insert('society_world',1,3,JSON.stringify({format:2,now:init}));insert('society_receipts','',p.epochId,'initial-national-world',0,2,p.epochAt);
insert('society_pop_generated_policy',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
insert('world63_c38_allocation_manifest',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,h('f'),JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
insert('society_pop_append_tranche_scope',p.appendTrancheId,p.epochId,p.epochAt,h('f'),p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
insert('society_pop_append_tranche_approvals','S',p.appendTrancheId,2);insert('society_pop_append_tranche_activations',p.appendTrancheId,p.epochId,p.epochAt,'S',2);insert('society_pop_append_tranche_shards',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
const vals=Object.values(p),full=new Uint8Array(64).fill(255),zero=new Uint8Array(64);
insert('world63_pop_compact_review_campaign_v1','campaign',...vals,d.district,first,last,'review',h('1'));
insert('world63_pop_compact_identity_review_v1',h('2'),'campaign',h('1'),h('3'),...vals,d.district,first,last,512,full,3,init,h('4'),h('5'));
insert('world63_pop_simulation_admission_approval_v1','elig','campaign',h('1'),d.district,first,last,'admission',...vals,h('6'));
insert('world63_pop_simulation_admission_v1',h('2'),'elig',h('6'),3,init);
insert('world63_pop_initial_simulation_approval_v1','init',h('2'),'initapproval',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,512,h('7'));
insert('world63_pop_initial_simulation_partition_v1',h('8'),h('2'),'init',h('7'),ACTIVITY_STATE_POLICY,h('9'),h('0'),3,init,3,init,full,full,zero,512,512,0);
const a={activityApprovalId:'activity',initializationApprovalId:'init',approvalReceipt:'fixture',policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:first,lastOrdinal:last,startWorldMs:init,endWorldMs:world+7200000,issuedRealMs:now-1000,expiresRealMs:now+3600000};a.approvalHash=await formalPopulationActivityApprovalHash(a);a.verified=true;
insert('world63_pop_activity_approval_v1',a.activityApprovalId,a.initializationApprovalId,a.approvalReceipt,a.policyId,...vals,a.originDistrict,first,last,a.startWorldMs,a.endWorldMs,a.issuedRealMs,a.expiresRealMs,a.approvalHash);
db.prepare('UPDATE society_world SET version=4,body=?').run(JSON.stringify({format:2,now:world}));
let race=false,overlay=false,clockRace=false,clockReads=0,rawWorld=world+14400000;
const XILE_DB={prepare(s){let args=[];return {bind(...a){args=a;return this},first:async()=>db.prepare(s).get(...args),all:async()=>({results:db.prepare(s).all(...args)}),run:async()=>{const {changes}=db.prepare(s).run(...args);return {success:true,meta:{changes}}}}},async batch(stmts){if(race){race=false;overlay=true;insert('society_pop_members','fixture',p.epochId,p.epochAt,first,1,1,h('4'),'generated-npc')};db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
const reader=async()=>{const w=db.prepare('SELECT * FROM society_world').get(),mask=new Uint8Array(64);if(overlay)mask[0]=1;return {ok:true,...p,receiptId:h('2'),stateId:h('8'),stateHash:h('0'),sourceDigest:h('9'),initializationApprovalId:'init',initializationApprovalHash:h('7'),policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,firstOrdinal:first,lastOrdinal:last,count:512,initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:zero,currentOverlayBitmap:mask,currentOverlayDigest:h(overlay?'1':'2'),currentOverlayOrdinals:overlay?[first]:[],initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}};
const scheduler=(extra={})=>createFormalPopulationActivityScheduler({firstCycleMaxMs:firstCycleOnly?7200000:null,...extra,readInitializedPartition:reader,readApprovedActivityScope:async()=>a,readClock:async()=>{clockReads++;const paused=clockRace&&clockReads===2;return {worldMs:rawWorld,motionMs:rawWorld,protocol:'world63-dual-phase-v1',revision:paused?2:1,paused,rate:paused?0:1.5}}}),q={...p,receiptId:h('2'),activityApprovalId:'activity',expectedSequence:0},e={XILE_DB},auth=formalPopulationActivityAuthority;
let t=await scheduler({expectedProcessedHead:{worldVersion:1,processedWorldMs:world}}).advanceWave(e,[q],auth);assert.equal(t.code,'approved-processed-head-changed');assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').get().n,0);
clockReads=0;clockRace=true;t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.code,'authoritative-clock-changed-before-commit');assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').get().n,0);clockRace=false;
t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.ok,true,JSON.stringify(t));assert.equal(t.activePeopleAtCommittedTicks,512);assert.equal(t.confirmedNewTicks,1);
db.prepare('UPDATE society_world SET version=5,body=?').run(JSON.stringify({format:2,now:world+7200000}));
race=true;q.expectedSequence=1;t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.ok,false,JSON.stringify(t));assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').get().n,1);
t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.ok,true,JSON.stringify(t));assert.equal(t.activePeopleAtCommittedTicks,511);
if(firstCycleOnly){assert.equal(db.prepare('SELECT through_world_ms FROM world63_pop_activity_tick_v1 ORDER BY sequence DESC LIMIT 1').get().through_world_ms,init+7200000);q.expectedSequence=2;t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.confirmedNewTicks,0);
 rawWorld--;t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.code,'head-unverified-or-clock-regressed');rawWorld++;
 db.prepare('UPDATE society_world SET version=6,body=?').run(JSON.stringify({format:2,now:world+7200000-1}));t=await scheduler().advanceWave(e,[q],auth);assert.equal(t.code,'head-unverified-or-clock-regressed');assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').get().n,2)}
db.close();
});

