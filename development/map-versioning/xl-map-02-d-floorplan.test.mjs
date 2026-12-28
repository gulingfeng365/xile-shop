import test from 'node:test';
import assert from 'node:assert/strict';
import {createFloorPlanCandidate,generateDistrictFloorPlans,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
import {buildSurvey} from './xl-map-02-d-survey.mjs';

test('preserve exact original building/door, room areas, aligned vertical reserve, and indoor access geometry',()=>{
 const data=buildSurvey(),districts=generateDistrictFloorPlans(data),plans=districts.flatMap(d=>d.buildingPlans);
 assert.equal(districts.length,296);assert.equal(new Set(districts.map(d=>d.city)).size,63);assert.equal(plans.length,12262);
 assert.equal(new Set(plans.map(p=>p.id)).size,12262);
 const fitted=plans.filter(p=>p.existingEnvelopeGeometryFits),alternatives=plans.filter(p=>p.unplacedAlternative);
 assert.equal(fitted.length,540);assert.equal(alternatives.length,11722);
 for(const p of plans){
  assert.equal(p.actualFunctionalFit,null);assert.equal(p.actualOperatingCapacity,null);assert.equal(p.constructionEligible,false);
  assert.ok(p.originalDoorId===null||p.originalDoorId===p.id);
  const set=[p.existingPlateFloorPlans,p.unplacedAlternative?.levelPlans??[]];
  for(const floors of set){
   const rooms=floors.flatMap(f=>f.rooms);
   assert.equal(new Set(rooms.map(r=>r.candidateRoomId)).size,rooms.length);
   for(const f of floors)assert.ok(validateFloorGeometry(f),p.id);
   if(floors.length>1){
    assert.deepEqual(floors[0].verticalLink.reservedRect,floors[1].verticalLink.reservedRect);
    assert.equal(floors[0].verticalLink.actualStairOrLiftVerified,false);
   }
  }
  if(p.existingPlateFloorPlans.length)assert.deepEqual(p.existingEnvelope.projectedWallPointWorld,p.existingPlateFloorPlans[0].projectedEntryWorld,p.id);
  if(p.unplacedAlternative)assert.equal(p.unplacedAlternative.placement,null);
 }
 console.log(JSON.stringify({districts:districts.length,plans:plans.length,existingEnvelopeCandidateFits:fitted.length,unplacedAlternatives:alternatives.length,eligible:0}));
});
test('real named school cannot fit programme in original footprint; preserves door and uses unplaced alternative',()=>{
 const record=buildSurvey().districts.flatMap(d=>d.buildings).find(b=>b.id==='road-964043736');
 const p=createFloorPlanCandidate(record);
 assert.equal(p.id,'road-964043736');assert.equal(p.originalDoorId,p.id);
 assert.deepEqual(p.existingEnvelope.originalMarkerWorld,[7899536.5,8330736]);
 assert.equal(p.existingEnvelopeGeometryFits,false);
 assert.ok(p.failures.some(f=>f.reason==='gross-area-insufficient'));
 assert.equal(p.unplacedAlternative.placement,null);
 assert.ok(p.unplacedAlternative.levelPlans.every(validateFloorGeometry));
 const r=structuredClone(p.unplacedAlternative.levelPlans[0]);
 r.rooms[0].rect.x=r.corridor.x+.1;
 assert.equal(validateFloorGeometry(r),false);
});
test('unknown or inconsistent original footprint does not create a placed alternative',()=>{
 const p=createFloorPlanCandidate({id:'fixture',use:'healthcare',footprintRectWorld:[0,0,300,300],originalFacing:'S',originalDoorWorld:[0,0],mappedLevels:null,doorMapped:true});
 assert.equal(p.existingEnvelope,null);assert.equal(p.existingEnvelopeGeometryFits,null);
 assert.equal(p.unplacedAlternative.placement,null);assert.ok(p.failures.length>0);assert.equal(p.constructionEligible,false);
});
import {traceCandidateRoomRoute} from './xl-map-02-d-floorplan.mjs';
test('actual-map named school candidate rooms can be walked through explicit apertures, not walls',()=>{
 const d=buildSurvey(),s=d.districts.flatMap(d=>d.buildings).find(b=>b.id==='road-964043736');
 const p=createFloorPlanCandidate(s);
 for(const f of p.unplacedAlternative.levelPlans)for(const room of f.rooms){
  const trace=traceCandidateRoomRoute(f,room.candidateRoomId);
  assert.ok(trace?.points.length>1,room.candidateRoomId);
  assert.ok(trace.distanceM>0);assert.equal(trace.authorizesAction,false);
 }
 const f=structuredClone(p.unplacedAlternative.levelPlans[0]);
 assert.equal(traceCandidateRoomRoute(f,f.rooms[0].candidateRoomId,{radiusM:.6}),null);
 f.rooms[0].route[2].y+=2;
 assert.equal(traceCandidateRoomRoute(f,f.rooms[0].candidateRoomId),null);
});
test('serialized floor structure, not object identity, preserves unique vertical reserve',()=>{
 const school=createFloorPlanCandidate(buildSurvey().districts.flatMap(d=>d.buildings).find(b=>b.id==='road-964043736'));
 const f=JSON.parse(JSON.stringify(school.unplacedAlternative.levelPlans[0]));
 assert.ok(validateFloorGeometry(f));
 f.verticalLink.reservedRect.y+=.1;assert.equal(validateFloorGeometry(f),false);
 const dup=JSON.parse(JSON.stringify(school.unplacedAlternative.levelPlans[0]));
 dup.common.push({...dup.verticalLink.reservedRect});
 assert.equal(validateFloorGeometry(dup),false);
});
