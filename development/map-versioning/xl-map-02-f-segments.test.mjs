import test from 'node:test';
import assert from 'node:assert/strict';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildStreetSegmentLayouts,renderStreetSegmentSVG} from './xl-map-02-f-segments.mjs';
const p=buildQinglanPlan(),s=buildStreetSegmentLayouts(p);
test('six districts, three source-constrained continuous original-footway layouts each',()=>{
 assert.deepEqual(s.coverage,{districts:6,examinedBlocks:54,selectedSegments:18,candidateLengthM:180});
 for(const row of s.rows){
  assert.equal(new Set(row.selected.map(seg=>seg.blockKey)).size,3);
  for(const seg of row.selected){
   const source=p.rows.find(r=>r.districtId===row.districtId).localNeighborhood.blocks.find(b=>b.geometry.key===seg.blockKey);
   assert.equal(seg.geometryDigest,source.geometryDigest);
   assert.deepEqual(seg.retainedDoorIds,source.geometry.lots.map(q=>q.id));
   assert.equal(seg.candidatePolygon.length,2*(seg.end-seg.start+1));
   assert.equal(seg.sourceFootwayMinM,1.25);assert.equal(seg.reservedVisualStripM,1);
   assert.ok(seg.roadSections.every(r=>r.collisionFreeCenter));assert.equal(seg.geometryChanged,false);
   assert.equal(seg.obstacleAdded,false);assert.equal(seg.waterfrontConstructionEligible,false);
   assert.ok(seg.nearestCatalogueRiver.distanceKm>1);
  }
  assert.equal(row.widening.eligible,false);assert.equal(row.widening.extraAuthorizedLandM2,null);
  assert.equal(row.transportNodeClaim,false);assert.equal(row.heritageClaim,false);
 }
 assert.ok(s.rows[0].selected.every(seg=>seg.existingUses.includes('retail')&&seg.existingUses.includes('residential')));
 assert.equal(s.activationEligible,false);
});
test('standalone eighteen-panel SVG uses original block geometry and exposes strip width',()=>{
 const svg=renderStreetSegmentSVG(s,p);
 assert.equal((svg.match(/data-segment=/g)||[]).length,18);assert.ok(svg.includes('不拓宽'));
 const wrong=structuredClone(s);wrong.rows[0].selected[0].geometryDigest='wrong';
 assert.throws(()=>renderStreetSegmentSVG(wrong,p),/source mismatch/);
});
