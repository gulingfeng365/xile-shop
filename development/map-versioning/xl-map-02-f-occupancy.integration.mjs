import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOccupancyReview,renderOccupancyReviewHTML} from './xl-map-02-f-occupancy.mjs';
const a=await import(process.env.XL_MAP_A_MODULE??'./xl-map-02-a-manifest.mjs');
const aBoundary=await import(process.env.XL_MAP_A_BOUNDARY_MODULE??'./xl-map-02-a-boundary.mjs');
const b=await import(process.env.XL_MAP_B_MODULE??'./xl-map-02-b-access.mjs');
const review=buildOccupancyReview({a,aBoundary,b});
test('148 real candidate rectangles all admin contained, exclusion outcomes separate from formal placement',()=>{
 console.log(JSON.stringify(review.coverage));
 assert.deepEqual(review.coverage,{streetSolid:{total:18,adminStrict:18,samplePass:0,rejectOrUnknown:18,formalEligible:0},
  tree:{total:65,adminStrict:65,samplePass:0,rejectOrUnknown:65,formalEligible:0},
  benchAlternative:{total:65,adminStrict:65,samplePass:64,rejectOrUnknown:1,formalEligible:0}});
 for(const r of review.rows){
  assert.equal(r.streetSegments.length,3);
  for(const s of r.streetSegments){
   assert.ok(s.existingVisualProposalRemainsNonPhysical);
   assert.ok(s.hypotheticalSolid.reasons.includes('insufficient-contiguous-footway'));
  }
  for(const q of r.treeSlots){
   assert.ok(q.alternativesMutuallyExclusive);assert.ok(q.candidateTree.reasons.includes('original-tree-placement-guard'));
   assert.ok(!q.formalPlacementEligible);
  }
  for(const s of [...r.streetSegments.map(q=>q.hypotheticalSolid),...r.treeSlots.flatMap(q=>[q.candidateTree,q.candidateBench])]){
   assert.equal(s.administrativeRectangle.strictContainmentVerified,true);
   assert.equal(s.formalPlacementEligible,false);assert.equal(s.fullPlacementVerified,false);
   assert.ok(s.unresolved.includes('utility-survey'));
  }
 }
 assert.equal(review.geometryChanged,false);assert.equal(review.activationEligible,false);
});
test('real review visual table includes all 148 candidate outlines and no placement claim',()=>{
 const html=renderOccupancyReviewHTML(review);
 assert.equal((html.match(/data-occupancy=/g)||[]).length,148);
 assert.equal((html.match(/禁止正式安放/g)||[]).length,148);
 assert.ok(html.includes('连续步行净宽不足'));assert.ok(html.includes('原树位保护规则'));
});
test('mismatched A boundary owner pin stops review before physical conclusions',()=>{
 assert.throws(()=>buildOccupancyReview({a,b,aBoundary:{createCandidateBoundaryLocator:()=>({revision:'other',manifestDigest:'bad'})}}),/boundary pin mismatch/);
});
