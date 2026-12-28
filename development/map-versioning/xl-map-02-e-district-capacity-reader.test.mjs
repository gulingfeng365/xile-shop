import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {createDistrictCandidateCapacityReader,createScopedNamedSchoolObservation} from './xl-map-02-e-district-capacity-reader.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',districtId='YD-XL-XLC-YX',archiveDigest='fixture-archive';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const policy={scope:'candidate-capacity-policy-v1',policyId:'fixture-teaching',source:'explicit isolated scenario',programme:'school',roomUse:'classroom',unit:'scenario-pupil-places',minimumAreaM2PerUnit:2,maxUnitsPerRoom:30,requiredEquipmentKinds:['chairs']};
const fixture={scope:'isolated-architectural-candidate-only',id:'fixture-school',programme:'school',originalDoorId:'fixture-school',actualOperatingCapacity:null,actualFunctionalFit:null,constructionEligible:false,
 existingEnvelopeGeometryFits:true,existingPlateFloorPlans:[{level:1,widthM:10,depthM:8,rooms:[{candidateRoomId:'fixture-school:candidate:1:0',use:'classroom',rect:{x:0,y:0,w:8,h:8},areaM2:64}],common:[{kind:'corridor',x:8,y:0,w:2,h:8}]}]};
const index=q=>q.districtId===districtId?{scope:'isolated-plan-index-v1',districtId,revision,archiveDigest,formalWriteAuthorized:false,excludedBoundaryBuildings:0,buildings:[{buildingId:fixture.id,programme:'school',existingLevels:[1],unplacedLevels:[]},{buildingId:'another-shop',programme:'shop',existingLevels:[1]}]}:null;
const plan=q=>q.districtId===districtId?{scope:'isolated-plan-building-v1',districtId,revision,archiveDigest,buildingId:fixture.id,placement:'existing-envelope',formalWriteAuthorized:false,plan:fixture}:null;
test('district reader only requests matching programme and district plans; wrong evidence becomes unknown',async()=>{
 let requests=[],ownerQueries=[];
 const r=createDistrictCandidateCapacityReader({regions,readDistrictIndex:index,readBuildingPlan:q=>{requests.push(q);return plan(q)},
  readDistrictEvidence:q=>{ownerQueries.push(q);return {scope:'candidate-district-evidence-v1',districtId:'wrong',revision,archiveDigest,policyId:policy.policyId,records:[]}}});
 const a=await r.readDistrictCapacity({districtId,revision},policy);
 assert.ok(a);assert.equal(a.rows.length,1);assert.equal(requests.length,1);assert.equal(requests[0].buildingId,fixture.id);
 assert.equal(ownerQueries[0].buildings.length,1);assert.equal(a.evidenceStatus,'rejected-unknown');
 assert.equal(a.areaScenarioUnits,30);assert.equal(a.equipmentScenarioUnits,null);assert.equal(a.formalCapacity,null);
 assert.equal(await r.readDistrictCapacity({districtId:'YD-QL-01-D01',revision},policy),null);assert.equal(requests.length,1);
});
test('missing one candidate cannot silently turn into a zero supply or completed district total',async()=>{
 const r=createDistrictCandidateCapacityReader({regions,readDistrictIndex:index,readBuildingPlan:()=>null});
 const a=await r.readDistrictCapacity({districtId,revision},policy);
 assert.equal(a.rows[0].status,'candidate-plan-unavailable');assert.equal(a.areaScenarioUnits,null);assert.equal(a.formalCapacity,null);
});
test('original exact named school owner gives only one-floor map lower bound in its actual district',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),read=createScopedNamedSchoolObservation({map,sourceRevision:revision});
 const o=await read({districtId,revision});
 assert.equal(o.schoolId,'road-964043736');assert.equal(o.mappedClassroomsLowerBound,1);assert.ok(o.mappedSeatsLowerBound>=1);assert.equal(o.formalStaffedSeats,null);assert.equal(o.availableSeats,null);
 assert.equal(await read({districtId:'YD-QL-01-D01',revision}),null);assert.equal(await read({districtId,revision:'stale'}),null);
 const r=createDistrictCandidateCapacityReader({regions,readDistrictIndex:index,readBuildingPlan:plan,readNamedSchoolObservation:read});
 const a=await r.readDistrictCapacity({districtId,revision},policy);assert.equal(a.originalMappedObservation.schoolId,o.schoolId);assert.equal(a.formalCapacity,null);
});
