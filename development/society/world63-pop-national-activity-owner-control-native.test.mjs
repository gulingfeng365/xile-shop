import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
const {formalActivityOwnerFeed,formalActivityOwnerScopeDigest,parseFormalActivityOwnerScope,formalActivityOwnerPlan,createFormalNationalActivityOwnerControl}=process.env.FORMAL_ACTIVITY_OWNER_RUNTIME?await import(pathToFileURL(process.env.FORMAL_ACTIVITY_OWNER_RUNTIME).href):await import('./world63-pop-national-activity-owner-control.mjs');
import {nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
test('Workerd native D1 protected owner activity control bounded actual tick, synthetic source only',{timeout:120000},async t=>{
const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated test only')}}",d1Databases:{DB:'synthetic-activity-owner-fixture'}});t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');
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
];await db.batch(defs.map(q=>db.prepare(q)));
for(const f of ['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql']){const ddl=readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...ddl.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(v=>v.index);await db.batch(starts.map((v,i)=>db.prepare(ddl.slice(v,starts[i+1]??ddl.length).trim())))}
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)},h=x=>x.repeat(64),d=populationIndexInfo().districts[0],first=d.ordinalFirst,last=first+511,init=p.epochAt+100000,world=init+7200000,now=Date.now();
const insert=(t,...v)=>db.prepare('INSERT INTO '+t+' VALUES('+v.map(()=>'?').join(',')+')').bind(...v).run();
await insert('society_world',1,3,JSON.stringify({format:2,now:init}));await insert('society_receipts','',p.epochId,'initial-national-world',0,2,p.epochAt);
await insert('society_pop_generated_policy',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
await insert('world63_c38_allocation_manifest',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,h('f'),JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
await insert('society_pop_append_tranche_scope',p.appendTrancheId,p.epochId,p.epochAt,h('f'),p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
await insert('society_pop_append_tranche_approvals','S',p.appendTrancheId,2);await insert('society_pop_append_tranche_activations',p.appendTrancheId,p.epochId,p.epochAt,'S',2);await insert('society_pop_append_tranche_shards',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
const vals=Object.values(p),full=new Uint8Array(64).fill(255),zero=new Uint8Array(64);
await insert('world63_pop_compact_review_campaign_v1','campaign',...vals,d.district,first,last,'review',h('1'));
await insert('world63_pop_compact_identity_review_v1',h('2'),'campaign',h('1'),h('3'),...vals,d.district,first,last,512,full,3,init,h('4'),h('5'));
await insert('world63_pop_simulation_admission_approval_v1','elig','campaign',h('1'),d.district,first,last,'admission',...vals,h('6'));
await insert('world63_pop_simulation_admission_v1',h('2'),'elig',h('6'),3,init);
await insert('world63_pop_initial_simulation_approval_v1','init',h('2'),'initapproval',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,512,h('7'));
await insert('world63_pop_initial_simulation_partition_v1',h('8'),h('2'),'init',h('7'),ACTIVITY_STATE_POLICY,h('9'),h('0'),3,init,3,init,full,full,zero,512,512,0);
const a={activityApprovalId:'activity',initializationApprovalId:'init',approvalReceipt:'fixture',policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:first,lastOrdinal:last,startWorldMs:init,endWorldMs:world+7200000,issuedRealMs:now-1000,expiresRealMs:now+3600000};a.approvalHash=await formalPopulationActivityApprovalHash(a);a.verified=true;

await db.prepare('UPDATE society_world SET version=4,body=?').bind(JSON.stringify({format:2,now:world})).run();
let race=false,overlay=false,clockRace=false,clockReads=0;
const XILE_DB=db;
const reader=async()=>{const w=await db.prepare('SELECT * FROM society_world').first(),mask=new Uint8Array(64);if(overlay)mask[0]=1;return {ok:true,...p,receiptId:h('2'),stateId:h('8'),stateHash:h('0'),sourceDigest:h('9'),initializationApprovalId:'init',initializationApprovalHash:h('7'),policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,firstOrdinal:first,lastOrdinal:last,count:512,initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:zero,currentOverlayBitmap:mask,currentOverlayDigest:h(overlay?'1':'2'),currentOverlayOrdinals:overlay?[first]:[],initializationWorldMs:init,sourceObservedWorldMs:init,worldVersion:w.version,processedWorldMs:JSON.parse(w.body).now,rightsAuthority:false}};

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
clockReady=true;[code,result]=await call('next-wave');assert.equal(code,200,JSON.stringify(result));assert.equal(result.distinctActorsAtLatestCommittedTicks,512);assert.equal(result.actorsWithMinimumCommittedDuration,512);assert.equal(result.confirmedNewTicks,1);assert.equal(result.confirmedDurableTicks,1);assert.equal(result.actualCurrentPhysicalPresence,null);
[code,result]=await call('next-wave');assert.equal(code,200,JSON.stringify(result));assert.equal(result.code,'no-ready-partitions');assert.equal(result.confirmedNewTicks,0);assert.equal(result.distinctActorsAtLatestCommittedTicks,512);assert.equal((await db.prepare('SELECT COUNT(*) n FROM world63_pop_activity_tick_v1').first()).n,1);
await insert('world63_pop_activity_revocation_v1',manifest.jobId,'revoked',now);assert.equal((await call())[0],409);
t.diagnostic('Native Workerd D1: eligible 512, initialized 512, distinct committed activity 512, 1 tick and replay no duplicate; 599488 pending, source-only');
});
