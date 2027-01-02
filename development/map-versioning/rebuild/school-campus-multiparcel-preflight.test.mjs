import test from 'node:test';
import assert from 'node:assert/strict';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {streetRect} from '../../../site/city2d-rebuild-block.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {loadFixedCampusReservations,reviewSchoolMultiparcel,auditPreviouslySelectedConnectors} from './school-campus-multiparcel-preflight.mjs';

const files={schoolFile:process.env.SCHOOL_LAND_V3,institutionFile:process.env.INSTITUTION_LAND_V3,
 jointFile:process.env.JOINT_AREA_V3};
const inputs=[['extra','INSTITUTION_EXTRA_V1'],['station','STATION_SITE_V1'],['airport','AIRPORT_SITE_V1'],['annex','STATION_ANNEX_V1'],['annex6','STATION_ANNEX6_V1'],['annexFinal','STATION_ANNEX_FINAL_V1']];
let proofMissing=Object.values(files).some(v=>!v);
for(const [key,env] of inputs){
 const bytes=process.env[env+'_RAW'];if(bytes!==undefined){files[key+'Raw']=bytes;delete process.env[env+'_RAW'];}
 else if(process.env[env])files[key+'File']=process.env[env];else proofMissing=true;
}
const missing=proofMissing;
const retainedRaw=process.env.SCHOOL_RETAINED_COMPONENTS_V6_RAW;delete process.env.SCHOOL_RETAINED_COMPONENTS_V6_RAW;
const same=(a,b)=>a.every((v,i)=>v===b[i]);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];

// Dedicated exact-artifact static test. Run CITY_NATIONAL=1 with the three
// independently SHA-256 pinned prior source outputs. Missing external proof
// artifacts are explicit, never silently substituted or manufactured.
test('real YD-BC-04-D02 unresolved school four complete connected geometry components, every prior fixed parcel preserved',
 {skip:missing?'requires exact SHA-256 prior and new owner source outputs':false},()=>{
 const fixed=loadFixedCampusReservations(files);
 assert.equal(fixed.reservations.length,2473);
 assert.equal(fixed.externalRects.length,4);
 assert.equal(fixed.reservations.filter(r=>r.protectWhole).length,187);
 assert.throws(()=>loadFixedCampusReservations({...files,extraRaw:'{}'}),/wrong exact additional institution proof/);
 assert.deepEqual(fixed.counts,{school:1822,institution:464,additionalInstitution:148,stationInstitution:21,stationAnnex:11,stationAnnex6:6,stationAnnexFinal:1,total:2473,airportRects:4,jointOverrides:111,blocked:3392,priority:2720});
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

test('real YD-JH-05-D02 multiple retained campuses: all accepted original walks and proposed connectors clear every new parking bay', {skip:missing?'requires exact prior and new owner proof artifacts':false},()=>{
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

test('new exact 148 reservation receipt protects whole relevant plot and all real candidate routes in YD-CG-06-D01',{skip:missing?'requires exact prior and new owner proof artifacts':false},()=>{
 const fixed=loadFixedCampusReservations(files),r=reviewSchoolMultiparcel({...files,districtIds:['YD-CG-06-D01']});
 assert.equal(r.observed,10);assert.equal(r.complete,5);assert.equal(r.geometryBlocked,5);
 assert.deepEqual(r.districts[0].rows.filter(r=>r.components).map(r=>[r.sourceId,r.components.map(c=>[c.kind,c.q,c.candidateDoor,c.walk.originalForward.distanceM,c.walk.originalReverse.distanceM,c.walk.proposedConnectorDistanceM])]),[["road-379512740",[["gym",[12919,4542,2,3],[10853868,3271760],133.43896791482925,133.43896791482925,40.58925565098879],["wing",[12920,4539,2,3],[10853412,3269600],203.39103883017125,203.39103883017125,40.58925565098879],["field",[12916,4541,2,2],[10850700,3271208],149.58333333333334,157.41666666666666,30],["court",[12921,4544,2,2],[10854252,3272840],176.65877703545777,176.6587770354578,25.58925565098879]]],["road-380512484",[["field",[12895,4570,2,4],[10832412,3292280],535.3307461469897,535.3307461469896,55.5892556509888],["court",[12891,4564,2,2],[10829052,3287240],164.27230124816262,164.27230124816262,25.58925565098879],["gym",[12889,4558,3,2],[10828440,3283448],328.65650844047923,329.48984177381254,48.0892556509888],["wing",[12893,4558,3,2],[10831800,3283448],468.65650844047923,469.48984177381254,48.0892556509888]]],["road-380512532",[["field",[12923,4542,2,4],[10855932,3272120],398.65877703545783,398.65877703545783,55.5892556509888],["court",[12916,4539,2,2],[10850052,3269240],148.41666666666666,148.41666666666666,25],["gym",[12911,4548,2,3],[10847148,3276080],274.24747889322583,274.24747889322583,40.58925565098879],["wing",[12907,4550,3,2],[10843560,3276632],358.00082691911507,358.00082691911507,48.0892556509888]]],["road-379512836",[["field",[12943,4548,2,4],[10872732,3276440],287.0808122265592,287.0808122265592,55.5892556509888],["gym",[12941,4540,2,3],[10872348,3270320],122.41666666666667,122.41666666666667,40],["wing",[12935,4550,3,2],[10867080,3276632],276.0008269191151,276.00082691911507,48.0892556509888],["court",[12937,4541,2,2],[10868988,3270680],140.58333333333334,140.58333333333334,25]]],["road-379512788",[["field",[12919,4548,2,4],[10852572,3276440],334.0808122265592,334.0808122265592,55.5892556509888],["gym",[12913,4550,3,2],[10848600,3276632],257.6587770354578,257.6587770354578,48.0892556509888],["wing",[12916,4534,2,3],[10850052,3266000],225.58333333333334,225.58333333333334,40],["court",[12916,4550,2,2],[10850052,3277160],291.24747889322583,291.2474788932259,25.58925565098879]]]]);
 const extra=fixed.reservations.filter(v=>v.protectWhole&&v.district==='YD-CG-06-D01');
 assert.equal(extra.length,1);
 const bounds=streetRect(...extra[0].q),hits=(path,rect)=>path.some((p,j)=>j>0&&clip(rect,path[j-1],p,8));
 for(const row of r.districts[0].rows.filter(x=>x.components)){
  assert.ok(row.components.every(c=>!overlap(c.q,extra[0].q)&&[c.walk.originalForward.points,c.walk.originalReverse.points,c.walk.proposedSameSideConnector].every(path=>!hits(path,bounds))));
 }
});

test('all added exact owner receipts fail closed and retained 200 school connectors independently reconstruct against all prior whole/inner/world reservations',{skip:missing||!retainedRaw?'requires exact owner inputs and prior 200 selected component evidence':false},()=>{
 const fixed=loadFixedCampusReservations(files);
 assert.equal(fixed.reservations.length,2473);assert.equal(fixed.externalRects.length,4);
 for(const k of ['station','airport','annex','annex6','annexFinal'])assert.throws(()=>loadFixedCampusReservations({...files,[k+'Raw']:'{}'}),/wrong exact additional owner proof/);
 const r=auditPreviouslySelectedConnectors({...files,components:JSON.parse(retainedRaw)});
 assert.equal(r.observed,200);assert.deepEqual(r.conflicts,[]);
 assert.ok(r.rows.every(x=>Math.abs(routeMetres(x.connector)-x.connectorM)<1e-6));
 assert.equal(r.mayActivate,false);
});
