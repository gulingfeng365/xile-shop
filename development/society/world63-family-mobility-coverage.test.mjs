import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeInitializationPlan,makeNationalInitializationRanges} from './world63-pop-initial-simulation-control.mjs';
import {makeNationalQualificationRanges,previousWindows} from './world63-pop-national-600k-ranges.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {familyCoverageAuthority as token,mobilityCapacity,openFamilyCoverage,familyMobilityObservation} from './world63-family-mobility-coverage.mjs';

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),
 sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999;
const init={...p,jobId:'test-coverage',initializationApprovalReceipt:'isolated-only'};
const scope={...init,approvedCount:600000,ranges:makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges())};
const window={start:0,count:2,worldVersion,worldMs};
test('exact existing national selection and structural capacity, no simulated owners',async()=>{
 assert.deepEqual(mobilityCapacity(),{people:600000,partitions:1322,cities:63,districts:296,capacityOnly:true,writes:0});
 assert.deepEqual(mobilityCapacity(true),{people:25000000,partitions:48976,cities:63,districts:296,capacityOnly:true,writes:0});
 assert.equal(await openFamilyCoverage({scope,c38:{}},Symbol()),null);
 const reader=await openFamilyCoverage({scope,c38:{}},token);
 assert.equal(reader.partitions,1322);
 const q=structuredClone(scope);q.ranges[0].lastOrdinal++;
 assert.equal(await openFamilyCoverage({scope:q,c38:{}},token),null);
 assert.equal((await reader.read({},window,Symbol())).ok,false);
 assert.equal((await reader.read({},{...window,count:4},token)).ok,false);
 assert.equal((await reader.read({},window,token)).ok,false);
});

// Same isolated SQL interfaces as the native population initialization tests.
// Review, admission and partition tables/triggers and initializer are the originals.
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
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT,current_json TEXT,world_version INTEGER,UNIQUE(epoch_id,epoch_at,ordinal))',
 'CREATE TABLE world63_c38_alias_index(manifest_id TEXT,formal_ordinal INTEGER PRIMARY KEY,formal_cid TEXT,generation INTEGER,source_ordinal INTEGER,origin_district TEXT)',
 'CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,manifest_id TEXT,district TEXT,world_version INTEGER,member_count INTEGER,members_json TEXT,source_digest TEXT,PRIMARY KEY(epoch_id,epoch_at,household_id))'
];
async function fixture(t){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 const db={prepare(sql){
  const stmt=sqlite.prepare(sql);
  return {bind(...args){
   const all=()=>({results:stmt.all(...args).map(r=>({...r})),success:true});
   return {all,first:()=>stmt.get(...args)??null,run:()=>stmt.run(...args)};
  }};
 },batch(stmts){
  sqlite.exec('BEGIN');
  try{const out=stmts.map(s=>s.all());sqlite.exec('COMMIT');return out}
  catch(e){sqlite.exec('ROLLBACK');throw e}
 }};
 const run=(sql,...args)=>sqlite.prepare(sql).run(...args);
 sqlite.exec(defs.join(';'));
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 const ds=populationIndexInfo().districts.filter(v=>v.ordinalLast-v.ordinalFirst>9000).slice(0,24);assert.equal(ds.length,24);
 const d=ds[0],first=d.ordinalFirst+1024;
 run('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
 for(const name of ['compact-identity-review','compact-simulation-admission','initial-simulation-state']){
  sqlite.exec(readFileSync(new URL('./world63-pop-'+name+'-candidate.sql',import.meta.url),'utf8'));
 }
 const env={XILE_DB:db},opaque=new WeakMap();
 const C={
  formalPopIdentityBatchAuthority:Symbol(),identityBridgeAuthority:Symbol(),
  async readFormalC38Bridge(){return {bridge:{readVerifiedManifestSummary:()=>({...p,
    rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false})}}},
  async readFormalPopIdentityBatch(_e,q){return makeSource(q)},
  async verifyFormalPopIdentityBatchReceipt(v){return opaque.get(v)}
 };
 async function makeSource(q){
  const rows=await Promise.all(Array.from({length:q.count},async(_,i)=>{
   const ordinal=q.firstOrdinal+i;
   return {ordinal,registeredCid:await generatedFormalCidProposal({...q,ordinal}),generation:1,
    materialized:false,lifeState:'unknown',adultQualification:{adult:true,source:'verified-c38-current-birth',worldMs:q.worldMs},
    admissionSource:'append-only-tranche-v1'};
  }));
  const value={ok:true,scope:{...p,worldVersion,worldMs},originDistrict:q.originDistrict,
   firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows};
  opaque.set(value,{ok:true,batchReceipt:hash([q.firstOrdinal,q.count])});
  return value;
 }
 const scope={...init,approvedCount:1024,ranges:[{originDistrict:d.district,firstOrdinal:first,
  lastOrdinal:first+1023,campaignId:null,approvalId:null}]};
 const plan=await makeInitializationPlan(scope);
 async function admit(r,i){
 const q={...p,worldVersion,worldMs,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,count:512},campaignId=r.campaignId??'test-review-'+i,approvalId=r.approvalId??'test-admit-'+i,approvalReceipt='fixture-review-'+i,lastOrdinal=q.firstOrdinal+511;
 const v=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);assert.ok(proof);assert.equal(proof.receiptId,r.receiptId);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-admission-'+i},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);
 }
 const reader=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async(_e,q)=>plan.find(r=>r.receiptId===q.receiptId)});
 for(const [i,a] of plan.entries()){
  await admit(a,i);
  run('INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)',
   a.initializationApprovalId,a.receiptId,a.approvalReceipt,a.policyId,a.targetKind,a.mask,a.selectedCount,a.approvalHash);
  const result=await reader.initialize(env,{...p,receiptId:a.receiptId,initializationApprovalId:init.jobId},formalPopulationStateAuthority);
  assert.ok(result.ok,result.code);
 }
 async function addFamily(id,offsets){
  const roster=[];
  for(const offset of offsets){
   const ordinal=first+offset,cid=await generatedFormalCidProposal({...p,ordinal});
   const member={household:id,lifeState:'active',age:28};
   run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?)',cid,p.epochId,p.epochAt,ordinal,1,2,hash(member),'generated-npc',JSON.stringify(member),worldVersion);
   run('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?)',p.manifestId,ordinal,cid,1,ordinal+11,d.district);
   roster.push({ordinal,cid,generation:1,sourceOrdinal:ordinal+11});
  }
  run('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?)',p.epochId,p.epochAt,id,p.manifestId,d.district,worldVersion,roster.length,JSON.stringify(roster),hash(roster));
 }
 const open=readMobility=>openFamilyCoverage({scope,c38:C,readMobility},token);
 return {open,addFamily,env,run,changes:()=>sqlite.prepare('SELECT total_changes() n').get().n};
}

