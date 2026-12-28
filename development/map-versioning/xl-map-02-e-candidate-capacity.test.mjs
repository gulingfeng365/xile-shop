import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateRoomInventory,evaluateCandidateCapacity,aggregateCandidateCapacity} from './xl-map-02-e-candidate-capacity.mjs';
import {territories} from '../../site/city2d-territories.js';
const policy={scope:'candidate-capacity-policy-v1',policyId:'example-classroom-model',source:'isolated-fixture—not a formal standard',programme:'school',roomUse:'classroom',unit:'scenario-pupil-places',minimumAreaM2PerUnit:2,maxUnitsPerRoom:30,requiredEquipmentKinds:['desks','chairs']};
// Explicit synthetic room/fixture for authority boundary. Actual D plan join is
// separately run in combined checkout, not a live school.
const fixture={scope:'isolated-architectural-candidate-only',id:'fixture-school',programme:'school',originalDoorId:'fixture-school',actualOperatingCapacity:null,actualFunctionalFit:null,constructionEligible:false,
 existingEnvelopeGeometryFits:true,existingPlateFloorPlans:[{level:1,widthM:10,depthM:8,rooms:[{candidateRoomId:'fixture-school:candidate:1:0',use:'classroom',rect:{x:0,y:0,w:8,h:8},areaM2:64}],common:[{kind:'corridor',x:8,y:0,w:2,h:8}]}]};
const evidence=(i,overrides={})=>({scope:'candidate-room-evidence-v1',geometryDigest:i.geometryDigest,policyId:policy.policyId,placement:i.placement,buildingId:i.id,roomId:i.rooms[0].id,source:'synthetic explicit evidence',evidenceId:'fixture-review-1',claimsFormalApproval:false,complianceStatus:'candidate-check-passed',equipment:[{kind:'desks',units:24},{kind:'chairs',units:25}],...overrides});
test('area, equipment, compliance and intersection are separately bounded; formal capacity stays unknown',()=>{
 const p=fixture,i=candidateRoomInventory(p,'existing-envelope');assert.ok(i);
 const a=evaluateCandidateCapacity(p,'existing-envelope',policy);
 assert.equal(a.areaScenarioUnits,30);assert.equal(a.equipmentScenarioUnits,null);assert.equal(a.complianceScenarioUnits,null);assert.equal(a.fullyCheckedScenarioUnits,null);
 const b=evaluateCandidateCapacity(p,'existing-envelope',policy,[evidence(i)]);
 assert.equal(b.areaScenarioUnits,30);assert.equal(b.equipmentScenarioUnits,24);assert.equal(b.complianceScenarioUnits,30);assert.equal(b.fullyCheckedScenarioUnits,24);
 assert.equal(b.formalCapacity,null);assert.equal(b.staffedCapacity,null);assert.equal(b.authorizesMutation,false);
 const c=evaluateCandidateCapacity(p,'existing-envelope',policy,[evidence(i,{complianceStatus:'candidate-check-failed'})]);assert.equal(c.fullyCheckedScenarioUnits,0);
});
test('duplicate, stale geometry, wrong policy and claimed formal authority fail closed; missing equipment remains unknown',()=>{
 const i=candidateRoomInventory(fixture,'existing-envelope'),e=evidence(i);
 for(const ev of [[e,e],[{...e,geometryDigest:'stale'}],[{...e,policyId:'other'}],[{...e,claimsFormalApproval:true}]])assert.equal(evaluateCandidateCapacity(fixture,'existing-envelope',policy,ev),null);
 const missing=evaluateCandidateCapacity(fixture,'existing-envelope',policy,[evidence(i,{equipment:[{kind:'desks',units:10}]})]);
 assert.equal(missing.equipmentScenarioUnits,null);assert.equal(missing.fullyCheckedScenarioUnits,null);
 const malformed=structuredClone(fixture);malformed.existingPlateFloorPlans[0].rooms[0].rect.w=9;
 assert.equal(candidateRoomInventory(malformed,'existing-envelope'),null);
});
test('country, states, cities, districts reconcile unique candidate buildings without converting to operating seats',()=>{
 const q=evaluateCandidateCapacity(fixture,'existing-envelope',policy),ds=territories.filter(t=>t.tier==='district').map((d,index)=>({districtId:d.id,cityId:d.parentId,results:index===0?[q]:[]}));
 const a=aggregateCandidateCapacity(ds,policy);
 assert.equal(a.districts.length,296);assert.equal(a.cities.length,63);assert.equal(a.states.length,12);
 assert.equal(a.national.areaScenarioUnits,30);assert.equal(a.national.equipmentScenarioUnits,null);assert.equal(a.national.formalCapacity,null);
 ds[1].results=[q];assert.equal(aggregateCandidateCapacity(ds,policy),null);
});
