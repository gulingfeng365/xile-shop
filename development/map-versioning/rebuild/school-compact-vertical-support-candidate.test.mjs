// Actual signed-source static geometry; no game boot, no data writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createCompactSchoolVerticalSupportReader} from './school-compact-vertical-support-candidate.mjs';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
const mapRoot='./development/map-versioning/rebuild/rail-map';
const reader=createCompactSchoolVerticalSupportReader(mapRoot),context=openVerifiedSchoolBoundaryContext(mapRoot);
const samples=[['YD-BC-01-D01','road-620478024','school'],['YD-BC-01-D01','road-622061008','primary-school'],
 ['YD-BC-01-D01','road-622061104','lower-secondary-school'],['YD-BC-01-D01','road-623060848','upper-secondary-school']];
for(const [district,id,type] of samples)test('actual signed '+type+' support geometry',()=>{
 const d=context.districtFor(district),lot=d.view.locate(id),r=reader.read(district,id),spec=lot.spec;
 assert.equal(r.state,'unplaced-planar-geometry-candidate');assert.equal(r.source.type,type);assert.equal(r.sourceEvidence.adminDigest,d.adminDigest);
 assert.deepEqual(r.originalFootprint,lot.rect);assert.deepEqual(r.originalDoor,lot.point);assert.equal(r.originalLevels,4);assert.equal(r.originalPupilSeats,850);
 assert.equal(r.originalLevelPlans.length,4);for(let i=0;i<4;i++)assert.deepEqual(r.originalLevelPlans[i].plan,serviceFloor(spec,i+1));
 assert.equal(r.proposedAdditionalLevels.length,4);assert.equal(r.designDiningSeats,288);assert.ok(r.designIndoorGymClearM2>=288);
 assert.equal(r.proposedAdditionalLevels.reduce((n,l)=>n+l.plan.fixtures.filter(f=>f.kind==='dining-chair').length,0),288);
 for(let i=0;i<4;i++){const l=r.proposedAdditionalLevels[i];assert.equal(l.proposedLevel,5+i);assert.deepEqual(l.metrics,measureFloor(spec,l.plan));assert.deepEqual(l.plan.fixtures.filter(x=>['stairs','lift'].includes(x.kind)),serviceFloor(spec,4).fixtures.filter(x=>['stairs','lift'].includes(x.kind)));
 assert.equal(l.verifiedPlanarRoutes,l.planarRoutes.length);for(const route of l.planarRoutes)for(let j=0;j<route.length;j++)assert.ok(floorClear(spec,l.plan,route[Math.max(0,j-1)],route[j]));
 assert.ok(l.referenceProofs.every(x=>x.measuredM2>=x.minimumM2));assert.equal(l.mayActivate,false);assert.equal(l.actualNewFloorIDs,null);assert.equal(l.actualNewRoomIDs,null);}
 assert.equal(r.outdoorSpaceStillUnresolved,true);assert.equal(r.actualOutdoorField,null);assert.equal(r.actualOutdoorCourt,null);assert.equal(r.actualVerticalAccess,null);assert.equal(r.actualFireEgress,null);assert.equal(r.actualStructuralLoadCapacity,null);assert.equal(r.actualAdditionalAcademicSeats,0);assert.equal(r.formalWriteAuthorized,false);assert.equal(r.mayActivate,false);
});
test('original high-rise stays unchanged; nonexistent IDs cannot generate candidates',()=>{
 const r=reader.read('YD-CG-01-D01','road-261542876');assert.equal(r.originalLevels,19);assert.equal(r.originalPupilSeats,850);assert.equal(r.proposedAdditionalLevels.length,0);assert.equal(r.state,'existing-high-rise-or-other-level-count-structural-review-required');assert.equal(r.mayActivate,false);
 assert.equal(reader.read('YD-BC-01-D01','not-original-school'),null);assert.throws(()=>reader.read('not-original-district','road-620478024'));});
