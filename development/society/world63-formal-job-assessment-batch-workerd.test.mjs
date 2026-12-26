import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';
import {evaluateFormalJobAssessmentBatch,formalJobAssessmentAuthority as A,storeFormalAssessmentBatch,formalJobAssessmentCheckpointAuthority as C} from './world63-formal-job-assessment-batch.mjs';
const scope={epochId:'fixture-epoch',epochAt:1800000000000,worldVersion:44,worldMs:1800000010000,manifestId:'fixture-real-native-source',sourceIdentityRoot:'fixture-root',allocationHash:'fixture-map',baseRangePlanHash:'fixture-ranges',appendTrancheId:'fixture-append'};
const scopeKeys=Object.keys(scope),snapshot=q=>Object.fromEntries(scopeKeys.map(k=>[k,q[k]]));
test('actual native Workerd D1 qualification/clipped capacity and monotonic partition checkpoint throughput (synthetic source)',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated assessment fixture')}}",d1Databases:{DB:'formal-assessment-candidate'}});t.after(()=>mf.dispose());
 const d=await mf.getD1Database('DB'),run=(s,...a)=>d.prepare(s).bind(...a).run(),get=(s,...a)=>d.prepare(s).bind(...a).first();
 const schema=readFileSync(new URL('./world63-formal-job-assessment-batch-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),marks=[...schema.matchAll(/^CREATE (?:TABLE|TRIGGER) /gm)].map(m=>m.index);for(let i=0;i<marks.length;i++)await run(schema.slice(marks[i],marks[i+1]??schema.length).trim());
 await run('CREATE TABLE fixture_people(ordinal INTEGER PRIMARY KEY,kind INTEGER NOT NULL)');
 const total=65536,span=2048,batch=512,partitions=32;
 await run('WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<?) INSERT INTO fixture_people SELECT x,x%4 FROM n',total);
 let assessed=0,eligible=0,batches=0,start=performance.now();
 for(let shard=0;shard<partitions;shard++){
  const first=shard*span+1,last=first+span-1,base={...scope,campaignId:'workerd-fixture',partitionId:'shard-'+shard,originDistrict:'district-fixture-'+shard,city:shard%63,firstOrdinal:first,count:batch};
  await run('INSERT INTO formal_assessment_partition VALUES(?,?,?,?,?,?,?,?,?,?,?)',base.campaignId,base.partitionId,base.originDistrict,base.city,JSON.stringify(scope),first,last,first,0,scope.worldVersion,scope.worldMs);
  for(let ordinal=first;ordinal<=last;ordinal+=batch){
   const q={...base,firstOrdinal:ordinal},actual={...scope,worldVersion:scope.worldVersion+Math.floor((ordinal-first)/batch),worldMs:scope.worldMs+Math.floor((ordinal-first)/batch)};
   const readers={
    readIdentityBatch:async q=>{const r=(await d.prepare('SELECT ordinal,kind FROM fixture_people WHERE ordinal BETWEEN ? AND ? ORDER BY ordinal').bind(q.firstOrdinal,q.firstOrdinal+q.count-1).all()).results;return {ok:true,contract:'formal-pop-identity-batch-v1',scope:actual,originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,sourceReceipt:'fixture-native-batch-'+q.firstOrdinal,rows:r.map(x=>({ordinal:x.ordinal,registeredCid:'fixture-cid-'+x.ordinal,generation:1,admissionSource:'append-only-tranche-v1',materialized:x.kind===0,lifeState:x.kind===0?'active':'unknown',adultQualification:{adult:x.kind!==1,source:'verified-c38-current-birth',worldMs:actual.worldMs},currentOccupation:null,currentQualification:null}))}},
    verifyIdentityBatch:async (v,q)=>v.sourceReceipt==='fixture-native-batch-'+q.firstOrdinal?{ok:true,batchReceipt:v.sourceReceipt}:null,
    // Confirmed empty role snapshot: physical capacity is not a vacancy.
    readVerifiedOffers:async q=>({ok:true,contract:'verified-formal-role-offers-v1',scope:snapshot(q),originDistrict:q.originDistrict,city:q.city,snapshotReceipt:'fixture-zero-vacancies',offers:[]}),
    verifyOfferSnapshot:async v=>v.snapshotReceipt==='fixture-zero-vacancies'
   };
   const r=await evaluateFormalJobAssessmentBatch(q,readers,A);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.scope.worldVersion,actual.worldVersion);assert.equal((await storeFormalAssessmentBatch(d,r,C)).ok,true);assessed+=r.count;eligible+=r.counts['eligible-to-apply'];batches++
  }
 }
 const ms=performance.now()-start;assert.equal(assessed,total);assert.equal(eligible,0);assert.equal((await get('SELECT sum(processed) n FROM formal_assessment_partition')).n,total);assert.equal((await get('SELECT count(*) n FROM formal_assessment_batch')).n,batches);t.diagnostic(JSON.stringify({actualWorkerdD1FixtureRows:total,ms,rowsPerSecond:total/(ms/1000),projectedPerHour:total/(ms/3600000),batches,partitions,actualVerifiedVacancies:0,actualEligibleToApply:0,officialRemoteThroughput:null,actualEmploymentAdded:0,productionWrites:0}))
});
