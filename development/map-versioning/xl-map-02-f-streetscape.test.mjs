import test from 'node:test';
import assert from 'node:assert/strict';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildStreetscapeCandidate,validateStreetscapeCandidate} from './xl-map-02-f-streetscape.mjs';
const plan=buildQinglanPlan(),candidate=buildStreetscapeCandidate(plan);
test('54 exact blocks: sections, conservative paint, conditional points and no geometry writes',()=>{
 assert.deepEqual(candidate.coverage,{districts:6,blocks:54,sampledSections:324,pavingPatches:679,conditionalTreePoints:65});
 for(const r of candidate.rows){
  const source=plan.rows.find(q=>q.districtId===r.districtId);
  assert.equal(r.blocks.length,9);
  assert.ok(r.blocks.some(b=>b.paintPatches.length));
  assert.ok(r.blocks.some(b=>b.treeProposals.length));
  for(const b of r.blocks){
   const witness=source.localNeighborhood.blocks.find(q=>q.geometry.key===b.blockKey);
   assert.equal(b.geometryDigest,witness.geometryDigest);
   assert.deepEqual(b.retainedDoorIds,witness.geometry.lots.map(q=>q.id));
   assert.equal(b.sections.length,6);
   assert.ok(b.paintPatches.every(p=>p.paintAreaM2===1&&p.sourceFootwayWidthM>=.666&&p.physicalOccupancyChanged===false));
   assert.ok(b.treeProposals.every(p=>p.status==='conditional-review-point-not-planted'&&p.needs.includes('rights')));
   assert.ok(b.existingTreeLocations.every(p=>p.retain===true));
   assert.equal(b.geometryChanged,false);assert.equal(b.setbacks.expansionEligible,false);
  }
 }
 assert.equal(candidate.activationEligible,false);
});
test('candidate replay detects forged painted bounds and changed source',()=>{
 assert.ok(validateStreetscapeCandidate(candidate,plan));
 const forged=structuredClone(candidate);forged.rows[0].blocks.find(b=>b.paintPatches.length).paintPatches[0].localBounds[0]++;
 assert.equal(validateStreetscapeCandidate(forged,plan),false);
 const bad=structuredClone(plan);bad.rows[0].localNeighborhood.blocks[0].geometry.x++;
 assert.throws(()=>buildStreetscapeCandidate(bad),/geometry mismatch/);
});
test('B absence stays unknown; a supplied conflicting segment blocks planting review',async()=>{
 const {reviewTreePointsAgainstB}=await import('./xl-map-02-f-streetscape.mjs');
 const r=reviewTreePointsAgainstB(candidate,null);
 assert.equal(r.coverage.treeReviewUnknown,65);assert.equal(r.coverage.treeReviewKnownLocalClear,0);
 const row=r.rows.find(q=>q.blocks.some(b=>b.treeProposals.length)),block=row.blocks.find(b=>b.treeProposals.length);
 const point=block.treeProposals[0].localPoint.map((x,i)=>x+block.sourceOrigin[i]);
 const evidence={rows:[{districtId:row.districtId,blocks:[{blockKey:block.blockKey,geometryDigest:block.geometryDigest,
  doors:[{id:'synthetic-denial-fixture',status:'local-road-edge',origin:point,evidence:{path:[[point[0]+48,point[1]]]}}]}]}]};
 const blocked=reviewTreePointsAgainstB(candidate,evidence);
 assert.ok(blocked.coverage.treeReviewHeld>0);assert.equal(blocked.activationEligible,false);
 assert.equal(blocked.rows.find(q=>q.districtId===row.districtId).blocks.find(b=>b.blockKey===block.blockKey).treeProposals[0].formalPlantingEligible,false);
});
