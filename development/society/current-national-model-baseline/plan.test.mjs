import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildNationalBaseline} from './plan.mjs';
import {canonicalInputs,checkedProjection,readNationalCurrentBaselinePlan,currentHeadSQL,currentPartitionsSQL,activeScopeSQL,ownerManifestSQL} from './owner-read.mjs';
// Only test fixture classification; the canonical index/range source and frozen C38 bytes
// are the checked-in project sources, not a fabricated production receipt.
const bytes=gunzipSync(Buffer.from(readFileSync(new URL('../world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8').replace(/\s+/g,''),'base64'));
const canon=canonicalInputs(),p=await checkedProjection(bytes);
const head={epochId:'national-initial-world.formal.v2',epochAt:100,worldVersion:8,processedWorldMs:500};
const scope={activeTranches:1,complement:24400000,total:25000000};
const source={allocationHash:'a'.repeat(64),rangePlanHash:'b'.repeat(64),districtRangesHash:'c'.repeat(64),sourceRoot:'d'.repeat(64),projectionHash:p.projectionHash};
const partitions=canon.expectedPartitionBounds.map(([district,firstOrdinal,lastOrdinal],i)=>{
 const selected=lastOrdinal-firstOrdinal+1,reserved=i===0?1:0;
 return {district,firstOrdinal,lastOrdinal,selected,reserved,initialized:selected-reserved,adults:0,blocked:i<31?1:0}
});
function fixture(){return {...structuredClone(canon),projectionDistricts:structuredClone(p.projectionDistricts),partitions:structuredClone(partitions),head:{...head},headAfter:{...head},scope:{...scope},source:{...source}}}
test('real #657/#968/C38 static sources: national compact planning, deterministic receipt, no formal effects',async()=>{
 let streamed=0,max=0,previous=0;const start=performance.now();
 const m=await buildNationalBaseline(fixture(),{consumeDistrict:({ranges})=>{max=Math.max(max,ranges.length);for(const [a,b] of ranges){assert.equal(a,previous+1);assert(b-a+1<=512);previous=b;streamed++}}});
 const duration=performance.now()-start;
 assert.equal(previous,25000000);assert.equal(streamed,49291);assert.equal(m.totals.population,25000000);assert.equal(m.totals.modelOnly,24400000);assert.equal(m.totals.initialized,599999);assert.equal(m.totals.reserved,1);assert.equal(m.totals.unresolvedPartitions,31);assert.equal(m.totals.ownerPartitions,1322);assert.equal(m.modelHouseholdCount,13227834);assert.equal(m.activationReady,false);assert.equal(m.formalWrites,0);assert.equal(m.activePersonCount,null);assert.equal(m.employmentCount,null);assert.equal(m.assetCount,null);assert.equal(m.streetVisibleCount,null);assert.equal(m.districts.length,296);assert.equal(m.manifestHash,(await buildNationalBaseline(fixture())).manifestHash);
 console.log(JSON.stringify({isolated:true,compactDescriptors:streamed,largestDistrictDescriptors:max,plannerMs:duration,modelPeople:25000000}));
});
test('head/epoch movement fails, elapsed is not a calendar label',async()=>{
 const f=fixture();f.headAfter.worldVersion++;await assert.rejects(()=>buildNationalBaseline(f),/anchor moved/);const g=fixture();g.head.processedWorldMs=g.headAfter.processedWorldMs=50;await assert.rejects(()=>buildNationalBaseline(g),/committed anchor/);
});
test('model scope and hashes must be exact; projection cannot be inferred from totals',async()=>{
 const f=fixture();f.scope.complement--;await assert.rejects(()=>buildNationalBaseline(f),/all-complement/);
 const g=fixture();g.source.sourceRoot='';await assert.rejects(()=>buildNationalBaseline(g),/pinned source/);
 const h=fixture();h.projectionDistricts[1].people--;await assert.rejects(()=>buildNationalBaseline(h),/projection domain/);
 const z=Uint8Array.from(bytes);z[100]^=1;await assert.rejects(()=>checkedProjection(z),/hash mismatch/);
});
test('partition gap/overlap/shift/count/claim controls rejected',async()=>{
 const f=fixture();f.partitions.pop();await assert.rejects(()=>buildNationalBaseline(f),/exact owner/);
 const g=fixture();g.partitions[1].firstOrdinal--;await assert.rejects(()=>buildNationalBaseline(g),/exact canonical/);
 const h=fixture();h.partitions[0].initialized++;await assert.rejects(()=>buildNationalBaseline(h),/partition controls/);
 const k=fixture();k.partitions[0].blocked='claimed';await assert.rejects(()=>buildNationalBaseline(k),/partition controls/);
 const l=fixture();l.districts[1].ordinalFirst--;await assert.rejects(()=>buildNationalBaseline(l),/canonical district/);
});
function dbFixture({moveClaims=false,moveHead=false}={}){
 const called=[];let reads=0,heads=0;
 const db={prepare(sql){called.push(sql);assert(sql.startsWith('SELECT '));return{bind(...params){return{async all(){
  let rows;
  switch(sql){
   case currentHeadSQL: rows=[{...head,worldVersion:moveHead&&heads++>0?head.worldVersion+1:head.worldVersion}];break;
   case currentPartitionsSQL:
    assert.deepEqual(params,[head.epochId,head.epochAt,head.worldVersion,head.processedWorldMs]);
    rows=structuredClone(partitions);if(moveClaims&&reads++>0)rows[0].blocked=0;break;
   case activeScopeSQL:assert.deepEqual(params,[head.epochId,head.epochAt]);rows=[scope];break;
   case ownerManifestSQL:assert.deepEqual(params,[head.epochId,head.epochAt]);rows=[Object.fromEntries(Object.entries(source).filter(([k])=>k!=='projectionHash'))];break;
   default:throw Error('unexpected read');
  }
  return {success:true,results:rows};
 }}}}}};
 return {db,called}
}
test('adapter reads static exact source, only SELECT, rejects changes in claim even without world change',async()=>{
 const x=dbFixture();const out=await readNationalCurrentBaselinePlan(x.db,bytes);assert.equal(out.totals.population,25000000);assert.equal(out.activationReady,false);assert(x.called.every(s=>s.startsWith('SELECT ')));
 await assert.rejects(()=>readNationalCurrentBaselinePlan(dbFixture({moveClaims:true}).db,bytes),/snapshot moved/);
 await assert.rejects(()=>readNationalCurrentBaselinePlan(dbFixture({moveHead:true}).db,bytes),/anchor moved/);
});
