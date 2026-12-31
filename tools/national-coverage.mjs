// National baseline. Rows represent anonymous populations, never individual accounts.
// Run from the repository root. --write regenerates the district evidence.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {developmentOutput} from './national-output.mjs';
process.env.CITY_NATIONAL='1';
const {default:data}=await import('./national-snapshot.mjs');
const {streetPack}=await import('./national-street-pack.mjs');
const {constructionPack}=await import('./national-construction-pack.mjs');
const {servicePack}=await import('./national-service-pack.mjs');
const {startNation,advanceNation}=await import('../development/society/national-life/city2d-national-life.js');
const {finishServices}=await import('../development/society/national-life/service-cycle.js');
const dir='development/society/national-life/index';
const path='development/society/national-life/evidence/national-coverage.csv';
let state=startNation({...data,construction:constructionPack(data,streetPack(data,dir),dir),
 serviceStock:servicePack(data,dir)});
const rows=data.cities.flatMap(c=>c.districts.map(d=>({
 city:c.id,district:d.district,urbanPeople:d.urban.people,ruralPeople:d.rural.people,
 urbanHouseholds:d.urban.households,ruralHouseholds:d.rural.households,
 singles:d.urban.singleHouseholds+d.rural.singleHouseholds,
 days:0,householdDays:0,mealDemand:0,sold:0,unaffordable:0,stockout:0,
 rentPaid:0,schoolDemand:d.age.age6to11+d.age.age12to14+d.age.age15to17,
 waitingSchoolDays:0,medicalDemand:0,treated:0,waitingMedical:0
})));
const index=new Map(rows.map(r=>[r.district,r]));
assert.equal(index.size,296);
for(let day=1;day<=365;day++){
 state=advanceNation(state);
 assert.equal(state.day,day);
 assert.equal(state.formal,false);
 assert.equal(state.writes,0);
 assert.equal(state.markets.length,63);
 for(const c of data.cities){
  const market=state.markets[c.city],housing=state.housing.cities[c.city];
  assert.equal(market.city,c.city);
  assert.equal(housing.city,c.city);
  assert.equal(market.day,day);
  assert.equal(market.firms.length,4);
  assert.equal(housing.rows.length,2*c.districts.length);
  assert.equal(market.groups.length,6*housing.rows.length);
  let cell=0;
  for(const d of c.districts){
   const row=index.get(d.district);
   assert.equal(row.days,day-1);
   for(const locality of ['urban','rural']){
    const h=housing.rows[cell],source=d[locality];
    assert.equal(h.district,d.district);
    assert.equal(h.locality,locality);
    assert.equal(h.households,source.households);
    assert.equal(h.leased+h.unmet,source.tenantTarget);
    for(let band=0;band<6;band++){
     const g=market.groups[6*cell+band],base=source.groups[band];
     assert.equal(g.district,d.district);
     assert.equal(g.locality,locality);
     assert.equal(g.band,band);
     assert.equal(g.people,base.people);
     assert.equal(g.households,base.households);
     assert.equal(g.demand,g.sold+g.unaffordable+g.stockout);
     row.householdDays+=g.households;
     row.mealDemand+=g.demand;
     for(const key of ['sold','unaffordable','stockout','rentPaid'])row[key]+=g[key];
    }
    cell++;
   }
   row.days++;
  }
 }
 const pending=new Set(index.keys());
 for(const d of state.expanded.districts){
  assert.ok(pending.delete(d.district),d.district);
  const r=index.get(d.district);
  assert.equal(data.cities[d.city].id,r.city);
  assert.equal(d.counts.reduce((a,b)=>a+b,0),r.urbanPeople+r.ruralPeople);
  assert.equal(d.enrolled+d.waitingSchool,r.schoolDemand);
  assert.equal(r.waitingMedical+d.medicalDemand,d.treated+d.waitingMedical);
  r.waitingSchoolDays+=d.waitingSchool;
  r.medicalDemand+=d.medicalDemand;
  r.treated+=d.treated;
  r.waitingMedical=d.waitingMedical;
 }
 assert.equal(pending.size,0);
 if(day===1)state=finishServices(state);
}
for(const r of rows){
 assert.equal(r.householdDays,365*(r.urbanHouseholds+r.ruralHouseholds));
 assert.ok(Object.values(r).slice(2).every(n=>Number.isSafeInteger(n)&&n>=0));
}
const fields=Object.keys(rows[0]);
const totals=Object.fromEntries(fields.slice(2).map(k=>[k,rows.reduce((a,r)=>a+r[k],0)]));
assert.equal(totals.householdDays,365*13227834);
assert.equal(totals.urbanPeople+totals.ruralPeople,25000000);
assert.equal(totals.singles,5463382);
assert.equal(totals.schoolDemand,3434040);
assert.equal(totals.medicalDemand,totals.treated+totals.waitingMedical);
const csv=[fields,...rows.map(r=>fields.map(k=>r[k]))].map(r=>r.join(',')).join('\n')+'\n';
if(process.argv[2]==='--write')writeFileSync(developmentOutput(path),csv);
else assert.equal(readFileSync(path,'utf8'),csv);
console.log(totals);
