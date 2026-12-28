import test from 'node:test';import assert from 'node:assert/strict';
import {blockCoords} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {groupCompactBuildingCandidates} from './xl-map-02-c-candidate-archive.mjs';
import {readExactCandidateRoomPlan} from './xl-map-02-c-candidate-room-journey.mjs';
import {openCandidateFloorFurnitureSession,editCandidateFloorFurnitureSession,readCandidateFloorFurnitureSession} from './xl-map-02-c-candidate-furniture-floor.mjs';
test('same candidate floor independent adjacent unit edit/retry/version/undo with exact old IDs',()=>{
 const id='road-947021813',map=expand(region(simulate(0)),0,()=>{}),c=blockCoords(Math.floor(Number(id.slice(5))/4)),tile=map.at(c.i*width+420,originY(c.j)+220),review=reviewResidentialLot(tile.lots.find(l=>l.plotId===id)),group=groupCompactBuildingCandidates(review,review.floors.map(f=>compareDoubleBankPlacement(map,review,f.floor)).filter(Boolean)),exact=readExactCandidateRoomPlan(map,review,group,2);
 const a=id+'#203',b=id+'#204',pin='candidate-1',session=openCandidateFloorFurnitureSession(group,exact,2,{sourcePinDigest:pin});
 assert.equal(session.revision,0);
 const place=(s,homeId,requestId)=>{for(let y=8;y<116;y+=4)for(let x=8;x<86;x+=4){
  const req={homeId,requestId,expectedRevision:s.revision,operation:'set',relative:[x,y,12,12]},next=editCandidateFloorFurnitureSession(group,exact,s,req);if(next.sessionDigest)return {next,req};
 }throw Error('no compatible furniture placement');};
 const first=place(session,a,'r1'),second=place(first.next,b,'r2');
 assert.equal(second.next.revision,2);assert.equal(editCandidateFloorFurnitureSession(group,exact,second.next,first.req).sessionDigest,second.next.sessionDigest);assert.equal(second.next.units.length,2);
 assert.equal(editCandidateFloorFurnitureSession(group,exact,second.next,second.req).sessionDigest,second.next.sessionDigest);
 assert.equal(editCandidateFloorFurnitureSession(group,exact,second.next,{...second.req,relative:[0,0,12,12]}).reason,'candidate-furniture-request-id-reused');
 assert.equal(editCandidateFloorFurnitureSession(group,exact,second.next,{...first.req,requestId:'stale'}).reason,'candidate-furniture-revision-changed');
 const aRead=readCandidateFloorFurnitureSession(group,exact,second.next,{sourcePinDigest:pin,homeId:a}),bRead=readCandidateFloorFurnitureSession(group,exact,second.next,{sourcePinDigest:pin,homeId:b});
 assert.notEqual(aRead.selected.candidateId,bRead.selected.candidateId);
 assert.equal(readCandidateFloorFurnitureSession(group,exact,second.next,{sourcePinDigest:'new',homeId:a}).status,'blocked');
 let moved=null;
 for(let x=48;x<=72&&!moved;x+=4){const r=editCandidateFloorFurnitureSession(group,exact,second.next,{homeId:b,requestId:'move-b',expectedRevision:2,operation:'set',relative:[x,8,12,12]});if(r.sessionDigest)moved=r;}
 assert.ok(moved);assert.equal(moved.units.find(x=>x.homeId===b).candidateId,bRead.selected.candidateId);
 const undoMove=editCandidateFloorFurnitureSession(group,exact,moved,{homeId:b,requestId:'undo-move',expectedRevision:3,operation:'undo'});
 assert.deepEqual(undoMove.units.find(x=>x.homeId===b).relative,bRead.selected.relative);
 const undo=editCandidateFloorFurnitureSession(group,exact,second.next,{homeId:a,requestId:'undo-a',expectedRevision:2,operation:'undo'});
 assert.equal(undo.units.length,1);assert.equal(undo.units[0].candidateId,bRead.selected.candidateId);
 const after=readCandidateFloorFurnitureSession(group,exact,undo,{sourcePinDigest:pin,homeId:a});
 assert.equal(after.selected.roomWalkDigest,aRead.selected.originalRoomWalkDigest);assert.equal(after.selected.candidateId,null);
 assert.equal(editCandidateFloorFurnitureSession(group,exact,undo,{homeId:id+'#104',requestId:'other-floor',expectedRevision:3,operation:'set',relative:[44,8,12,12]}).status,'blocked');
 console.log({a,aEdit:aRead.selected.relative,b,bEdit:bRead.selected.relative,stableB:bRead.selected.candidateId,revision:undo.revision,formalWrites:0});
});
