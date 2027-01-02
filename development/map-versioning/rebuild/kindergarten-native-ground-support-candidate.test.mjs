import assert from 'node:assert/strict';import test from 'node:test';
import {createOriginalKindergartenReader} from './kindergarten-native-ground-support-candidate.mjs';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {serviceFloor,} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
const mapRoot='./development/map-versioning/rebuild/rail-map',reader=createOriginalKindergartenReader(mapRoot),ctx=openVerifiedSchoolBoundaryContext(mapRoot);
export let verifiedNational;
await test('actual native kindergarten identities nationwide: all original 20, no child admissions or capacity migration',()=>{
 const r=reader.national();verifiedNational=r;assert.equal(r.districts,296);assert.equal(r.originalCodeMatches,20);assert.equal(r.rows.length,20);assert.equal(new Set(r.rows.map(x=>x.sourceId)).size,20);assert.ok(r.rows.every(x=>x.district==='YD-XL-XLC-YX'));
 assert.equal(r.rows.filter(x=>x.originalLevels===3).length,19);assert.equal(r.rows.filter(x=>x.originalLevels===15).length,1);
 assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignChildPlaces,0),720);assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignWorkstations,0),364);assert.equal(r.rows.reduce((n,x)=>n+x.originalLevels,0),72);
 assert.equal(r.rows.reduce((n,x)=>n+x.originalAllRoomRoutesVerified,0),328);
 for(const x of r.rows){const {view,adminDigest}=ctx.districtFor(x.district),lot=view.locate(x.sourceId),spec=lot.spec,old=serviceFloor(spec,1),p=x.proposedGroundPlan;
  assert.equal(x.state,'unplaced-existing-kindergarten-ground-fixture-concept');assert.equal(x.sourceEvidence.adminDigest,adminDigest);
  assert.deepEqual(x.originalFootprint,lot.rect);assert.deepEqual(x.originalDoor,lot.point);assert.deepEqual(x.originalThreshold,lot.threshold);
  assert.deepEqual(x.originalGroundPlan,old);assert.deepEqual(p.rooms,old.rooms);assert.deepEqual(p.walls,old.walls);assert.deepEqual(p.fixtures.slice(0,old.fixtures.length),old.fixtures);
  assert.deepEqual(p.entry,old.entry);assert.deepEqual(p.core,old.core);assert.deepEqual(p.corridor,old.corridor);assert.deepEqual(x.proposedGroundMetrics,measureFloor(spec,p));
  assert.equal(x.proposedGroundMetrics.grossM2,x.originalGroundMetrics.grossM2);assert.equal(x.proposedGroundMetrics.usableM2,x.originalGroundMetrics.usableM2);assert.ok(x.proposedGroundMetrics.walkableM2<x.originalGroundMetrics.walkableM2);
  assert.ok(x.referenceProofs.every(z=>z.originalMeasuredM2>=z.referenceMinimumM2&&z.notLocalLegalStandard===true));
  assert.equal(x.designChildChairEnvelopes,36);assert.equal(x.designCareRestCotEnvelopes,4);assert.equal(x.designChildToiletEnvelopes,2);assert.equal(x.designPrivacyScreenEnvelopes,5);
  assert.equal(x.originalFixtureRoutesPreserved.length,22);assert.equal(x.proposedNewFixtureRoutes.length,42);
  for(const route of x.originalFixtureRoutesPreserved)for(let i=0;i<route.length;i++){const a=route[Math.max(0,i-1)],b=route[i];assert.ok(floorClear(spec,old,a,b)&&floorClear(spec,p,a,b));}
  for(const route of x.proposedNewFixtureRoutes)for(let i=0;i<route.length;i++)assert.ok(floorClear(spec,p,route[Math.max(0,i-1)],route[i]));
  assert.equal(x.originalRoomFunctionChanged,false);assert.equal(x.originalUpperLevelsAndWorkstationsUnchanged,true);assert.equal(x.actualNewChildPlaces,0);assert.equal(x.actualChildAdmissions,null);assert.equal(x.actualChildcareOperatingCapacity,null);assert.equal(x.actualChildUseAuthorization,null);assert.equal(x.actualOutdoorPlayAccess,null);assert.equal(x.actualLandRights,null);assert.equal(x.mayActivate,false);assert.equal(x.formalWriteAuthorized,false);
  assert.equal(x.originalParcelOutdoorReview.originalExistingRearDoor,false);assert.equal(x.originalParcelOutdoorReview.outdoorPlaySurfaceProposed,null);assert.ok(x.originalParcelOutdoorReview.originalExteriorSideWalkGeometryCandidates.every(z=>z.actualChildSafety===null&&z.actualOutdoorAccess===null&&z.notEmergencyExit===true));
 }
});
await test('wrong source identity cannot create an original kindergarten',()=>assert.equal(reader.read('YD-XL-XLC-YX','not-original-kindergarten'),null));
