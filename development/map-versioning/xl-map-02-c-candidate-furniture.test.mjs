import test from 'node:test';import assert from 'node:assert/strict';
import {blockCoords} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {groupCompactBuildingCandidates} from './xl-map-02-c-candidate-archive.mjs';
import {readExactCandidateRoomPlan,buildCandidateRoomWalk} from './xl-map-02-c-candidate-room-journey.mjs';
import {planCandidateFurnitureShadow,revertCandidateFurnitureShadow} from './xl-map-02-c-candidate-furniture.mjs';
test('actual source room furniture shadow preserves old door, bed/bath approach and exact source rollback',()=>{
 const id='road-947021813',homeId=id+'#204',map=expand(region(simulate(0)),0,()=>{}),c=blockCoords(Math.floor(Number(id.slice(5))/4)),tile=map.at(c.i*width+420,originY(c.j)+220),review=reviewResidentialLot(tile.lots.find(l=>l.plotId===id)),group=groupCompactBuildingCandidates(review,review.floors.map(f=>compareDoubleBankPlacement(map,review,f.floor)).filter(Boolean)),exact=readExactCandidateRoomPlan(map,review,group,2);
 const original=buildCandidateRoomWalk(group,exact,homeId),opts={sourcePinDigest:'isolated-source-1',expectedFloorDigest:original.candidateFloorDigest,expectedRoomWalkDigest:original.roomWalkDigest};
 const room=exact.plan.parts.find(x=>x.homeId===homeId),r=room.rect,fixture=exact.plan.overlays.find(x=>x.roomIndex===room.index&&x.kind==='bed');
 const prior=JSON.stringify(exact),bad=planCandidateFurnitureShadow(group,exact,homeId,{...opts,placements:[{kind:'candidate-desk',rect:fixture.rect.slice()}]});
 assert.equal(bad.status,'blocked');
 let good=null,blocked=0;
 for(let y=r[1]+8;y+20<=r[1]+r[3]&&!good;y+=4)for(let x=r[0]+8;x+20<=r[0]+r[2]&&!good;x+=4){
  const candidate=planCandidateFurnitureShadow(group,exact,homeId,{...opts,placements:[{kind:'candidate-storage',rect:[x,y,12,12]}]});
  if(candidate.status==='blocked')blocked++;else good=candidate;
 }
 assert.ok(good);assert.equal(good.actualFireEgressVerified,null);assert.equal(good.mayEnter,false);assert.deepEqual(good.originalDoor,original.originalRoomDoor);assert.notEqual(good.roomWalkDigest,original.roomWalkDigest);
 assert.equal(JSON.stringify(exact),prior);
 const revert=revertCandidateFurnitureShadow(group,exact,good,{sourcePinDigest:opts.sourcePinDigest,expectedShadowDigest:good.shadowDigest});
 assert.equal(revert.roomWalkDigest,original.roomWalkDigest);assert.deepEqual(revert.placements,[]);
 assert.equal(revertCandidateFurnitureShadow(group,exact,good,{sourcePinDigest:'stale',expectedShadowDigest:good.shadowDigest}).status,'blocked');
 assert.equal(planCandidateFurnitureShadow(group,exact,homeId,{...opts,expectedFloorDigest:'stale'}).status,'blocked');
 assert.equal(planCandidateFurnitureShadow(group,exact,id+'#203',{...opts,placements:good.placements}).status,'blocked');
 console.log({actualHome:homeId,candidatePlacement:JSON.stringify(good.placements),relative:JSON.stringify([good.placements[0].rect[0]-r[0],good.placements[0].rect[1]-r[1],12,12]),blockedProbes:blocked,actualFireEgress:null,formalWrites:0});
});
