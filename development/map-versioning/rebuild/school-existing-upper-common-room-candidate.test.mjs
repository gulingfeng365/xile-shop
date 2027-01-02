// Native signed source geometric preflight only; no actual game or writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createExistingUpperSchoolCommonRoomReader,auditExistingUpperSchoolCommonRooms} from './school-existing-upper-common-room-candidate.mjs';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
const mapRoot='./development/map-versioning/rebuild/rail-map',coverage=readFileSync('./development/map-versioning/rebuild/evidence/school-multiparcel-v75-national5214-complete-static-coverage.json','utf8');
const reader=createExistingUpperSchoolCommonRoomReader(mapRoot),ctx=openVerifiedSchoolBoundaryContext(mapRoot);
for(const [district,id,levels,workstations] of [['YD-CG-01-D01','road-261542876',19,119],['YD-JC-05-D01','road-1579031096',33,217],['YD-XL-XLC-YX','road-966459891',6,28]])
 await test('actual '+levels+'-level school existing original rooms and fixtures stay intact',()=>{
  const r=reader.read(district,id),lot=ctx.districtFor(district).view.locate(id),spec=lot.spec,old=serviceFloor(spec,5),p=r.proposedGeometry;
  assert.equal(r.state,'unplaced-existing-room-planar-fixture-concept');assert.equal(r.originalLevels,levels);assert.equal(r.originalAcademicSeats,850);assert.equal(r.originalDesignWorkstations,workstations);
  assert.deepEqual(r.originalLevelPlan,old);assert.deepEqual(p.rooms,old.rooms);assert.deepEqual(p.walls,old.walls);assert.deepEqual(p.fixtures.slice(0,old.fixtures.length),old.fixtures);assert.equal(r.originalStaffRoomId,'5-2-0');
  assert.deepEqual(p.entry,old.entry);assert.deepEqual(p.core,old.core);assert.deepEqual(p.corridor,old.corridor);assert.equal(r.proposedLevel,5);
  assert.equal(r.designCommonRoomTableCount,8);assert.equal(r.designCommonRoomChairCount,32);assert.equal(r.originalVerifiedRoutes.length,6);assert.equal(r.newFixtureApproachRoutes.length,32);
  for(const route of r.originalVerifiedRoutes)for(let i=0;i<route.length;i++){const a=route[Math.max(0,i-1)],b=route[i];assert.ok(floorClear(spec,old,a,b)&&floorClear(spec,p,a,b));}
  for(const route of r.newFixtureApproachRoutes)for(let i=0;i<route.length;i++)assert.ok(floorClear(spec,p,route[Math.max(0,i-1)],route[i]));
  assert.equal(r.originalMetrics.grossM2,r.proposedMetrics.grossM2);assert.equal(r.originalMetrics.usableM2,r.proposedMetrics.usableM2);assert.ok(r.proposedMetrics.walkableM2<r.originalMetrics.walkableM2);
  assert.equal(r.actualOriginalUseChange,null);assert.equal(r.actualPupilMealService,null);assert.equal(r.actualNewIndoorHall,null);assert.equal(r.actualNewFixtureIDs,null);assert.equal(r.actualNewRoomIDs,null);assert.equal(r.actualNewAcademicSeats,0);assert.equal(r.mayActivate,false);assert.equal(r.formalWriteAuthorized,false);
 });
export let verifiedUpperReport;
await test('actual 83 high-rise source identities, 1558 existing upper floors and 12068 original workstations retained',()=>{
 const r=auditExistingUpperSchoolCommonRooms(mapRoot,coverage);verifiedUpperReport=r;
 assert.equal(r.originalIdentitiesScreened,3009);assert.equal(r.actualUpperSchoolIdentities,83);assert.equal(r.originalUpperLevels,1558);assert.equal(r.originalAcademicSeats,70550);assert.equal(r.originalDesignWorkstations,12068);
 assert.equal(r.actualConceptGeometriesGenerated,83);assert.equal(r.originalLevelFixturesRetained,83*23);assert.equal(r.originalVerifiedRoutesRetained,83*6);assert.equal(r.newFixtureApproachRoutesVerified,83*32);assert.equal(r.designTableEnvelopes,83*8);assert.equal(r.designChairEnvelopes,83*32);
 assert.equal(r.actualOriginalRoomsConverted,0);assert.equal(r.actualNewFloors,0);assert.equal(r.actualNewRooms,0);assert.equal(r.actualNewFixtures,0);assert.equal(r.actualPupilDiningSeats,null);assert.equal(r.actualGymReplacement,null);assert.equal(r.allOutdoorUnresolved,true);assert.ok(r.rows.every(x=>x.actualOriginalUseChange===null&&x.actualNewRoomIDs===null&&x.actualVerticalAccess===null&&x.mayActivate===false));
});
await test('tampered scope rejected; ordinary four-floor source never gets this candidate',()=>{
 assert.throws(()=>auditExistingUpperSchoolCommonRooms(mapRoot,coverage+' '),/exact original national school coverage/);
 const r=reader.read('YD-BC-01-D01','road-620478024');assert.equal(r.state,'existing-ordinary-upper-floor-not-available');assert.equal(r.proposedGeometry,null);assert.equal(r.mayActivate,false);
});