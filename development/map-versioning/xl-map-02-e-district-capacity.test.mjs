import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {districtCapacityPlanning,buildDistrictCapacityPlanning} from './xl-map-02-e-district-capacity.mjs';
const source=()=>JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url),'utf8'));
test('all 296 real model-district inputs reconcile to 63 cities, 12 states and a single national denominator',()=>{
 const r=buildDistrictCapacityPlanning(),n=r.national;
 assert.equal(r.districts.length,296);assert.equal(r.cities.length,63);assert.equal(r.states.length,12);
 assert.equal(n.modelPopulation,25000000);
 for(const [key,value] of Object.entries(n.indicators)){
  assert.equal(r.cities.reduce((sum,c)=>sum+c.indicators[key].modelSupply,0),value.modelSupply);
  assert.equal(r.states.reduce((sum,c)=>sum+c.indicators[key].modelDemand,0),value.modelDemand);
  assert.ok(value.districtGrossShortfall>=value.modelNetShortfall);
  for(const d of r.districts)assert.equal(d.indicators[key].formalCapacity,null);
 }
 assert.equal(r.authorizesFormalWrite,false);
 console.log(JSON.stringify(n));
});
test('missing model source values propagate unknown rather than becoming zero; duplicate and wrong parent rejected',()=>{
 const r=source(),d=r.find(x=>x.tier==='district');
 delete d.schoolSeats;
 const x=districtCapacityPlanning(r);
 assert.equal(x.districts.find(q=>q.districtId===d.id).indicators.primaryAndOtherEducation.modelSupply,null);
 assert.equal(x.national.indicators.primaryAndOtherEducation.modelSupply,null);
 assert.equal(x.national.indicators.primaryAndOtherEducation.modelNetShortfall,null);
 assert.throws(()=>districtCapacityPlanning([...r,d]),/scope/);
 d.cityId='wrong';assert.throws(()=>districtCapacityPlanning(r),/hierarchy/);
});
import {attachNonresidentialGeometry,projectOwnerWorkforceCity} from './xl-map-02-e-district-capacity.mjs';
test('physical geometry cannot promote formal capacity; duplicate district rejected',()=>{
 const p=buildDistrictCapacityPlanning();
 const survey={scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',districts:p.districts.map(d=>({district:d.districtId,city:d.cityId,observedCount:1,buildings:[{}],observedFootprintM2:100}))};
 assert.equal(attachNonresidentialGeometry(p,survey).length,296);
 assert.equal(attachNonresidentialGeometry(p,survey)[0].formalCapacity,null);
 survey.districts[1]=survey.districts[0];assert.equal(attachNonresidentialGeometry(p,survey),null);
});
test('workforce owner projection is same-frame city-only additional evidence; not employment or district authority',()=>{
 const expected={epochId:'fixture',worldVersion:2,worldMs:100};
 const snapshot={...expected,ok:true,scope:'world63-formal-workforce-capacity-v1',writes:0,cities:Array.from({length:63},()=>({explicitCapacityTotal:4,configuredRoleQuotes:5,currentReceiptLinkedAppointments:1}))};
 const cities=projectOwnerWorkforceCity(snapshot,expected);
 assert.equal(cities.length,63);assert.equal(cities[0].observedExplicitCapacity,4);
 assert.equal(cities[0].actualVacancy,null);assert.equal(cities[0].districtAllocation,null);
 assert.equal(projectOwnerWorkforceCity(snapshot,{...expected,worldVersion:3}),null);
});
import {summarizeCandidateProgrammes} from './xl-map-02-e-district-capacity.mjs';
test('conditional footprint scenario can be aggregated without turning model facility numbers into observations',()=>{
 const p=buildDistrictCapacityPlanning();
 const sample=p.districts.map(d=>({district:d.districtId,city:d.cityId,observedBuildings:1,programmeRows:[{programme:'school',scope:'candidate-space-programme-only',candidateGroundEnvelopeInsufficient:true,actualOperatingCapacity:null,actualFunctionalFit:null}]}));
 const r=summarizeCandidateProgrammes(p,sample);
 assert.equal(r.national.candidateProgrammeCounts.school.sampled,296);
 assert.equal(r.national.candidateProgrammeCounts.school.scenarioEnvelopeShortfall,296);
 assert.equal(r.national.actualCapacity,null);
 assert.equal(r.districts[0].modelFacilityCounts.school,p.districts[0].modelFacilityCounts.school);
 sample[0].programmeRows[0].actualOperatingCapacity=500;
 assert.equal(summarizeCandidateProgrammes(p,sample),null);
});