test('verified partitions, whole cross-window households, unavailable titles and no data leakage',async t=>{
 const {open,addFamily,env,run,changes}=await fixture(t);
 const calls=[];
 const reader=await open(async(_env,family)=>{
  calls.push(family.householdId);
  const {householdId,members}=family;
  const cars=members.map(owner=>({householdId,owner,id:crypto.randomUUID(),tenure:'owned'}));
  return {...family,verified:true,completeTitleRead:true,
   demand:{householdId,group:'中等收入',desired:1,basis:'initial',writes:0},
   garage:members.length===1?null:{registered:2,cars,mapVehicles:1}};
 });
 const read=(q=window)=>reader.read(env,q,token);
 const empty=await read();assert.ok(empty.ok,empty.code);
 assert.equal(empty.modelOnlyPeople,1024);assert.equal(empty.registered.vehicles,null);assert.deepEqual(calls,[]);
 await addFamily('cross',[511,512]);await addFamily('single',[20]);
 const before=changes();
 const half=await read({...window,count:1});
 assert.equal(half.unresolvedPeople,1);assert.equal(half.verifiedHouseholds,1);
 assert.equal(half.registered.unknownHouseholds,1);assert.equal(half.registered.vehicles,null);assert.equal(half.demand.one,1);
 const both=await read();assert.ok(both.ok,both.code);
 assert.deepEqual(calls,['single','single','cross']);
 assert.equal(both.verifiedHouseholds,2);assert.equal(both.verifiedMembers,3);
 assert.equal(both.modelOnlyPeople,1021);assert.equal(both.unresolvedPeople,0);
 assert.equal(both.demand.one,2);assert.equal(both.byIncome[2].vehicles,2);
 assert.equal(both.registered.multiple,1);assert.equal(both.registered.vehicles,2);
 assert.equal(both.visible.vehicles,1);assert.equal(both.registered.zero,0);
 assert.doesNotMatch(JSON.stringify(both),/npc-cid-|cross|householdId|stateHash/);
 assert.equal(changes(),before);
 assert.equal((await read({...window,worldVersion:4})).ok,false);
 run('DELETE FROM world63_c38_alias_index WHERE formal_ordinal=(SELECT max(formal_ordinal) FROM world63_c38_alias_index)');
 assert.equal((await read()).unresolvedPeople,2);
 run('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)',init.jobId,'test-only',999);
 assert.equal((await read()).ok,false);
});
test('world changes during the read or duplicate ownership invalidate the whole result',async t=>{
 const {open,addFamily,env,run}=await fixture(t);
 await addFamily('first',[1]);await addFamily('second',[2]);
 const id=crypto.randomUUID();
 const duplicate=await open(async(_e,f)=>({...f,verified:true,completeTitleRead:true,garage:{
  cars:[{id,owner:f.members[0],householdId:f.householdId,tenure:'owned'}],registered:1,mapVehicles:null}}));
 assert.equal((await duplicate.read(env,window,token)).ok,false);
 const racing=await open(async()=>{run('UPDATE society_world SET version=version+1');return null});
 assert.equal((await racing.read(env,window,token)).code,'changed-during-read');
});
test('joining a household outside the reviewed partition suspends old roster attribution',async t=>{
 const {open,addFamily,env,run}=await fixture(t);
 await addFamily('moved',[3]);
 const reader=await open();
 const current=await reader.read(env,window,token);
 assert.equal(current.verifiedHouseholds,1);
 assert.equal(current.registered.vehicles,null);
 run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?)','fixture-other',p.epochId,p.epochAt,25000000,1,1,
  '2'.repeat(64),'player',JSON.stringify({household:'moved'}),worldVersion);
 const later=await reader.read(env,window,token);
 assert.equal(later.verifiedHouseholds,0);assert.equal(later.unresolvedPeople,1);
});
test('private binding adapter separates unavailable, verified no car and incomplete licence evidence',async()=>{
 const owner={cid:'fixture',generation:1,revision:11,stateHash:hash('member')};
 const f={...p,householdId:'test',worldVersion,worldMs,members:[owner]};
 const binding={owner,kind:'private',titleChecked:true,caravan:null,licensed:false};
 const facts={...f,verified:true,bindings:[binding],market:{owned:999,householdId:'spoof',now:1}};
 const read=familyMobilityObservation({
  readFacts:async()=>facts,
  familyGarage:()=>({cars:[],registered:0,mapVehicles:null}),
  familyDemand:({householdId,owned,now})=>({householdId,owned,now})
 });
 const v=await read({},f);
 assert.deepEqual(v.demand,{householdId:'test',owned:0,now:worldMs});
 binding.licensed=undefined;
 assert.equal((await read({},f)).demand,null);
 binding.titleChecked=false;assert.equal(await read({},f),null);
 binding.titleChecked=true;binding.owner={...owner,revision:12};assert.equal(await read({},f),null);
});

