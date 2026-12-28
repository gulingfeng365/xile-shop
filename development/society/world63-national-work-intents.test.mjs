import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {nationalWorkIntentAuthority as authority,createNationalWorkIntents} from './world63-national-work-intents.mjs';
import {createIsolatedDayFixture,isolatedDayAuthority} from './world63-national-work-intents-isolated.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';

const epochId='national-initial-world.formal.v2',epochAt=1800000000000,worldMs=epochAt+1000;
const scope={epochId,epochAt,worldMs,worldVersion:7,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),
 allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const district=populationIndexInfo().districts.at(-1);
const q={...scope,firstOrdinal:25000000,count:1,originDistrict:district.district,city:district.city,campaignId:'read',partitionId:'last'};

test('baseline without optional PRs: final index cannot create appointments, home, shifts or vacancies',async t=>{
 const raw=new DatabaseSync(':memory:');t.after(()=>raw.close());
 raw.exec(`CREATE TABLE society_world(singleton,version,body);
 CREATE TABLE society_receipts(actor,request_id,command,delta,version,world_ms);
 CREATE TABLE society_pop_members(epoch_id,epoch_at,ordinal,revision,cid,generation,last_world_ms);
 INSERT INTO society_world VALUES(1,7,'{"format":2,"now":${worldMs}}');
 INSERT INTO society_receipts VALUES('','${epochId}','initial-national-world',0,2,${epochAt});
 PRAGMA query_only=ON;`);
 let clock=worldMs;
 const env={XILE_DB:{prepare:s=>({bind:(...args)=>({first:()=>raw.prepare(s).get(...args)})})},
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clock,paused:false,rate:50,revision:2})}};
 const batch={ok:true,contract:'formal-pop-identity-batch-v1',scope,count:1,firstOrdinal:q.firstOrdinal,originDistrict:q.originDistrict,
  batchReceipt:'7'.repeat(64),writes:0,actualEmploymentAdded:0,rows:[{ordinal:q.firstOrdinal,generation:1,materialized:false,admissionSource:'append-only-tranche-v1',
   registeredCid:await generatedFormalCidProposal({...scope,ordinal:q.firstOrdinal}),currentOccupation:null}]};
 const owners={identityReaders:{readIdentityBatch:()=>batch,verifyIdentityBatch:b=>b===batch?{ok:true,batchReceipt:b.batchReceipt}:null}};
 assert.equal(createNationalWorkIntents(env,{},owners),null);
 const reader=createNationalWorkIntents(env,{},owners,authority);
 const r=await reader.readPartition(q);assert.ok(r.ok,r.code);assert.equal(r.writes,0);
 assert.equal(r.unmaterialized,1);assert.deepEqual(r.plans,[]);assert.equal(r.dispatchAllowed,false);
 assert.equal((await reader.readPartition(q)).digest,r.digest);
 assert.equal((await reader.readPartition({...q,count:2})).ok,false);
 assert.equal((await reader.readPartition({...q,partitionId:''})).ok,false);
 clock+=300001;
 assert.equal((await reader.readPartition(q)).code,'clock-unverified');
});

test('isolated scheduler cannot attach an external binding or run without its own authority',async t=>{
 const daily={formalDailyPlanAuthority:Symbol(),scheduleFormalNpcDay:()=>assert.fail('untrusted dispatch')};
 assert.equal(createIsolatedDayFixture(daily),null);
 const fixture=createIsolatedDayFixture(daily,isolatedDayAuthority);
 t.after(fixture.close);
 assert.equal((await fixture.schedule(q,{})).ok,false);
 fixture.env.XILE_DB={};assert.equal((await fixture.schedule(q,{},isolatedDayAuthority)).ok,false);
});
