import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {createCurrentEconomicMobilityReader} from './current-plan.mjs';
import {currentMobilityReadAuthority as A,currentInitializedCoverageSQL,readCurrentInitializedCoverage} from './current-coverage.mjs';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
const projectionBytes=gunzipSync(Buffer.from(readFileSync(new URL('../world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8'),'base64'));
const proof=JSON.parse(readFileSync(new URL('../world63-c38-income-projection-proof.json',import.meta.url),'utf8'));
const head=Object.freeze({ok:true,source:'formal-committed-processed-clock-v1',epochId:'national-initial-world.formal.v2',
 epochAt:1000000,worldVersion:5,processedWorldMs:1000001,clockRevision:1,authoritativeWorldMs:1000001,paused:false,
 lagMs:0,readyForActualActivities:true,maxActualEventWorldMs:1000001,writes:0,clockWrites:0,authorizesPay:false});
const district=populationIndexInfo().districts[0].district;
const row={district,epochId:head.epochId,epochAt:head.epochAt,worldVersion:head.worldVersion,
 processedWorldMs:head.processedWorldMs,partitions:1,selected:512,initialized:511,adults:433,reserved:1};
const mockDb=rows=>({prepare(sql){assert.equal(sql,currentInitializedCoverageSQL);return {bind(...a){
 assert.deepEqual(a,[head.epochId,head.epochAt,head.worldVersion,head.processedWorldMs]);
 return {async all(){return {success:true,results:rows}}};}}}});
let r;
test('original immutable C38 source: immediate one-ms current-period opening; no 30-day wait',async()=>{
 const reader=await createCurrentEconomicMobilityReader({projectionBytes,proof,db:mockDb([row]),readHead:async()=>head},A);
 r=await reader.read();
 assert.equal(r.ok,true);assert.equal(r.clock.elapsedMs,1);
 assert.equal(r.clock.currentPlanStartWorldMs,head.processedWorldMs);
 assert.equal(r.clock.currentPlanEndWorldMs,head.processedWorldMs+14400000);
 assert.equal(r.national.people,25000000);assert.equal(r.national.households,13227834);
 assert.equal(r.districts.length,296);assert.equal(r.cohort.counts.selected,512);
 assert.equal(r.cohort.status,'incomplete-or-revoked-table-records');
 assert.equal(r.cohort.cohortHouseholds,null);assert.equal(r.actual.vehicleOwnership,null);
 assert.equal(r.actual.wages,null);assert.equal(r.actual.authorizesMovement,false);
 assert.equal(r.writes,0);assert.equal(r.historyReplay,false);
 const second=await reader.read();r.districts[0].privateCarDemandModel.zero=-1;assert.ok(second.districts[0].privateCarDemandModel.zero>=0);
 console.log('verified static scenario totals:',JSON.stringify(second.national));
});
test('tampered data, wrong authority, invalid proof refuse reader creation',async()=>{
 const tampered=Buffer.from(projectionBytes);tampered[100]^=1;
 const args={projectionBytes,proof,db:mockDb([]),readHead:async()=>head};
 await assert.rejects(createCurrentEconomicMobilityReader({...args,projectionBytes:tampered},A),/model-source-hash/);
 await assert.rejects(createCurrentEconomicMobilityReader(args,Symbol()),/trusted-model-source-required/);
 await assert.rejects(createCurrentEconomicMobilityReader({...args,proof:{...proof,sourceScan:{rawSha:'wrong'}}},A),/proof-source-mismatch/);
 const forged=structuredClone(proof);forged.validation.urban.groups[0].meanHousehold+=1;
 await assert.rejects(createCurrentEconomicMobilityReader({...args,proof:forged},A),/proof-source-mismatch/);
});
const make=async(db,readHead=async()=>head)=>createCurrentEconomicMobilityReader({projectionBytes,proof,db,readHead},A);
test('stale or changed head fails, missing coverage stays unknown; duplicate fails',async()=>{
 let i=0;const stale=await make(mockDb([row]),async()=>++i===1?head:{...head,clockRevision:2});
 assert.equal((await stale.read()).ok,false);
 assert.equal((await (await make(mockDb([{...row,worldVersion:4}]))).read()).ok,false);
 assert.equal((await (await make(mockDb([row,row]))).read()).ok,false);
 const absent=await (await make(mockDb([]))).read();
 assert.equal(absent.ok,true);assert.equal(absent.cohort.counts,null);
 assert.equal(absent.districts[0].matchedInitialization,null);
});
test('paused/lagging current planning is allowed but not actual movement or pay', async()=>{
 const h={...head,paused:true,authoritativeWorldMs:2000001,lagMs:1000000,readyForActualActivities:false};
 const result=await(await make(mockDb([row]),async()=>h)).read();
 assert.equal(result.ok,true);assert.equal(result.clock.actualActivitiesReady,false);
 assert.equal(result.actual.authorizesPay,false);assert.equal(result.actual.authorizesMovement,false);
 assert.equal(result.actual.trips,null);assert.equal(result.clock.actualEventThroughWorldMs,head.processedWorldMs);
});
// Native SQLite integration: actual original joins with synthetic records. No
// production values, writes confined to in-memory fixture only.
function fixture(){
 const db=new DatabaseSync(':memory:');
 const tables={
  world63_pop_initial_simulation_partition_v1:{receipt_id:'receipt',initialization_approval_id:'init',initialization_approval_hash:'ih',policy_id:'policy',initialized_count:511,adult_count:433,reserved_count:1,initialization_world_version:3,initialization_world_ms:head.epochAt},
  world63_pop_initial_simulation_approval_v1:{receipt_id:'receipt',initialization_approval_id:'init',approval_hash:'ih',policy_id:'policy',selected_count:512,target_kind:'explicit-approved-national-range'},
  world63_pop_simulation_admission_v1:{receipt_id:'receipt',approval_id:'ad',approval_hash:'ah'},
  world63_pop_compact_identity_review_v1:{receipt_id:'receipt',origin_district:district,campaign_id:'campaign',campaign_hash:'ch',base_range_plan_hash:'plan',manifest_id:'manifest',allocation_hash:'allocation',source_identity_root:'source',append_tranche_id:'tranche',epoch_id:head.epochId,epoch_at:head.epochAt,first_ordinal:1,last_ordinal:512},
  world63_pop_simulation_admission_approval_v1:{approval_id:'ad',approval_hash:'ah',origin_district:district,campaign_id:'campaign',campaign_hash:'ch'},
  society_receipts:{actor:'',command:'initial-national-world',delta:0,request_id:head.epochId,version:2,world_ms:head.epochAt},
  society_world:{singleton:1,version:head.worldVersion,body:JSON.stringify({format:2,now:head.processedWorldMs})},
  society_pop_generated_policy:{epoch_id:head.epochId,epoch_at:head.epochAt,plan_hash:'plan',world_version:2,generated_count:600000,linked_old_count:0},
  world63_c38_allocation_manifest:{manifest_id:'manifest',epoch_id:head.epochId,epoch_at:head.epochAt,range_plan_hash:'plan',allocation_hash:'allocation',manifest_json:'{"sourceIdentityRoot":"source"}',district_ranges_hash:'ranges'},
  society_pop_append_tranche_scope:{tranche_id:'tranche',epoch_id:head.epochId,epoch_at:head.epochAt,c38_manifest_id:'manifest',old_range_plan_hash:'plan',old_range_hash:'ranges',old_allocation_hash:'allocation',scope_kind:'all-complement',selected_count:24400000,total_admitted:25000000},
  society_pop_append_tranche_activations:{tranche_id:'tranche',epoch_id:head.epochId,epoch_at:head.epochAt,approval_id:'activation',world_version:3},
  society_pop_append_tranche_approvals:{approval_id:'activation',tranche_id:'tranche',expected_world_version:3},
  society_pop_append_tranche_shards:{tranche_id:'tranche',origin_district:district,ordinal_first:1,ordinal_last:512},
 };
 for(const [table,values] of Object.entries(tables)){
  db.exec('CREATE TABLE '+table+'('+Object.keys(values).join(',')+')');
  db.prepare('INSERT INTO '+table+' VALUES('+Object.keys(values).map(()=>'?').join(',')+')').run(...Object.values(values));
 }
 for(const [table,columns] of Object.entries({
  world63_pop_initial_simulation_revocation_v1:'initialization_approval_id',world63_pop_compact_review_revocation_v1:'campaign_id',
  world63_pop_simulation_admission_revocation_v1:'approval_id',world63_c38_allocation_revocations:'manifest_id',
  society_pop_append_tranche_revocations:'approval_id,tranche_id'})){
  db.exec('CREATE TABLE '+table+'('+columns+')');
 }
 const adapter={prepare(sql){const statement=db.prepare(sql);return {bind(...args){return {async all(){return {success:true,results:statement.all(...args)}}}}}}};
 return {db,adapter};
}
test('native SQL joins, head pin and all five revocations',async()=>{
 const {db,adapter}=fixture();
 const actual=await readCurrentInitializedCoverage(adapter,head,A);
 assert.deepEqual({...actual[0]},row);
 assert.deepEqual(await readCurrentInitializedCoverage(adapter,{...head,worldVersion:999},A),[]);
 for(const [table,value] of [
  ['world63_pop_initial_simulation_revocation_v1','init'],['world63_pop_compact_review_revocation_v1','campaign'],
  ['world63_pop_simulation_admission_revocation_v1','ad'],['world63_c38_allocation_revocations','manifest'],
  ['society_pop_append_tranche_revocations','activation']]){
  const columns=table==='society_pop_append_tranche_revocations'?2:1;
  db.prepare('INSERT INTO '+table+' VALUES('+Array(columns).fill('?').join(',')+')').run(...(columns===2?[value,'tranche']:[value]));
  assert.deepEqual(await readCurrentInitializedCoverage(adapter,head,A),[]);
  db.exec('DELETE FROM '+table);
 }
 db.close();
});
