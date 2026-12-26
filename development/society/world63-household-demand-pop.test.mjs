import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

test('use the actual shared lifecycle seed and replace both districts at one migration revision',async()=>{
 const {seed}=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);
 const projectSeed=(lifecycle,expectedRevision=lifecycle.revision)=>project({worldMs:weekend,lifecycle,expectedRevision});
 const base=projectSeed(seed);
 assert.equal(base.unclassified,25000000-base.employed-2);
 const moved=structuredClone(seed);moved.revision++;moved.career.revision++;
 const [a,b]=moved.career.groups;
 for(const [g,n] of [[a,-200],[b,200]]){
  g.population+=n;g.counts.unclassified+=n;g.pinned.unclassified+=n;g.revision++;
 }
 const q=projectSeed(moved);
 assert.equal(q.population,base.population);assert.equal(q.employed,base.employed);
 for(const n of [0,1])assert.equal(q.districts[n].totals.food.needed,moved.career.groups[n].population);
 assert.equal(q.totals.food.needed,25000000);
 assert.throws(()=>projectSeed(moved,0),/stale/);
 b.population++;b.counts.unclassified++;b.pinned.unclassified++;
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
