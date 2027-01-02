// Actual signed source static geometry checks only. Run at repository root.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {openOriginalSchoolSportsReview} from './school-existing-sports-shared-access.mjs';
import {routeMetres} from '../../../site/city2d-map-contract.js';
const mapRoot='./development/map-versioning/rebuild/rail-map',coverage=readFileSync('./development/map-versioning/rebuild/evidence/school-multiparcel-v75-national5214-complete-static-coverage.json','utf8');
const reader=openOriginalSchoolSportsReview(mapRoot,coverage);export const verifiedDistricts=[];
await test('actual 125 original districts only; fake coverage and unknown district reject',()=>{
 assert.equal(reader.districtIds.length,125);assert.throws(()=>openOriginalSchoolSportsReview(mapRoot,coverage+' '),/exact original national school coverage/);
 assert.throws(()=>reader.district('not-original-district'));
});
for(const [district,schoolCount,facilityCount,selectedCount] of [['YD-YL-04-D01',14,4,11],['YD-YL-05-D01',7,1,3 ]])await test('actual original existing sports source and walking routes '+district,()=>{
 const d=reader.district(district);verifiedDistricts.push(d);assert.equal(d.originalSchools,schoolCount);assert.equal(d.originalTypedSportsFacilities.length,facilityCount);assert.equal(d.selectedSchoolCount,selectedCount);assert.equal(d.actualTypedOutdoorLots.length,0);assert.equal(d.noNewOutdoorFacilityInferred,true);
 const owners=new Map(d.originalTypedSportsFacilities.map(x=>[x.sourceId,x]));
 for(const f of owners.values()){assert.equal(f.type,'sports');assert.equal(f.use,'civic');assert.equal(f.state,'original-ground-gym-planar-access-verified');assert.equal(f.originalDesignTrainingPlaces,f.measuredGroundTrainingPlaces);
  assert.ok(f.originalGroundGymRooms.every(r=>r.areaM2>=288));assert.equal(f.originalLocalMarker[1]-f.originalLocalThreshold[1],24);assert.equal(f.actualAvailableTrainingPlaces,null);assert.equal(f.actualFacilityOpening,null);assert.equal(f.mayActivate,false);}
 for(const r of d.rows){assert.equal(r.originalAcademicSeats,850);if(r.selected){const s=r.selected,f=owners.get(s.sourceId);assert.ok(f&&f.settlementId===r.settlementId);assert.deepEqual(s.originalForward[0],r.originalSchoolDoor);assert.deepEqual(s.originalForward.at(-1),f.originalDoor);assert.deepEqual(s.originalReverse[0],f.originalDoor);assert.deepEqual(s.originalReverse.at(-1),r.originalSchoolDoor);assert.ok(Math.abs(routeMetres(s.originalForward)-s.originalForwardM)<1e-6&&Math.abs(routeMetres(s.originalReverse)-s.originalReverseM)<1e-6);assert.ok(s.originalForwardM<=1200&&s.originalReverseM<=1200);assert.equal(s.actualSharedSchoolAccess,null);assert.equal(s.actualBooking,null);assert.equal(s.actualSchoolEntitlement,null);assert.equal(s.mayActivate,false);}
  assert.equal(r.formalWriteAuthorized,false);assert.equal(r.actualLandRights,null);}
 assert.equal(d.selectedIsFirstVerifiedNotOptimal,true);assert.equal(d.noRouteIsNotProofOfInaccessibility,true);
});
