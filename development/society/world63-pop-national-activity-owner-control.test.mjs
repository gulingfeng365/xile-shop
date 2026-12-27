import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
import {formalActivityOwnerFeed,formalActivityOwnerScopeDigest,parseFormalActivityOwnerScope,formalActivityOwnerPlan,createFormalNationalActivityOwnerControl} from './world63-pop-national-activity-owner-control.mjs';
import {nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
for(const postHeadRace of [false,true])test('protected owner activity control uses exact 600k plan, writes only real initialized receipt '+(postHeadRace?'post-head race':'ordinary'),async()=>{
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
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},h=x=>x.repeat(64),d=populationIndexInfo().districts[0],first=d.ordinalFirst,last=first+511,init=p.epochAt+100000,world=init+7200000,now=Date.now();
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

db.prepare('UPDATE society_world SET version=4,body=?').run(JSON.stringify({format:2,now:world}));
let race=false,overlay=false,clockRace=false,clockReads=0;
const XILE_DB={prepare(s){let args=[];return {sql:s,bind(...a){args=a;return this},first:async()=>db.prepare(s).get(...args),all:async()=>({results:db.prepare(s).all(...args)}),run:async()=>{if(/^SELECT/i.test(s.trim()))return {success:true,results:db.prepare(s).all(...args),meta:{changes:0}};const {changes}=db.prepare(s).run(...args);return {success:true,meta:{changes}}}}},async batch(stmts){if(race){race=false;overlay=true;insert('society_pop_members','fixture',p.epochId,p.epochAt,first,1,1,h('4'),'generated-npc')};db.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());db.exec('COMMIT');if(postHeadRace&&stmts.some(x=>x.sql?.startsWith('INSERT INTO world63_pop_activity_tick_v1')))db.prepare('UPDATE society_world SET version=version+1 WHERE singleton=1').run();return out}catch(e){db.exec('ROLLBACK');throw e}}};
const reader=async()=>{const w=db.prepare('SELECT * FROM society_world').get(),mask=new Uint8Array(64);if(overlay)mask[0]=1;return {ok:true,...p,receiptId:h('2'),stateId:h('8'),stateHash:h('0'),sourceDigest:h('9'),initializationApprovalId:'init',initializationApprovalHash:h('7'),policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,firstOrdinal:first,lastOrdinal:last,count:512,initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:zero,currentOverlayBitmap:mask,currentOverlayDigest:h(overlay?'1':'2'),currentOverlayOrdinals:overlay?[first]:[],initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}};

const manifest={mode:'formal-national-pop-activity-control-v1',jobId:'owner-activity-fixture',formalDatabaseHash:h('a'),migrationApprovalReceipt:'fixture-migration',activityApprovalReceipt:'fixture-activity',initializationJobId:'init',initializationApprovalId:'init',issuedRealMs:now-1000,expiresRealMs:now+3600000,...p,approvedCount:600000,sourcePlanDigest:await nationalQualificationRangeDigest(),startWorldMs:init,endWorldMs:world+7200000,minimumActivityMs:7200000};
manifest.scopeDigest=await formalActivityOwnerScopeDigest(manifest);
assert.ok(await parseFormalActivityOwnerScope(JSON.stringify(manifest)));
assert.equal(formalActivityOwnerPlan().approvedCount,600000);assert.equal(formalActivityOwnerPlan().windows,319);
const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','initializationJobId','initializationApprovalId','issuedRealMs','expiresRealMs'].map(k=>[k,manifest[k]]))});
const slotProofs=formalActivityOwnerPlan().plan.map(([_,originDistrict,firstOrdinal,lastOrdinal],i)=>({originDistrict,firstOrdinal,lastOrdinal,receiptId:i===0?h('2'):(i+100).toString(16).padStart(64,'0'),approvalHash:i===0?h('7'):(i+2000).toString(16).padStart(64,'0')}));
let clockReady=false;
const control=createFormalNationalActivityOwnerControl({
 authorize:async (req)=>req.headers.get('X-Fixture-Owner'),
 stateInitializer:{readInitializedPartition:reader,readState:async()=>null},
 readClock:async()=>({worldMs:world,motionMs:world,protocol:'world63-dual-phase-v1',revision:1,paused:false,rate:1.5}),
 readProcessedClock:async()=>({source:'formal-committed-processed-clock-v1',...p,worldVersion:4,processedWorldMs:world,authoritativeWorldMs:world,readyForActualActivities:clockReady,paused:false}),
 readApprovedInitializationJob:async()=>({verified:true,jobId:'init',initializationApprovalId:'init',approvedCount:600000,sourcePlanDigest:manifest.sourcePlanDigest,slotProofs,...p}),
 deploymentApproval:pin
});
const env={XILE_DB,XILE_OWNER_UID:'fixture-owner',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE:JSON.stringify(manifest)};
const url='https://xn--fjqs1p.shop/api/world/world63/society?feed='+formalActivityOwnerFeed;
const call=async(op='status',auth='fixture-owner',data={op})=>{const req=new Request(url,{method:op==='status'?'GET':'POST',headers:{'X-Fixture-Owner':auth,'Origin':'https://xn--fjqs1p.shop','Sec-Fetch-Site':'same-origin','Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},...(op==='status'?{}:{body:JSON.stringify(data)})});const r=await control(req,env);return [r.status,await r.json()]};
assert.equal((await call('status','not-owner'))[0],403);assert.equal((await call('next-wave','fixture-owner',{op:'next-wave',ordinal:1}))[0],400);
let [code,result]=await call();assert.equal(code,200,JSON.stringify(result));assert.equal(result.approvedScopePeople,600000);assert.equal(result.eligiblePersistedPeople,512);assert.equal(result.initializedSimulationActors,512);assert.equal(result.distinctActorsAtLatestCommittedTicks,0);
[code,result]=await call('next-wave');assert.equal(code,409,JSON.stringify(result));assert.equal(result.code,'ordinary-committed-world-clock-catchup-needed');
clockReady=true;[code,result]=await call('next-wave');if(postHeadRace){assert.equal(code,409,JSON.stringify(result));assert.equal(result.code,'clock-head-or-approval-changed-after-wave');assert.equal(result.noResubmit,true);assert.equal(result.confirmedNewTicks,1);assert.equal(result.confirmedDurableTicks,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').get().n,1);const [c,status]=await call();assert.equal(c,200);assert.equal(status.distinctActorsAtLatestCommittedTicks,512);db.close();return}assert.equal(code,200,JSON.stringify(result));assert.equal(result.distinctActorsAtLatestCommittedTicks,512);assert.equal(result.actorsWithMinimumCommittedDuration,512);assert.equal(result.confirmedNewTicks,1);assert.equal(result.confirmedDurableTicks,1);assert.equal(result.actualCurrentPhysicalPresence,null);
[code,result]=await call('next-wave');assert.equal(code,200,JSON.stringify(result));assert.equal(result.code,'no-ready-partitions');assert.equal(result.confirmedNewTicks,0);assert.equal(result.distinctActorsAtLatestCommittedTicks,512);assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').get().n,1);
insert('world63_pop_activity_revocation_v1',manifest.jobId,'revoked',now);assert.equal((await call())[0],409);
db.close();
});
