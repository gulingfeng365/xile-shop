import{test}from'node:test';import assert from'node:assert/strict';
import{originalParkedCellGrid,exactOriginalSignedParkedCell,originalParkedReadUnknowns,originalParkedReviewSQL,createOriginalSignedParkedCellSelector,createOriginalRegisteredParkedSourceReview,parkedWatermarkComparisonFence}from'../src/regional-registered-parked-source-review-r1260.mjs';
test('native full-cell indexed protected query bounds, no arbitrary or clipped rect',()=>{
 const cell={cellKey:'100',bounds:[0,0,840,560],city:1};
 const a=originalParkedCellGrid(cell);assert.equal(a.length,7);assert.deepEqual(a.slice(3),[-1024,1864,-1024,1584]);
 assert.deepEqual(JSON.parse(a[0]),[-4,-3,-2,-1,0,1,2,3,4,5,6,7]);assert.equal(a[1],-4);assert.equal(a[2],6);
 assert.equal(originalParkedCellGrid({...cell,bounds:[0,0,720,560]}),null);
 assert.equal(originalParkedCellGrid({...cell,bounds:[0,0,840,721]}),null);
 // Pure native tile coordinate contract; not a game/map runtime.
 const map={world:{at:()=>({key:100,x:0,y:0,dy:0,urbanCity:1})}};
 assert.equal(exactOriginalSignedParkedCell(map,cell),true);assert.equal(exactOriginalSignedParkedCell(map,{...cell,city:2}),false);
 assert.equal(exactOriginalSignedParkedCell(map,{...cell,cellKey:'101'}),false);
 assert.match(originalParkedReviewSQL.playerAll,/world63_family_vehicle_grid_v1/);assert.match(originalParkedReviewSQL.npcAll,/world63_family_vehicle_npc_grid_v1/);
 assert.match(originalParkedReviewSQL.playerMissing,/world63_family_vehicle_missing_v1/);assert.match(originalParkedReviewSQL.npcInvalid,/world63_family_vehicle_npc_invalid_v1/);
});
test('shadow rows, invalid or missing location never become a fabricated empty source',()=>{
 const scope={epochId:'e',epochAt:1,worldVersion:2,worldMs:3},parts=[[scope],[],[],[{n:0}],[{n:0}],[],[],[],[],[]];
 assert.deepEqual(originalParkedReadUnknowns(parts,scope),[]);
 const x=structuredClone(parts);x[3][0].n=1;assert.ok(originalParkedReadUnknowns(x,scope).includes('original-parked-filtered-title-or-pose'));
 x[5].push({unknown:1});x[7].push({unknown:1});const u=originalParkedReadUnknowns(x,scope);
 assert.ok(u.includes('original-unknown-parking-geometry'));assert.ok(u.includes('original-unlocated-title'));
 x[4][0].n=129;assert.ok(originalParkedReadUnknowns(x,scope).includes('original-parked-window-saturated'));
 x[0]=[];assert.ok(originalParkedReadUnknowns(x,scope).includes('original-processed-world-changed'));
});
test('no original owner proof: no source receipt or clearance',async()=>{
 const sel=createOriginalSignedParkedCellSelector();assert.equal(await sel.select({},'original',{}),null);assert.equal(await sel.read({},'original',{}),null);
 const owner=createOriginalRegisteredParkedSourceReview();const r=await owner.read({},'original',{});
 assert.equal(r.complete,false);assert.equal(r.committable,false);assert.equal(r.writes,0);assert.equal(owner.takePrivateSource(r),null);
});

test('precise original prior watermark comparison only; no receipt or source grant',()=>{
 const scope={epochId:'e',epochAt:1,worldVersion:2,worldMs:3},cell={cellKey:'100',bounds:[0,0,840,560]};
 const absent=parkedWatermarkComparisonFence(scope,cell,null);assert.equal(absent.committable,false);assert.equal(absent.bind.length,10);
 assert.match(absent.sql,/NOT EXISTS\(SELECT 1 FROM world63_region_source_watermark_v1/);
 const prior={epoch_id:'e',epoch_at:1,cell_key:'100',category:'registered-parked',source_owner:'owner',source_revision:1,receipt_id:'r',source_digest:'a'.repeat(64),valid:1,min_x:0,max_x:840,min_y:0,max_y:560,city:1,topology_hash:'b'.repeat(64),world_version:2,world_ms:3,clock_revision:1,from_real_ms:1,through_real_ms:2,from_motion_ms:1,motion_ms:2};
 const f=parkedWatermarkComparisonFence(scope,cell,prior);assert.equal(f.bind.length,28);assert.equal(f.committable,false);
 assert.match(f.sql,/w\.source_digest IS \?/);assert.match(f.sql,/w\.from_motion_ms IS \?/);assert.match(f.sql,/world63_region_lease_cell_v1/);
 assert.equal(parkedWatermarkComparisonFence(scope,cell,{...prior,source_revision:0}),null);
 assert.equal(parkedWatermarkComparisonFence(scope,cell,{...prior,cell_key:'other'}),null);
});
