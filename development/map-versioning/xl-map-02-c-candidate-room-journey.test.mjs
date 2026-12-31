import test from 'node:test';
import assert from 'node:assert/strict';
import {blockCoords} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {groupCompactBuildingCandidates} from './xl-map-02-c-candidate-archive.mjs';
import {readExactCandidateRoomPlan,buildCandidateRoomWalk,candidateRoomWalkAt} from './xl-map-02-c-candidate-room-journey.mjs';
test('actual two source floors exact old room, collision-aware bed/sanitary and same door exit',()=>{
 const building='road-947021813',map=expand(region(simulate(0)),0,()=>{}),c=blockCoords(Math.floor(Number(building.slice(5))/4)),tile=map.at(c.i*width+420,originY(c.j)+220);
 const review=reviewResidentialLot(tile.lots.find(l=>l.plotId===building)),group=groupCompactBuildingCandidates(review,review.floors.map(f=>compareDoubleBankPlacement(map,review,f.floor)).filter(Boolean));
 for(const f of group.floors){const exact=readExactCandidateRoomPlan(map,review,group,f.floor);
  for(const old of f.oldKeys){const w=buildCandidateRoomWalk(group,exact,old);assert.equal(w.status,'candidate-room-walk-only',JSON.stringify(w));assert.equal(w.steps.length,5);assert.equal(w.mayEnter,false);
   const done=candidateRoomWalkAt(w,5);assert.deepEqual(done.point,w.originalRoomDoor);assert.equal(done.complete,true);
   assert.equal(candidateRoomWalkAt(w,6).status,'blocked');assert.equal(candidateRoomWalkAt({...w,steps:[]},1).status,'blocked');
   assert.ok(w.steps.every(s=>s.path.slice(1).every((p,i)=>Math.hypot(p[0]-s.path[i][0],p[1]-s.path[i][1])<=4.001)));
  }
  assert.equal(buildCandidateRoomWalk(group,exact,building+'#999').status,'blocked');
 }
});