// Optional cross-PR acceptance on an integration tree, never emulated with
// substitutes if the host requests this check and a dependency is absent.
if(process.env.FAMILY_MOBILITY_INTEGRATION==='1')test('C38 → #990 demand + #997 real dealer title + visible-instance registry',async t=>{
 const {familyGarage,familyTrade}=await import('./world63-family-mobility.mjs');
 const {familyDemand,calibrateDemand}=await import('./world63-family-mobility-demand.mjs');
 const {default:proof}=await import('./world63-c38-income-projection-proof.json',{with:{type:'json'}});
 const {initialIncomeForScore}=await import('./world63-c38-income-distribution.mjs');
 const {create}=await import('./model.mjs');
 const {quoteCar}=await import('../../site/city2d-fleet.js');
 const {region,simulate}=await import('../../site/city2d-region.js');
 const {expand}=await import('../../site/city2d-roam.js');
 const world=expand(region(simulate(0)),0,()=>{}),s=create(worldMs);
 const {open,addFamily,env}=await fixture(t);
 await addFamily('cross',[511,512]);
 let visible=null;
 const title={};
 const readMobility=familyMobilityObservation({familyDemand,familyGarage,world,offset:calibrateDemand(proof).offset,
  readFacts:async(_env,f)=>{
   const bindings=f.members.map(owner=>({owner,kind:'private',titleChecked:true,licensed:true,
    caravan:title[owner.cid]??null}));
   return {...f,bindings,verified:true,visibleInstances:visible,
    market:{area:'urban',transit:.6,spaces:2,model:1,savings:90000,initial:initialIncomeForScore(1,new Map([[1,1200]]),528,1.5,2)}};
  }});
 let family;
 const reader=await open((e,f)=>{family=f;return readMobility(e,f)});
 const read=()=>reader.read(env,window,token);
 const before=await read();
 assert.equal(before.demand.households,1);assert.equal(before.registered.zero,1);
 assert.equal(before.visible.vehicles,null);
 const owner=family.members[0];s.people.buyer={...owner};
 const price=quoteCar(1).total;
 const delta=familyTrade(s,{family,owner,uid:'buyer',world,kind:'private',peers:[]},{type:'registerCar',model:1,city:0,price});
 assert.equal(delta,-price);
 title[owner.cid]=s.people.buyer.caravan;
 visible=new Set();
 const registered=await read();
 assert.equal(registered.demand.vehicles,before.demand.vehicles);
 assert.equal(registered.registered.one,1);assert.equal(registered.visible.vehicles,0);
 visible.add(title[owner.cid].vehicleInstanceId);
 const parked=await read();
 assert.equal(parked.visible.vehicles,1);assert.equal(parked.registered.vehicles,1);
});
