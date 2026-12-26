import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';
import {compareUrbanDensity} from './world63-c38-urban-density-comparison.mjs';
const load=(key,d)=>JSON.parse(readFileSync(process.env[key]??d,'utf8'));
test('actual C38 demand and verified large plot candidates compared with low rise, transport and facility burden remain planning estimates',()=>{
 const low=load('HOUSING_SUPPLY_PROOF','/tmp/c38-housing-supply-proof.json'),sites=load('URBAN_SITE_PROOF','/tmp/c38-urban-superblock-proof.json'),design=load('DESIGN_SERVICE_LOAD','/tmp/c38-district-design-service-load.json');
 const r=compareUrbanDensity(low,sites,design),s=r.stats;assert.equal(s.people,600000);assert.equal(s.households,317487);
 assert.ok(s.urbanHighRiseTowers<s.urbanLowRiseBuildings);assert.ok(s.alternativeMixedAreaKm2<s.baselineLowRiseAreaKm2);assert.equal(s.registeredHousingUnits,0);assert.equal(s.actualServiceCapacity,null);
 for(const d of r.districts)if(d.highRiseAlternative){const q=d.highRiseAlternative;assert.ok(q.plannedCompactUnits>=q.smallHouseholds&&q.plannedFamilyUnits>=q.familyHouseholds);assert.ok(q.plannedPeopleCapacity>=d.people);assert.equal(q.constructed,false);assert.equal(q.existingSmallParcelUsed,false)}
 console.log(JSON.stringify(s));if(process.env.URBAN_COMPARISON_PROOF)writeFileSync(process.env.URBAN_COMPARISON_PROOF,JSON.stringify(r));
});
