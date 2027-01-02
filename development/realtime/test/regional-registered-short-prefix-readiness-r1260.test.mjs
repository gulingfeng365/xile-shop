import{test}from'node:test';import assert from'node:assert/strict';
import{categories,nativeManifest,originalRegisteredMotionPhase,attachOriginalRegisteredMotionPhase,originalRegionalPhasePair,originalShortRegionRect,originalRegionalCells,regionalMetadataFence,createRegisteredPrefixRegionReadiness,createOriginalRegisteredRequestPhaseCapture}from'../src/regional-registered-short-prefix-readiness-r1260.mjs';
const clock={protocol:'world63-dual-phase-v1',paused:false,rate:50,worldMs:20000,motionMs:200,revision:4};
test('only same genuine original server motion phase; no client durations or backfill',()=>{
const m={key:'original',seen:1000,pose:{x:1,y:2,angle:0}};
const a=originalRegisteredMotionPhase(m,1000,clock);assert.deepEqual(a,{v:1,seen:1000,worldMs:20000,motionMs:200,clockRevision:4,rate:50});
assert.equal(originalRegisteredMotionPhase(m,999,clock),null);assert.equal(originalRegisteredMotionPhase(m,1000,{...clock,paused:true}),null);
const capture=createOriginalRegisteredRequestPhaseCapture(),db={},token=capture.capture(db,'original',1000,clock);assert.equal(capture.take(db,'original',{...token}),null);assert.deepEqual(capture.take(db,'original',token),a);assert.equal(capture.take(db,'original',token),null);const wrong=capture.capture(db,'original',1000,clock);assert.equal(capture.take({},'original',wrong),null);assert.equal(capture.take(db,'original',wrong),null);
const attached=attachOriginalRegisteredMotionPhase(m,1000,clock);assert.equal(m.anchorPhase,undefined);assert.deepEqual(attached.anchorPhase,a);
const b=originalRegisteredMotionPhase({...m,seen:1500},1500,{...clock,worldMs:20500,motionMs:700});
assert.deepEqual(originalRegionalPhasePair(a,b,1500),{fromRealMs:1000,throughRealMs:1500,fromMotionMs:200,motionMs:700,clockRevision:4});
assert.equal(originalRegionalPhasePair(a,b,1499),null);assert.equal(originalRegionalPhasePair(a,{...b,clockRevision:5},1500),null);assert.equal(originalRegionalPhasePair(a,{...b,rate:1.5},1500),null);
assert.equal(originalRegionalPhasePair(a,{...b,seen:3001},3001),null);assert.equal(originalRegionalPhasePair(a,{...b,motionMs:2500},1500),null);assert.equal(originalRegionalPhasePair(null,b,1500),null);
});
test('entire real observed polyline hull and exact native cell bounds; no truncation',()=>{
const p=(x,y)=>({x,y,angle:0}),a=p(810,550),b=p(860,550),c=p(860,575);
const rect=originalShortRegionRect([{seq:1,from:a,to:b},{seq:2,from:b,to:c}],[10,10]);
assert.deepEqual(rect,[793,533,877,592]);
// Pure coordinate contract; no game loaded, no actual map or player record.
const world={at(x,y){const i=Math.floor(x/840),j=y<560?0:1;return {key:100+i+10*j,x:i*840,y:j?560:0,dy:j?160:0,urbanCity:1}}};
const cells=originalRegionalCells(world,rect);assert.equal(cells.city,1);assert.deepEqual(cells.cells.map(c=>c.cellKey),['100','101','110','111']);
assert.deepEqual(cells.cells[0].bounds,[0,0,840,560]);assert.equal(originalRegionalCells({at:(x,y)=>({...world.at(x,y),urbanCity:x<840?1:2})},rect),null);
assert.equal(originalRegionalCells({at:()=>null},rect),null);
assert.equal(originalShortRegionRect([{seq:1,from:p(0,0),to:p(800,0)}],[10,10]),null);
assert.equal(originalShortRegionRect([{seq:1,from:a,to:b},{seq:2,from:c,to:a}],[10,10]),null);
});
test('exact future frame/source predicate only, no movement or missing-source clearance',async()=>{
const scope={epochId:'original',epochAt:1,worldVersion:2,worldMs:3,city:1,topologyHash:nativeManifest,clockRevision:4};
const refs=[['100',1,'a'.repeat(64)]],marks=categories.map(c=>['100',c,'owner',1,'receipt','b'.repeat(64),0,0,840,720,1,2,1,2]);
const fence=regionalMetadataFence(scope,refs,marks);assert.equal(fence.committable,false);assert.equal(fence.bind.length,23);
assert.match(fence.sql,/world63_region_frame_head_v1/);assert.match(fence.sql,/world63_region_source_watermark_v1/);assert.match(fence.sql,/world63_region_lease_cell_v1/);assert.match(fence.sql,/w\.source_digest=json_extract/);
assert.equal(regionalMetadataFence(scope,refs,marks.slice(1)),null);
assert.equal(regionalMetadataFence(scope,refs,[marks[0],...marks.slice(0,5)]),null);
assert.equal(regionalMetadataFence({...scope,topologyHash:'f'.repeat(64)},refs,marks),null);
const gate=createRegisteredPrefixRegionReadiness();const missing=await gate.read({},'original',{});assert.equal(missing.code,'original-private-owners-missing');assert.equal(missing.committable,false);assert.equal(missing.dynamicCoverageVerified,false);assert.equal(gate.takePrivateMetadata(missing),null);
});
