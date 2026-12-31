import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {reviewRoadFacingDoors} from './xl-map-02-b-door-review.mjs';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
test('non-writing facade candidate reviews cover every unproved door; unavoidable obstructions remain unverified',t=>{
 const w=createAccessMap(),before=districtAccessInventory(w),reviews=reviewRoadFacingDoors(w);
 const unknown=before.flatMap(row=>row.doors.filter(d=>d.status==='unverified').map(d=>d.id));
 assert.deepEqual(reviews.map(r=>r.id),unknown);
 const dir={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
 let candidates=0;
 for(const r of reviews){
  assert.equal(r.reviewRequired,true);
  const tile=w.at(...r.prior);
  assert.deepEqual(tile.stops[r.id].slice(0,2),r.prior);
  if(!r.candidate){assert.equal(r.status,'unverified');continue}
  candidates++;
  assert.equal(r.status,'candidate-local-road-edge');
  assert.equal(pedestrianRoadPlace(tile,...r.candidate),null);
  assert(Math.hypot(r.prior[0]-r.candidate[0],r.prior[1]-r.candidate[1])<=48);
  const distance=Math.hypot(r.candidate[0]-r.wall[0],r.candidate[1]-r.wall[1]);
  for(let n=9;n<=distance;n++){
   const p=r.wall.map((v,i)=>v+n*dir[r.facing][i]);
   assert.equal(w.at(...p).key,tile.key);
   assert.equal(blocker('street',...p,w,true),undefined);
  }
  assert.equal(r.access.status,'local-road-edge');
 }
 assert(candidates>0&&candidates<reviews.length);
 assert.deepEqual(districtAccessInventory(w),before,'old stop coordinates and access unchanged');
 t.diagnostic(`${candidates}/${reviews.length} candidate-only positions, ${reviews.length-candidates} remain unverified`);
});
