import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';
import {planC38HousingSupply} from './world63-c38-housing-supply-plan.mjs';
const demand=JSON.parse(readFileSync(process.env.C38_HOUSING_DEMAND??'/tmp/c38-first600k-housing-demand.json','utf8')),geo=JSON.parse(readFileSync(process.env.HOUSING_SITES_PROOF??'/tmp/r535-housing-next-sites.json','utf8'));
test('verified C38 600k household distribution, 296 actual district anchors, planned capacity conservation without formal vacancies',()=>{
 assert.equal(demand.people,600000);assert.equal(demand.households,317487);assert.deepEqual(demand.bySize,{1:131122,2:107649,3:61284,4:17432});
 const result=planC38HousingSupply(demand,geo),s=result.stats;
 assert.equal(s.people,600000);assert.equal(s.households,317487);assert.equal(s.grossRequiredNewUnits,317487);assert.equal(s.districtsUnknownFormalAvailability,296);assert.equal(s.actualHousingDeficit,null);
 assert.ok(s.grossPlannedPeopleCapacity>=600000);assert.equal(s.officialHousingRightsAssigned,0);assert.equal(s.formalDataWrites,0);
 for(const d of result.districts){
  assert.equal(d.requiredNewUnits,d.households);assert.equal(d.currentOfficialHousingDeficit,null);assert.equal(d.formalHousingRightsAssigned,0);assert.equal(d.constructedByPlan,false);
  if(d.plannedTemplate.detached)assert.equal(d.requiredPhysicalHousingBuildings,d.households);
  else{
   const small=(d.bySize[1]||0)+(d.bySize[2]||0),large=(d.bySize[3]||0)+(d.bySize[4]||0);
   assert.equal(d.patterns.reduce((n,p)=>n+p.count*p.singleFloorUnits,0),small);
   assert.equal(d.patterns.reduce((n,p)=>n+p.count*p.twoFloorHomes,0),large);
   assert.ok(d.patterns.every(p=>p.usedDwellingFloors<=d.plannedTemplate.usable));
  }
 }
 const first=demand.districts.find(d=>d.bySize[4]>0),fakeStock={reviewed:true,registryDigest:'f'.repeat(64),capacityCounts:{4:1}};
 const check=planC38HousingSupply(demand,geo,{verifiedStocks:{[first.district]:fakeStock}});
 assert.equal(check.stats.grossRequiredNewUnits,s.grossRequiredNewUnits-1);
 assert.equal(check.districts.find(d=>d.district===first.district).coveredByExisting[4],1);
 assert.equal(check.stats.actualHousingDeficit,null);assert.throws(()=>planC38HousingSupply(demand,geo,{verifiedStocks:{[first.district]:{capacityCounts:{4:1}}}}),/unverified/);
 console.log(JSON.stringify(s));
 if(process.env.HOUSING_SUPPLY_PROOF)writeFileSync(process.env.HOUSING_SUPPLY_PROOF,JSON.stringify(result));
});
