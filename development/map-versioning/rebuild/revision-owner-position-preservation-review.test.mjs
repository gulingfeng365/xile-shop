// Static source test with actual original and candidate public map resources;
// synthetic actor fixture only. No game, private actor data or formal owner authority.
import assert from'node:assert/strict';import{createHash}from'node:crypto';
import{createRevisionCompatibility}from'../../../site/city2d-rebuild-compat.js';
import{openDistrict}from'../../../site/city2d-rebuild-district.js';
import{serviceFloor}from'../../../site/city2d-rebuild-services.js';
import{floorClear,blockClear}from'../../../site/city2d-rebuild-physics.js';
import{reviewRevisionOwnerPositionContinuity}from'./revision-owner-position-preservation-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),id='district-5-0',district='YD-XL-06-D01',fixture='public-source-test-not-real-actor';
export function verifyActualRevisionPositionGuard({candidateInventoryBytes,previousInventoryBytes,originalBytes,currentCandidateBytes,previousCandidateBytes}){
 const inv=JSON.parse(candidateInventoryBytes),prior=JSON.parse(previousInventoryBytes),r=inv.rows.find(x=>x.district===district),pr=prior.rows.find(x=>x.district===district);
 assert.equal(sha(candidateInventoryBytes),'94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4');assert.equal(sha(previousInventoryBytes),'1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6');
 assert.equal(sha(originalBytes),r.originalDigest);assert.equal(sha(currentCandidateBytes),r.unsignedCandidateDigest);assert.equal(sha(previousCandidateBytes),pr.unsignedCandidateDigest);
 const a=openDistrict(JSON.parse(originalBytes)),b=openDistrict(JSON.parse(currentCandidateBytes)),p=openDistrict(JSON.parse(previousCandidateBytes)),lot=a.locate(id),newLot=b.locate(id),previousLot=p.locate(id);assert.deepEqual(lot.point,newLot.point);assert.notDeepEqual(lot.point,previousLot.point);
 const oldPin=inv.parentPin,newPin={...oldPin,revision:'unsigned-public-source-fixture-only',manifestDigest:sha(candidateInventoryBytes)},movedPin={...oldPin,revision:'previous-unsigned-public-source-fixture-only',manifestDigest:sha(previousInventoryBytes)};
 const build=(view,targetPin)=>createRevisionCompatibility({sourcePin:oldPin,pin:targetPin,previousLot:a.locate,locate:view.locate,floorPlan:serviceFloor,authorize:({actorId})=>actorId===fixture,streetClear:(x,y)=>{const q=view.at(x,y);return !!q&&blockClear(q,[x,y])},verifyRecord:(kind,r)=>kind==='actor'&&r.id===fixture});
 const now=build(b,newPin),moved=build(p,movedPin),oldFloor=serviceFloor(lot.spec,1),newFloor=serviceFloor(newLot.spec,1);const rp=oldFloor.rooms.find(r=>r.point[0]!==oldFloor.entry[0]&&floorClear(lot.spec,oldFloor,r.point)&&floorClear(newLot.spec,newFloor,r.point)).point;
 const pose=(xy,more={})=>({version:2,mode:'national-63',scene:'indoor',locationId:id,floor:1,x:xy[0],y:xy[1],streetX:lot.point[0],streetY:lot.point[1],mapRevision:oldPin.revision,mapManifestDigest:oldPin.manifestDigest,...more});
 const make=(r,q)=>r.planMigration({sourceRevision:oldPin.revision,actors:[{id:fixture,pose:q}]});
 const test=(plan,targetPin=newPin)=>reviewRevisionOwnerPositionContinuity({plan,sourcePin:oldPin,targetPin});
 const originalRoom=make(now,pose(rp)),entry=make(now,pose(oldFloor.entry)),priorMoved=make(moved,pose(oldFloor.entry)),auto=make(now,{version:2,mode:'national-63',scene:'auto',x:lot.point[0],y:lot.point[1],mapRevision:oldPin.revision,mapManifestDigest:oldPin.manifestDigest}),extra=make(now,pose(oldFloor.entry,{futureReceipt:'synthetic-not-real'}));
 const sourceRoom=test(originalRoom),sourceEntry=test(entry),movedAnchor=test(priorMoved,movedPin),sourceAuto=test(auto),lostExtra=test(extra);
 assert(originalRoom.ok&&originalRoom.actors[0].reason==='same-floor'&&!sourceRoom.coordinatePreservationObserved&&sourceRoom.counts.coordinatesChanged===1&&sourceRoom.deferCandidateGeometry);
 assert(entry.ok&&sourceEntry.coordinatePreservationObserved&&sourceEntry.coordinateReviewReady&&!sourceEntry.releaseMayProceed);
 assert(priorMoved.ok&&!movedAnchor.coordinatePreservationObserved&&movedAnchor.counts.outerAnchorChanged===1);
 assert(auto.ok&&!sourceAuto.coordinatePreservationObserved&&sourceAuto.counts.sceneChanged===1);
 assert(extra.ok&&!lostExtra.coordinatePreservationObserved&&lostExtra.counts.otherStateChanged===1);
 const missingPin=make(now,pose(oldFloor.entry,{mapManifestDigest:undefined}));assert(missingPin.ok&&test(missingPin).counts.sourceOrTargetRevisionUnverified===1);
 const empty=now.planMigration({sourceRevision:oldPin.revision,actors:[]});assert.equal(test(empty).coordinatePreservationObserved,null);
 const altered=structuredClone(entry);altered.actors[0].id='other-source-fixture';assert.equal(test(altered).reviewShapeVerified,false);
 const duplicated=structuredClone(entry);duplicated.actors.push(duplicated.actors[0]);assert.equal(test(duplicated).reviewShapeVerified,false);
 const badRevision=structuredClone(entry);badRevision.actors[0].pose.mapManifestDigest='0'.repeat(64);assert.equal(test(badRevision).counts.sourceOrTargetRevisionUnverified,1);
 assert.equal(test({ok:false}).reviewShapeVerified,false);
 for(const x of [sourceRoom,sourceEntry,movedAnchor,sourceAuto,lostExtra,test(empty),test(altered),test(duplicated),test(badRevision),test({ok:false})]){assert(x.sourceOnly&&!x.mayActivate&&!x.releaseMayProceed&&!x.mayRejectPositionSave&&!x.mayFreezeMovement&&!x.mayRelocate&&x.keepOriginalSaveRecords);assert(!JSON.stringify(x).includes(fixture));}
 return {scope:'actual-public-source-native-compatibility-synthetic-pose-guard',sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false,publicOriginalBuilding:id,originalSourceSHA:r.originalDigest,restoredUnsignedSourceSHA:r.unsignedCandidateDigest,previousMovedUnsignedSourceSHA:pr.unsignedCandidateDigest,observations:{nativeSameFloorProjectionMovedCoordinate:sourceRoom.counts.coordinatesChanged,exactEntryRetained:sourceEntry.counts.allCoordinateAndStatePreserved,priorMovedAnchorDeferred:movedAnchor.counts.outerAnchorChanged,autoSceneDeferred:sourceAuto.counts.sceneChanged,additionalStateDeferred:lostExtra.counts.otherStateChanged,emptySetNotAProof:true},negativeOrDeferredChecks:10,actualPrivateActorRecordsRead:0,actualOwnerApproval:null,mayRejectPositionSave:false,mayFreezeMovement:false,mayRelocate:false};
}
