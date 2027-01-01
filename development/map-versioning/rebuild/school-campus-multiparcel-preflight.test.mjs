import test from 'node:test';
import assert from 'node:assert/strict';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {loadFixedCampusReservations,reviewSchoolMultiparcel} from './school-campus-multiparcel-preflight.mjs';

const files={schoolFile:process.env.SCHOOL_LAND_V3,institutionFile:process.env.INSTITUTION_LAND_V3,
 jointFile:process.env.JOINT_AREA_V3};
const missing=Object.values(files).some(v=>!v);
const same=(a,b)=>a.every((v,i)=>v===b[i]);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];

// Dedicated exact-artifact static test. Run CITY_NATIONAL=1 with the three
// independently SHA-256 pinned prior source outputs. Missing external proof
// artifacts are explicit, never silently substituted or manufactured.
test('real YD-BC-04-D02 unresolved school four complete connected geometry components, every prior fixed parcel preserved',
 {skip:missing?'requires the three exact SHA-256 prior source output files':false},()=>{
 const fixed=loadFixedCampusReservations(files);
 assert.equal(fixed.reservations.length,2286);
 assert.deepEqual(fixed.counts,{school:1822,institution:464,total:2286,jointOverrides:111,blocked:3392,priority:2720});
 assert.throws(()=>loadFixedCampusReservations({...files,schoolFile:files.jointFile}),/wrong exact prior candidate proof/);
 const r=reviewSchoolMultiparcel({...files,districtIds:['YD-BC-04-D02']});
 assert.equal(r.observed,1);assert.equal(r.complete,1);assert.equal(r.geometryBlocked,0);assert.equal(r.actualPlacedCount,0);
 const row=r.districts[0].rows[0];
 assert.equal(row.sourceId,'xlb-yd-bc-04-town-0005-1');
 assert.equal(row.state,'complete-multiparcel-geometry-and-original-road-corner-candidate');
 assert.equal(row.existingAcademicSeats,850);assert.equal(row.additionalAcademicSeats,0);
 assert.equal(row.originalRoadRoutesVerified,4);
 assert.equal(row.actualLandRights,null);assert.equal(row.actualPlacement,null);assert.equal(row.actualCampusAccess,null);assert.equal(row.mayActivate,false);
 assert.deepEqual(row.components.map(c=>c.kind).sort(),['court','field','gym','wing']);
 const expected={wing:[18120,11536,2,3],gym:[18115,11546,2,3],field:[18115,11543,2,3],court:[18122,11537,2,2]};
 for(const [i,c] of row.components.entries()){
  assert.deepEqual(c.q,expected[c.kind]);
  assert.equal(c.actualParcelTitle,null);assert.equal(c.actualNewDoor,null);
  assert.equal(c.walk.actualNewDoorAccess,null);assert.equal(c.walk.actualPublicRoadConnection,null);
  assert.equal(c.physicalPlan.academicSeatsAdded,0);
  assert.equal(c.proposedNativeLocalLayout.actualNewRoadAuthority,null);
  assert.equal(c.proposedNativeLocalLayout.actualParkingAssignments,null);
  assert.equal(row.componentSearch[c.kind].distinctParcelsProved,8);
  assert.ok(fixed.reservations.every(f=>!overlap(c.q,f.q)));
  assert.ok(row.components.slice(0,i).every(other=>!overlap(c.q,other.q)));
  const w=c.walk;
  assert.ok(same(w.originalForward.points[0],row.unchangedOriginalTeaching.point));
  assert.ok(same(w.originalReverse.points.at(-1),row.unchangedOriginalTeaching.point));
  assert.ok(same(w.originalForward.points.at(-1),w.actualExistingCorner));
  assert.ok(same(w.originalReverse.points[0],w.actualExistingCorner));
  close(routeMetres(w.originalForward.points),w.originalForward.distanceM);
  close(routeMetres(w.originalReverse.points),w.originalReverse.distanceM);
  close(routeMetres(w.proposedSameSideConnector),w.proposedConnectorDistanceM);
  assert.ok(Math.max(w.originalForward.distanceM,w.originalReverse.distanceM)+w.proposedConnectorDistanceM<=row.designWalkLimitM);
  assert.ok(same(w.proposedSameSideConnector.at(-1),c.candidateDoor));
  if(c.kind==='wing'){
   assert.equal(c.physicalPlan.levels.length,2);assert.equal(c.physicalPlan.designDiningSeats,284);
   for(const f of c.physicalPlan.levels)close(measureFloor(c.physicalPlan.spec,f.plan).grossM2,f.metrics.grossM2);
  }else if(c.kind==='gym'){
   assert.equal(c.physicalPlan.designTrainingPlaces,40);
   close(measureFloor(c.physicalPlan.spec,c.physicalPlan.plan).grossM2,c.physicalPlan.metrics.grossM2);
  }else{
   assert.ok(c.physicalPlan.playingSurface.areaM2>0);assert.equal(c.physicalPlan.perimeterWalks.length,4);
   assert.equal(c.physicalPlan.centreMarking.length,2);
  }
 }
});
