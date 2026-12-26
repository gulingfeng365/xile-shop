import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planCareerTransition} from './world63-career-mobility.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle} from './world63-occupation-lifecycle.mjs';
import {compileHouseholdDemand} from './world63-household-demand-pop.mjs';
import {prepareD1PopulationBatchSeed,approvedPopulationLifecycleD1Bootstrap} from './world63-occupation-lifecycle-d1.mjs';
const settlements=JSON.parse(readFileSync(new URL('../../design/world/settlements.json',import.meta.url)));
const project=compileHouseholdDemand(settlements);
const weekend=5*86400000;
const budget=(shareBps,available)=>({shareBps,wallet:{available,paidIncome:available,protected:0,limit:available,currency:'联邦币'}});
const fixture=(city,districtId,stock=120)=>({city,districtId,worldMs:weekend,epoch:null,revision:null,
 bands:[budget(2000,12),budget(8000,200)],offers:[{category:'food',key:'shop:'+districtId,price:12,stock,open:true,currency:'联邦币'}]});

test('model uses national settlement and occupation inputs once, never registers or spends for 25 million people',t=>{
 const q=project({worldMs:weekend});
 assert.equal(settlements.length,18138);assert.equal(q.population,25000000);
 assert.equal(q.cities,63);assert.equal(q.districts.length,296);assert.equal(q.employed,11791445);
 assert.equal(q.modeledHouseholds,9985763);assert.equal(q.totals.education.needed,4008673);
 assert.equal(q.totals.medical.needed,309140);assert.equal(q.totals.transport.needed,29760967);
 assert.equal(q.totals.housing.needed,q.modeledHouseholds);assert.equal(q.totals.leisure.needed,q.modeledHouseholds);
 assert.equal(q.totals.food.unverified,25000000);assert.equal(q.spend,0);assert.equal(q.budgetedHouseholds,0);
 assert.deepEqual([q.createdIdentities,q.bookings,q.sceneEntities],[0,0,0]);
 const markets=q.districts.map(d=>fixture(d.city,d.districtId,45));
 const planned=project({worldMs:weekend,markets});
 assert.equal(planned.totals.food.allocated,45*296);assert.equal(planned.spend,45*296*12);
 assert.equal(planned.budgetedHouseholds,q.modeledHouseholds);assert.ok(planned.basketGroups<=296*2*7);
 assert.ok(planned.districts.every(d=>d.supply[0].remaining===0));
 assert.equal(planned.totals.leisure.deferred,q.modeledHouseholds);
 assert.equal(project({worldMs:1}).totals.leisure.needed,0);
 t.diagnostic(JSON.stringify({scenario:'one food offer per district, two spending bands',groups:planned.basketGroups,
  population:planned.population,districts:planned.districts.length,inventoryRequested:q.totals.food.needed,
  allocated:planned.totals.food.allocated,modeledHouseholds:planned.modeledHouseholds,bookings:planned.bookings}));
});

test('adopt a housing-approved move once through the actual mobility owner, across both districts and a reload',async()=>{
 const {seed}=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);
 const projectSeed=(lifecycle,relocation=null,expectedRevision=lifecycle.revision)=>project({worldMs:weekend,lifecycle,expectedRevision,relocation});
 const census=projectSeed(seed);
 assert.equal(census.unclassified,25000000-census.employed-2);
 const [a,b]=seed.career.groups,n=200,city=b.city,districtId=b.districtId;
 // Classify one anonymous synthetic group from the existing residual.
 a.counts.unclassified-=n;a.pinned.unclassified-=n;a.counts.unemployed+=n;
 a.housingVacancies=0;b.housingVacancies=n-1;
 const cohort={...seed.career.cohorts[1],id:'household-move',city:a.city,districtId:a.districtId,
  count:n,status:'unemployed',age:32,relocation:{city,districtId,approved:true,revision:1}};
 seed.career.cohorts.push(cohort);
 seed.metadata.push({...seed.metadata[1],cohortId:cohort.id,count:n,ageAnchor:32,membershipKey:'approved-anonymous-group'});
 const intent={action:'relocate',cohortId:cohort.id,cohortRevision:1,expectedRevision:0,eventId:'qa-move',epoch:seed.epoch,city,districtId};
 assert.equal(planCareerTransition(seed.career,intent).reason,'relocation-not-authorized');
 b.housingVacancies=n;
 const base=projectSeed(seed),planned=planCareerTransition(seed.career,intent);
 assert.ok(planned.ok,planned.reason);
 const metadata=structuredClone(seed.metadata),changed=metadata.at(-1);
 changed.membershipRevision++;changed.cohortRevision++;changed.lastWorldMs=weekend;
 const result=createPopulationLifecycle(planned.next,metadata,approvedLifecycleEvidence);assert.ok(result.ok,result.reason);
 const moved=result.state,event={before:seed,intent,receipt:planned.receipt};
 const q=projectSeed(moved,event);
 assert.deepEqual(q.relocation,{fromDistrict:a.districtId,toDistrict:b.districtId,people:n,revision:1});
 assert.equal(q.population,base.population);assert.equal(q.employed,base.employed);
 assert.equal(q.districts[0].totals.food.needed,base.districts[0].population-n);
 assert.equal(q.districts[1].totals.food.needed,base.districts[1].population+n);
 assert.equal(q.totals.food.needed,25000000);
 assert.deepEqual(projectSeed(JSON.parse(JSON.stringify(moved)),event),q);
 assert.equal(planCareerTransition(moved.career,intent).reason,'stale-world');
 assert.throws(()=>projectSeed(moved,{...event,receipt:{...event.receipt,count:n+1}}),/unconfirmed/);
 assert.throws(()=>projectSeed(moved,event,0),/stale/);
 moved.metadata.at(-1).membershipRevision--;
 assert.throws(()=>projectSeed(moved,event),/membership/);
 const g=moved.career.groups[1];g.population++;g.counts.unclassified++;g.pinned.unclassified++;
 assert.throws(()=>projectSeed(moved),/population not conserved/);
 assert.throws(()=>projectSeed({...seed,formal:true}),/foreign/);
});

test('refuse duplicated or stale housing, market versions, cross-city identity and reused stock pools',()=>{
 assert.throws(()=>compileHouseholdDemand([settlements[0],settlements[0]]),/duplicate/);
 assert.throws(()=>compileHouseholdDemand(settlements.slice(1)),/incomplete/);
 const a=fixture(0,'YD-XL-XLC-YX'),b=fixture(0,'YD-XL-XLC-SQ');
 const run=markets=>project({worldMs:weekend,markets});
 assert.throws(()=>run([a,{...b,offers:a.offers}]),/duplicate supply/);
 assert.throws(()=>run([a,a]),/duplicate district/);
 assert.throws(()=>run([{...a,city:2}]),/district/);
 assert.throws(()=>run([{...a,worldMs:0}]),/stale/);
 assert.throws(()=>run([{...a,bands:[budget(5000,12)]}]),/shares/);
});
