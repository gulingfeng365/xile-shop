import {test} from 'node:test';
import assert from 'node:assert/strict';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {planInitialNationalSimulation600k,selectionBitmapForCanonical600k,modelIncomeGroupForHousehold} from './world63-pop-initial-simulation-state.mjs';
test('canonical national 600000 structural selection conserves identities, whole households, all districts and cities; no writes',async()=>{
 const q={epochId:'national-initial-world.formal.v2',epochAt:788889600000};
 const p=await planInitialNationalSimulation600k(q);
 assert.deepEqual([p.people,p.districts,p.cities,p.initializedSimulationActors,p.writes],[600000,296,63,0,0]);
 const ds=populationIndexInfo().districts;let count=0,single=0,families=0;
 for(const d of p.rangesByDistrict){const canonical=ds.find(x=>x.district===d.originDistrict);assert.ok(canonical);
 for(const [l,r] of d.ranges){const b=selectionBitmapForCanonical600k(p,d.originDistrict,l,r-l+1);assert.ok(b);for(let i=0;i<=r-l;i++)assert.ok(b[i>>3]&(1<<(i%8)));count+=r-l+1;const x=resolveGeneratedPopulation(l,q);assert.equal(x.household.position,0);const g=modelIncomeGroupForHousehold(x.household.reference);assert.equal(g.actualIncome,null);assert.equal(g.actualWealth,null);assert.equal(g.model,true);}}
 assert.equal(count,600000);assert.equal(p.modeledSingleHouseholds,39972);assert.equal(p.modeledFamilyHouseholds,160035);
});
