import test from 'node:test';
import assert from 'node:assert/strict';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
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
 const expected={wing:[18116,11551,3,2],gym:[18115,11544,2,3],field:[18120,11537,3,2],court:[18115,11547,2,2]};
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
  const paths=[w.originalForward.points,w.originalReverse.points,w.proposedSameSideConnector];
  const hits=(path,rect)=>path.some((p,j)=>j>0&&clip(rect,path[j-1],p,8));
  for(const other of row.components){
   assert.ok(paths.every(path=>other.proposedNativeLocalLayout.parkingGeometry.every(b=>!hits(path,b))));
   assert.ok(other.proposedNativeLocalLayout.roads.every(road=>!hits(w.proposedSameSideConnector,road)));
  }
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

test('real YD-JH-05-D02 multiple retained campuses: all accepted original walks and proposed connectors clear every new parking bay', {skip:missing?'requires three exact proof artifacts':false},()=>{
 const r=reviewSchoolMultiparcel({...files,districtIds:['YD-JH-05-D02']});
 assert.equal(r.observed,3);assert.equal(r.complete,2);assert.equal(r.geometryBlocked,1);
 const rows=r.districts[0].rows.filter(row=>row.components);
 assert.deepEqual(rows.map(row=>row.sourceId),['road-1121606460','xlb-yd-jh-05-town-0005-1h']);
 const all=rows.flatMap(row=>row.components);
 assert.equal(all.length,8);
 const hits=(path,rect)=>path.some((p,j)=>j>0&&clip(rect,path[j-1],p,8));
 for(const [i,a] of all.entries()){
  const paths=[a.walk.originalForward.points,a.walk.originalReverse.points,a.walk.proposedSameSideConnector];
  for(const [j,b] of all.entries()){
   if(i!==j)assert.ok(!overlap(a.q,b.q));
   assert.ok(paths.every(path=>b.proposedNativeLocalLayout.parkingGeometry.every(rect=>!hits(path,rect))));
   assert.ok(b.proposedNativeLocalLayout.roads.every(rect=>!hits(a.walk.proposedSameSideConnector,rect)));
  }
 }
 assert.ok(rows.every(row=>row.mayActivate===false&&row.actualCampusAccess===null&&row.actualPlacement===null));
});
