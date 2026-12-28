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
import {generatedFormalCidProposal,formalPopDurableAuthority as civil,
 formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 materializeFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,formalPopulationActivityApprovalHash,createFormalPopulationActivityScheduler,
 formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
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
 'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)',
 'CREATE TABLE users(id TEXT PRIMARY KEY)',
 'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)',
 'CREATE TABLE world63_c38_alias_index(manifest_id TEXT,formal_ordinal INTEGER PRIMARY KEY,formal_cid TEXT,generation INTEGER,source_ordinal INTEGER,origin_district TEXT)',
 'CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,manifest_id TEXT,district TEXT,world_version INTEGER,member_count INTEGER,members_json TEXT,source_digest TEXT,PRIMARY KEY(epoch_id,epoch_at,household_id))'
];
async function fixture(t,partitions=2,national=false){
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
 sqlite.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8'));
 run('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',
  p.epochId,p.epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 const ds=populationIndexInfo().districts.filter(v=>v.ordinalLast-v.ordinalFirst>9000).slice(0,24);assert.equal(ds.length,24);
 const d=ds[0],first=d.ordinalFirst+1024;
 for(const row of national?populationIndexInfo().districts:[d])run('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)',p.appendTrancheId,row.district,row.ordinalFirst,row.ordinalLast);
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
 const scope=national?{...init,approvedCount:600000,ranges:makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges())}:{...init,approvedCount:512*partitions,ranges:[{originDistrict:d.district,firstOrdinal:first,
  lastOrdinal:first+512*partitions-1,campaignId:null,approvalId:null}]};
 const plan=await makeInitializationPlan(scope);
 async function admit(r,i){
 const q={...p,worldVersion,worldMs,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,count:r.count},campaignId=r.campaignId??'test-review-'+i,approvalId=r.approvalId??'test-admit-'+i,lastOrdinal=r.lastOrdinal;
 const window=scope.ranges.find(w=>w.firstOrdinal<=r.firstOrdinal&&w.lastOrdinal>=r.lastOrdinal);
 const from=r.campaignId?window.firstOrdinal:q.firstOrdinal,through=r.campaignId?window.lastOrdinal:lastOrdinal;
 const approvalReceipt='fixture-review-'+from;
 const v=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,v,q,formalCompactIdentityReviewAuthority);assert.ok(proof);assert.equal(proof.receiptId,r.receiptId);
 const c={...q,campaignId,firstOrdinal:from,lastOrdinal:through,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-admission-'+from},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 if(q.firstOrdinal===from){
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,from,through,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,from,through,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 }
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
 // Isolated owner proofs for the original admission and event triggers.
 function approve(v){
  assert.ok(v);
  run('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,'+
   'expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
   p.epochId,p.epochAt,v.proofId,v.kind,v.ordinal,v.cid,v.generation,v.expectedRevision,
   v.worldVersion,v.payloadHash,v.authorityDomain);
 }
 async function addMember(ordinal,householdId){
  const cid=await generatedFormalCidProposal({...p,ordinal});
  const {populationReference}=resolveGeneratedPopulation(ordinal,p);
  const next=()=>({epochId:p.epochId,epochAt:p.epochAt,ordinal,cid,generation:1,populationReference,
   worldVersion:sqlite.prepare('SELECT version FROM society_world').get().version,
   proofId:crypto.randomUUID(),requestId:crypto.randomUUID()});
  const q={...next(),sourceKind:'generated-npc',sourceRevision:0,sourceKey:populationReference};
  approve(await formalPopAdmissionProofDescriptor(q,civil));
  const saved=await materializeFormalPopMember(db,q,civil);
  assert.ok(saved.ok,saved.code);
  let revision=1;
  for(const [type,data] of [['life-state',{lifeState:'active',age:28}],['household',{householdId}]]){
   const event={...next(),type,data,worldMs,expectedRevision:revision++};
   approve(await formalPopEventProofDescriptor(event,civil));
   const v=await appendFormalPopEvent(db,event,civil);
   assert.ok(v.ok,v.code);
  }
  return cid;
 }
 async function addFamily(id,offsets){
  const roster=[];
  for(const offset of offsets){
   const ordinal=first+offset,cid=await addMember(ordinal,id);
   run('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?)',p.manifestId,ordinal,cid,1,ordinal+11,d.district);
   roster.push({ordinal,cid,generation:1,sourceOrdinal:ordinal+11});
  }
  run('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?)',p.epochId,p.epochAt,id,p.manifestId,d.district,worldVersion,roster.length,JSON.stringify(roster),hash(roster));
 }
 const open=readMobility=>openFamilyCoverage({scope,c38:C,readMobility},token);
 return {open,addFamily,addMember,env,run,sqlite,scope,c38:C,reader,plan,changes:()=>sqlite.prepare('SELECT total_changes() n').get().n};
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
 const {open,addFamily,addMember,env}=await fixture(t);
 await addFamily('moved',[3]);
 const reader=await open();
 const current=await reader.read(env,window,token);
 assert.equal(current.verifiedHouseholds,1);
 assert.equal(current.registered.vehicles,null);
 await addMember(25000000,'moved');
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

test('four named non-adjacent partitions count people locally and the full household once',async t=>{
 const {open,addFamily,env,changes}=await fixture(t,5);
 await addFamily('wide',[2120,1202,813,70]);
 await addFamily('solo',[1635]);
 await addFamily('outside',[40,3402]);
 const calls=[];
 const reader=await open(async(_e,f)=>{
  calls.push(f.householdId);
  assert.equal(f.manifestId,p.manifestId);
  const cars=f.members.map((owner,i)=>({owner,id:crypto.randomUUID(),householdId:f.householdId,tenure:i===2?'rental':'owned'}));
  return {...f,verified:true,completeTitleRead:true,
   demand:{householdId:f.householdId,group:'中等收入',basis:'initial',desired:1,writes:0},
   garage:{cars,registered:cars.filter(c=>c.tenure==='owned').length,mapVehicles:1}};
 });
 const before=changes(),rows=[];
 for(const start of [4,1,3,2,0]){
  const row=await reader.readOwned(env,{start,worldMs,worldVersion},token);
  assert.equal(row.ok,true,row.code);
  assert.equal(row.selectedPeople,512);
  assert.equal(row.verifiedMembers,1);
  assert.equal(row.verifiedHouseholds,[3,0].includes(start)?1:0);
  rows.push(row);
 }
 assert.deepEqual(calls,['solo','wide']);
 const atlas=reader.combineByOrigin(rows,token);
 assert.equal(atlas.ok,true);
 assert.equal(atlas.byCity.length,1);
 assert.equal(atlas.byDistrict.length,1);
 for(const part of [atlas.summary,...atlas.byCity,...atlas.byDistrict]){
  assert.equal(part.registered.vehicles,4);
  assert.equal(part.visible.vehicles,2);
  assert.equal(part.allRegistered,null);
  assert.equal(part.allVisible,null);
  assert.equal(part.completeFleet,false);
 }
 assert.equal(reader.combineByOrigin(structuredClone(rows),token).code,'unverified-read');
 assert.equal(reader.combineByOrigin([...rows.slice(1),rows[1]],token).code,'duplicate-partition');
 assert.equal(reader.combineByOrigin(rows,Symbol()).ok,false);
 const total=reader.combineOwned(rows,token);
 assert.ok(total.ok,total.code);
 assert.equal(total.selectedPeople,2560);
 assert.equal(total.verifiedMembers,5);
 assert.equal(total.modelOnlyPeople,2554);
 assert.equal(total.unresolvedPeople,1);
 assert.equal(total.verifiedHouseholds,2);
 assert.equal(total.registered.one,1);
 assert.equal(total.registered.multiple,1);
 assert.equal(total.registered.vehicles,4);
 assert.equal(total.rentals,1);
 assert.equal(total.visible.vehicles,2);
 assert.equal(total.byIncome[2].one,2);
 assert.doesNotMatch(JSON.stringify(total),/solo|wide|npc-cid|ordinal|receiptId|owner/);
 assert.equal(changes(),before);
 assert.equal(reader.combineOwned(rows,Symbol()).ok,false);
 assert.equal(reader.combineOwned(rows.slice(1),token).code,'incomplete-job');
 assert.equal(reader.combineOwned([rows[1],...rows.slice(1)],token).code,'duplicate-partition');
 assert.equal(reader.combineOwned(structuredClone(rows),token).code,'unverified-read');
 rows[0].registered.vehicles=40;
 assert.equal(reader.combineOwned(rows,token).code,'unverified-read');
 assert.equal((await reader.readOwned(env,window,token)).ok,false);
});

test('same-version roster changes and titles repeated across distant reads fail closed',async t=>{
 const {open,addFamily,addMember,env,run}=await fixture(t);
 await addFamily('shared',[10,801]);
 await addFamily('one',[33]);await addFamily('two',[918]);
 const id=crypto.randomUUID();
 const service=await open(async(_e,f)=>!['one','two'].includes(f.householdId)?null:{...f,verified:true,completeTitleRead:true,
  garage:{registered:1,mapVehicles:null,cars:[{id,householdId:f.householdId,owner:f.members[0],tenure:'owned'}]}});
 const read=(start,version=worldVersion)=>service.readOwned(env,{start,worldMs,worldVersion:version},token);
 const left=await read(0),right=await read(1);
 assert.equal(service.combineOwned([left,right],token).code,'duplicate-registration');
 assert.equal(service.combineByOrigin([right,left],token).code,'duplicate-registration');
 await addFamily('later',[875]);
 const changed=await read(1);
 assert.equal(changed.ok,true,changed.code);
 assert.equal(service.combineOwned([left,changed],token).code,'mixed-overlay');
 run('UPDATE society_world SET version=4');
 const next=await read(1,4);
 assert.equal(service.combineOwned([left,next],token).code,'mixed-head');
 const race=await open(async(_e,f)=>{
  if(f.householdId==='shared')await addMember(25000000,'shared');
  return null;
 });
 const stale=await race.readOwned(env,{start:0,worldMs,worldVersion:4},token);
 assert.equal(stale.code,'changed-during-read');
});

// Optional cross-PR acceptance. Only the canonical generated principal may
// supply an NPC title. A missing account can never become a player account.
if(process.env.FAMILY_MOBILITY_INTEGRATION==='1')test('initialized partition → durable household → canonical registry and C38 demand',async t=>{
 const {createFamilyRegistry,familyRegistryAuthority}=await import('./world63-family-mobility-registry.mjs');
 const {familyDemand,familyVehicleTarget,calibrateDemand}=await import('./world63-family-mobility-demand.mjs');
 const {default:proof}=await import('./world63-c38-income-projection-proof.json',{with:{type:'json'}});
 const {region,simulate}=await import('../../site/city2d-region.js');
 const {expand}=await import('../../site/city2d-roam.js');
 const world=expand(region(simulate(0)),0,()=>{});
 const {open,addFamily,env,changes,sqlite}=await fixture(t);
 await addFamily('cross',[511,512]);
 const before=changes();
 const readMobility=createFamilyRegistry({manifestId:p.manifestId,world,familyDemand,familyVehicleTarget,
  offset:calibrateDemand(proof).offset,readInputs:async(_e,f)=>{
   assert.equal(f.householdId,'cross');
   assert.equal(f.members.length,2);
   assert.ok(f.members.every(m=>m.vehicleInstanceId===null&&m.titleRevision===null));
   return {...f,verified:true,members:f.members.map(m=>({...m,licensed:true})),visibleInstances:new Set(),
    market:{area:'urban',transit:.6,spaces:2,model:1,score:1,scoreIncome:new Map([[1,1200]])}};
  }},familyRegistryAuthority);
 const reader=await open(readMobility);
 const read=start=>reader.readOwned(env,{start,worldVersion,worldMs},token);
 const result=reader.combineOwned([await read(0),await read(1)],token);
 assert.equal(result.ok,true,result.code);
 assert.equal(result.demand.households,1);
 assert.equal(result.registered.unknownHouseholds,1);
 assert.equal(result.registered.zero,0);
 assert.equal(result.registered.vehicles,null);
 assert.equal(result.visible.vehicles,null);
 assert.equal(result.rentals,null);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM society_entities').get().n,0);
 assert.equal(changes(),before);
});

// Commit authentic isolated activity rows via the owner's scheduler and
// its own DDL before exercising our read-only aggregate.
async function startActivities(f){
 const {scope,plan,reader,sqlite,run,env}=f;
 const next=worldMs+7200000,now=Date.now();
 sqlite.exec(readFileSync(new URL('./world63-pop-national-daily-activity-candidate.sql',import.meta.url),'utf8'));
 const {originDistrict,firstOrdinal,lastOrdinal}=scope.ranges[0];
 const a={activityApprovalId:'fixture-activity',initializationApprovalId:init.jobId,approvalReceipt:'fixture-activity-only',
  policyId:ACTIVITY_POLICY,...p,originDistrict,firstOrdinal,lastOrdinal,startWorldMs:worldMs,endWorldMs:next+7200000,
  issuedRealMs:now-500,expiresRealMs:now+3600000};
 a.approvalHash=await formalPopulationActivityApprovalHash(a);
 run('INSERT INTO world63_pop_activity_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',...Object.values(a));
 let frame;
 const owner=createFormalPopulationActivityScheduler({
  readInitializedPartition:(e,q)=>reader.readInitializedPartition(e,q,formalPopulationStateAuthority),
  readApprovedActivityScope:async()=>({...a,verified:true}),
  readClock:async()=>({protocol:'world63-dual-phase-v1',worldMs:frame.worldMs,motionMs:frame.worldMs,
   paused:false,rate:1.5,revision:frame.worldVersion})
 });
 async function commit(sequence=1,rows=plan){
  const through=worldMs+7200000*sequence;
  frame={worldMs:through,worldVersion:worldVersion+sequence,
   activity:{activityApprovalId:a.activityApprovalId,sequence,fromWorldMs:through-7200000,throughWorldMs:through}};
  run('UPDATE society_world SET version=?,body=? WHERE singleton=1',frame.worldVersion,JSON.stringify({format:2,now:through}));
  const requests=rows.map(({receiptId})=>({...p,receiptId,activityApprovalId:a.activityApprovalId,expectedSequence:sequence-1}));
  const r=await owner.advanceWave(env,requests,formalPopulationActivityAuthority);
  assert.equal(r.ok,true,r.code);
  return frame;
 }
 function revoke(){run('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)',a.activityApprovalId,'test-revoked',Date.now())}
 return {commit,revoke};
}

test('committed activity joins the exact initialized window without counting a schedule as a car or journey',async t=>{
 const f=await fixture(t);
 await f.addFamily('spanning-current',[1,513]);
 const {commit,revoke}=await startActivities(f);
 const service=await f.open(),frame=await commit();
 const read=(start,h=frame)=>service.readCommitted(f.env,{...h,start},token);
 const changes=f.changes(),left=await read(0),right=await read(1);
 assert.equal(left.ok,true,left.code);
 assert.equal(right.ok,true,right.code);
 const total=service.combineOwned([right,left],token);
 assert.equal(total.ok,true,total.code);
 assert.equal(total.selectedPeople,1024);assert.equal(total.verifiedHouseholds,1);
 const atlas=service.combineByOrigin([right,left],token);
 assert.equal(atlas.ok,true);
 assert.deepEqual(atlas.byDistrict[0].activity,total.activity);
 assert.equal(atlas.byCity[0].allRegistered,null);
 assert.equal(total.registered.vehicles,null);assert.equal(total.visible.vehicles,null);
 assert.equal(total.demand.vehicles,null);assert.equal(total.authorizesAssets,false);
 assert.deepEqual(total.activity,{simulationOnly:true,sequence:1,activePeople:1022,excludedPeople:2,
  fromWorldMs:worldMs,throughWorldMs:worldMs+7200000,personMs:1022*7200000});
 assert.equal(service.combineOwned([left,await service.readOwned(f.env,{...frame,start:1},token)],token).code,'mixed-activity');
 assert.ok(!JSON.stringify(total).includes('fixture-activity'));
 for(const patch of [{sequence:2},{throughWorldMs:worldMs+7100000},{activityApprovalId:'wrong'}]){
  assert.equal((await read(0,{...frame,activity:{...frame.activity,...patch}})).ok,false);
 }
 assert.equal(f.changes(),changes);
 const next=await commit(2);
 const newer=await read(1,next);
 assert.equal(newer.ok,true,newer.code);
 assert.equal(service.combineOwned([left,newer],token).code,'mixed-activity');
 assert.equal((await read(0,{...next,activity:frame.activity})).ok,false);
 revoke();
 assert.equal((await read(0,next)).code,'unverified-activity');
});

test('revocation inside the household read, a missing tick and post-commit civil changes fail closed',async t=>{
 const f=await fixture(t,3);
 await f.addFamily('current',[1]);
 const {commit,revoke}=await startActivities(f);
 const head=await commit(1,f.plan.slice(0,2));
 const normal=await f.open();
 assert.equal((await normal.readCommitted(f.env,{...head,start:2},token)).code,'unverified-activity');
 await f.addFamily('changed',[521]);
 assert.equal((await normal.readCommitted(f.env,{...head,start:1},token)).code,'unverified-activity');
 const changed=await f.open(async()=>{revoke();return null});
 assert.equal((await changed.readCommitted(f.env,{...head,start:0},token)).code,'activity-changed-during-read');
});

if(process.env.MINIFLARE_MODULE)test('isolated D1 consumes stored activity rows and binary selection masks without adding a single receipt',async t=>{
 const {pathToFileURL}=await import('node:url');
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'coverage-test'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),env={XILE_DB:db};
 const f=await fixture(t);
 await f.addFamily('spanning-committed',[1,513]);
 const {commit}=await startActivities(f);
 const frame=await commit();
 // Transfer only the test's in-memory fixture. Do not JSON-convert bitmaps.
 const schema=f.sqlite.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 const tables=schema.filter(x=>x.type==='table');
 await db.batch(tables.map(x=>db.prepare(x.sql)));
 const inserts=[];
 for(const {name} of tables){
  assert.match(name,/^[a-zA-Z0-9_]+$/);
  for(const row of f.sqlite.prepare('SELECT * FROM '+name).all()){
   const args=Object.values(row);
   inserts.push(db.prepare('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')').bind(...args));
  }
 }
 await db.batch(inserts);
 await db.batch(schema.filter(x=>x.type!=='table').map(x=>db.prepare(x.sql)));
 const stored=async()=>db.prepare(`SELECT (SELECT count(*) FROM world63_pop_activity_tick_v1) ticks,
  (SELECT count(*) FROM society_receipts) receipts,(SELECT count(*) FROM society_pop_members) members,
  (SELECT count(*) FROM society_entities) entities,(SELECT version FROM society_world) version`).first();
 const before=await stored();
 const reader=await f.open();
 const rows=[];
 for(let start=0;start<reader.partitions;start++){
  const part=await reader.readCommitted(env,{...frame,start},token);
  assert.ok(part.ok,part.code);rows.push(part);
 }
 const total=reader.combineOwned(rows,token);
 assert.equal(total.activity.activePeople,1022);
 const geo=reader.combineByOrigin(rows,token);
 assert.equal(geo.byCity[0].activity.activePeople,1022);
 assert.equal(geo.byDistrict[0].allRegistered,null);
 assert.equal(total.activity.personMs,7358400000);
 assert.equal(total.verifiedHouseholds,1);
 assert.equal(total.registered.vehicles,null);
 assert.deepEqual(await stored(),before);
 await db.prepare('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)').bind(
  frame.activity.activityApprovalId,'fixture-revoked',Date.now()).run();
 assert.equal((await reader.readCommitted(env,{...frame,start:0},token)).code,'unverified-activity');
});

if(process.env.FAMILY_NATIONAL_SCAN==='1')test('national 600k original windows → all origin districts and cities, no synthetic titles',async t=>{
 const f=await fixture(t,0,true),reader=await f.open();
 const before=f.changes(),rows=[];
 for(let start=0;start<reader.partitions;start++){
  const r=await reader.readOwned(f.env,{start,worldVersion,worldMs},token);
  assert.ok(r.ok,r.code+' at '+start);
  rows.push(r);
 }
 const result=reader.combineByOrigin(rows.reverse(),token);
 assert.ok(result.ok,result.code);
 const {byDistrict,byCity,summary}=result;
 assert.equal(summary.count,1322);
 assert.equal(summary.selectedPeople,600000);
 assert.equal(summary.verifiedHouseholds,0);
 assert.equal(summary.modelOnlyPeople,600000);
 assert.equal(summary.allRegistered,null);
 assert.equal(summary.allVisible,null);
 assert.equal(byCity.length,63);
 assert.equal(byDistrict.length,296);
 for(const list of [byCity,byDistrict]){
  assert.equal(list.reduce((n,r)=>n+r.selectedPeople,0),600000);
  assert.ok(list.every(r=>r.selectedPeople>0&&!r.completeFleet&&r.registered.vehicles===null));
 }
 assert.equal(f.changes(),before);
 assert.equal(reader.combineByOrigin(rows.slice(1),token).code,'incomplete-job');
 t.diagnostic(JSON.stringify({partitions:rows.length,cities:byCity.length,districts:byDistrict.length,people:summary.selectedPeople,registered:summary.allRegistered}));
});

if(process.env.FAMILY_MOBILITY_INTEGRATION==='1'&&process.env.CITY_NATIONAL==='1')
test('original approved cross-window household passes through the same authority and projection adapter without an account or title',async t=>{
 const {openNationalFamilyObservation,familyObservationAuthority}=await import('./world63-family-mobility-observe.mjs');
 const {familyRightsSchema}=await import('./world63-family-mobility-rights.mjs');
 const {default:projectionProof}=await import('./world63-c38-income-projection-proof.json',{with:{type:'json'}});
 const {scope,c38,env,sqlite,changes,addFamily}=await fixture(t);
 await addFamily('cross',[511,512]);
 for(const sql of familyRightsSchema)sqlite.exec(sql);
 let hits=0;
 const readServices=q=>{
  hits++;
  assert.equal(q.members.length,2);
  return {...q,sourceRef:'coverage-owner',verified:true,completeLicences:true,completeParking:true,
   city:0,model:1,area:'urban',transit:1,initial:{sourceRef:'score-map',score:17,scoreIncome:new Map([[17,1200]])}};
 };
 const before=changes();
 const service=await openNationalFamilyObservation(env,{...p,worldVersion,worldMs},{projectionProof,readServices},familyObservationAuthority);
 assert.ok(service);
 const reader=await service.openCoverage({scope,c38});
 assert.ok(reader);
 const read=start=>reader.readOwned(env,{start,worldVersion,worldMs},token);
 const result=reader.combineByOrigin([await read(1),await read(0)],token);
 assert.ok(result.ok,result.code);
 const {summary}=result;
 assert.equal(summary.verifiedHouseholds,1);
 assert.equal(summary.verifiedMembers,2);
 assert.equal(summary.demand.zero,1);assert.equal(summary.registered.vehicles,null);
 assert.equal(summary.visible.vehicles,null);assert.equal(hits,1);
 assert.equal(changes(),before);
});
