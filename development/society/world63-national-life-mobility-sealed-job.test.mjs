import test from 'node:test';
import assert from 'node:assert/strict';
import {createMobilitySealedJobDriver,mobilityJobId,mobilitySealedJobAuthority as auth} from './world63-national-life-mobility-sealed-job.mjs';
import {createNationalMobilityMaterializer,mobilityCacheAuthority} from './world63-national-life-mobility-cache.mjs';
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',sourceSeal='8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4',
 reportHash='7dab0384e6ae7940e564c8f70a3998db34ed48714d3e85b7d649d4436be0d1b2';
const scope={epochId:'national-initial-world.formal.v2',epochAt:1802479753842,root,sourceDay:1,sourceSeal,reportHash};
const job={kind:'national-life-mobility-sealed-job-v1',...scope,phase:'district',district:0};
test('exact bounded job identity and stale seal cannot schedule another source',()=>{
 assert.ok(mobilityJobId(job));assert.equal(mobilityJobId({...job}),mobilityJobId(job));assert.notEqual(mobilityJobId({...job,district:1}),mobilityJobId(job));
 assert.equal(mobilityJobId({...job,district:296}),null);assert.equal(mobilityJobId({...job,phase:'rangeExtract',range:1}),null);
 assert.ok(mobilityJobId({...job,phase:'rangeExtract',range:8}));assert.equal(mobilityJobId({...job,phase:'rangeProject',range:197}),null);
 assert.equal(mobilityJobId({...job,clientUID:'x'}),null);assert.equal(mobilityJobId({...job,phase:'fetch'}),null)
});
test('private driver exact approved source only; absent original source cannot touch cache or write',async()=>{
 let archiveReads=0,cacheReads=0,cacheWrites=0;
 const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 const options={enabled:true,root,epochId:scope.epochId,epochAt:scope.epochAt,approvedSeal:sourceSeal,approvedReportHash:reportHash,approvedDay:1,
  readScope:async()=>({ok:true,source:'formal-committed-processed-clock-v1',root,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:6569,processedWorldMs:1804993124059,readyForActualActivities:true,paused:false}),
  inputs:{get:async()=>{throw Error('input before original seal unavailable')}},archive:{get:async key=>{assert.match(key,/\/progress$/);archiveReads++;return null}},
  cache:{get:async()=>{cacheReads++;return null},put:async()=>{cacheWrites++;throw Error('unexpected write')}},key};
 const driver=createMobilitySealedJobDriver(options,auth);assert.ok(driver);
 assert.equal((await driver.run(job,Symbol())).code,'disabled');assert.equal((await driver.run({...job,sourceSeal:'f'.repeat(64)},auth)).code,'job-scope');
 assert.equal((await driver.run({...job,sourceDay:2},auth)).code,'job-scope');assert.equal(archiveReads,0);assert.equal(cacheReads,0);assert.equal(cacheWrites,0);
 const v=await driver.run(job,auth);assert.equal(v.code,'object-unavailable');assert.equal(v.formal,false);assert.equal(v.sourceSeal,sourceSeal);assert.equal(archiveReads,1);
 assert.equal(cacheReads,0);assert.equal(cacheWrites,0);
 options.approvedSeal='f'.repeat(64);assert.equal((await driver.run(job,auth)).code,'disabled');assert.equal(archiveReads,1);
 const materializer=await createNationalMobilityMaterializer({...options,expectedSeal:sourceSeal},mobilityCacheAuthority);assert.equal(materializer,null,'partial expected seal cannot select current arbitrary day')
});
