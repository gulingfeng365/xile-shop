import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const pop=await import('../site/city2d-settlement-population.js');
const {wards,villages}=await import('../site/city2d-atlas.js');
const {residentProfile}=await import('../site/city2d-avatar.js');
test('daily groups reconcile with every area across weekdays and year boundaries',()=>{
 const c=pop.nationalCensus();
 for(const d of [-1,0,5,6,7,364,365,3649]){
  const r=pop.nationalDailyActive(d);
  assert.equal(r.active,[...wards,...villages].reduce((s,a)=>s+pop.settlementDailyActive(a,d),0));
  assert.equal(r.active,r.regularActive+r.intermittentActive);
  assert.ok(r.regularActive<=c.regular&&r.intermittentActive<=c.intermittent);
 }
});
test('population retains identities and ages without terminal transitions',()=>{
 for(const a of [...wards,...villages]){
  const id=pop.occasionalId(a,0);
  assert.deepEqual(pop.parseOccasionalId(id).area,a);
  assert.equal(residentProfile(id,30*365*86400000).age,residentProfile(id).age+30);
 }
});
