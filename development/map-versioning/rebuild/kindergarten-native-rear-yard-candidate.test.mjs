import assert from 'node:assert/strict';import test from 'node:test';
import {reviewOriginalKindergartenRearYards} from './kindergarten-native-rear-yard-candidate.mjs';
import {createOriginalKindergartenReader} from './kindergarten-native-ground-support-candidate.mjs';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {floorClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
const mapRoot='./development/map-versioning/rebuild/rail-map',native=createOriginalKindergartenReader(mapRoot),ctx=openVerifiedSchoolBoundaryContext(mapRoot);
export let verifiedRear;
await test('20 existing original kindergarten parcels have unimplemented rear door/yards only, all original rights remain unchanged',()=>{
 const r=reviewOriginalKindergartenRearYards(mapRoot);verifiedRear=r;assert.equal(r.districtsScanned,296);assert.equal(r.originalKindergartens,20);assert.equal(r.rows.length,20);
 assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignChildPlaces,0),720);assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignWorkstations,0),364);assert.equal(r.rows.reduce((n,x)=>n+x.originalLevels,0),72);
 for(const x of r.rows){const s=native.read(x.district,x.sourceId),{view}=ctx.districtFor(x.district),lot=view.locate(x.sourceId),old=serviceFloor(lot.spec,1),a=x.kindergartenGroundWithProposedRearWallAndOriginalFixtures,b=x.kindergartenGroundWithProposedRearWallAndSupportConcept;
  assert.equal(x.state,'unimplemented-original-parcel-rear-opening-and-enclosure-planar-concept');assert.deepEqual(x.originalFootprint,lot.rect);assert.deepEqual(x.originalParcel,lot.parcel);assert.deepEqual(x.originalStreetDoor,lot.point);assert.deepEqual(x.originalStreetThreshold,lot.threshold);
  assert.deepEqual(a.rooms,old.rooms);assert.deepEqual(a.fixtures,old.fixtures);assert.deepEqual(b.rooms,s.proposedGroundPlan.rooms);assert.deepEqual(b.fixtures,s.proposedGroundPlan.fixtures);assert.deepEqual(a.entry,old.entry);assert.deepEqual(a.core,old.core);assert.deepEqual(b.entry,old.entry);assert.deepEqual(b.core,old.core);
  assert.ok(old.walls.some(w=>JSON.stringify(w)===JSON.stringify(x.originalRearWall)));assert.equal(a.walls.filter(w=>JSON.stringify(w)===JSON.stringify(x.originalRearWall)).length,0);
  assert.ok(Object.values(x.positiveHits).every(n=>n===0));assert.ok(x.proposedClearPlayM2<x.originalYardInsetM2);assert.equal(x.proposedClearPlayM2,x.proposedClearPlayLocal[2]*x.proposedClearPlayLocal[3]/576);
  assert.equal(x.doorProposals.length,2);for(const d of x.doorProposals){assert.equal(d.proposedDoorWidthU,48);assert.equal(d.reverseAllThreeSegmentsAlsoVerified,true);assert.equal(d.originalActualRearWallStillBlocks,true);assert.ok(clip(x.originalRearWall,d.proposedBridge[0],d.proposedBridge[1],8));const route=d.insideOriginalRoomToProposedOpening;assert.ok(floorClear(lot.spec,a,route[0],route[1])&&floorClear(lot.spec,a,route[1],route[0])&&floorClear(lot.spec,b,route[0],route[1])&&floorClear(lot.spec,b,route[1],route[0]));assert.equal(d.actualNewDoorID,null);assert.equal(d.actualChildSafety,null);assert.equal(d.actualNewOutdoorAccess,null);}
  assert.equal(x.actualYardPlacement,null);assert.equal(x.actualNewDoorIDs,null);assert.equal(x.actualFenceIDs,null);assert.equal(x.actualChildSafety,null);assert.equal(x.actualFireEgress,null);assert.equal(x.actualStructuralApproval,null);assert.equal(x.actualLandRights,null);assert.equal(x.actualNewChildPlaces,0);assert.equal(x.actualChildAdmissions,null);assert.equal(x.actualNewOutdoorAccess,null);assert.equal(x.notSafeChildYardOrEmergencyExit,true);assert.equal(x.mayActivate,false);assert.equal(x.formalWriteAuthorized,false);
 }
});
