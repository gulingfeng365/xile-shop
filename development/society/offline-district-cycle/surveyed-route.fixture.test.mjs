import test from 'node:test';
import assert from 'node:assert/strict';
const old=process.env.CITY_NATIONAL;
process.env.CITY_NATIONAL='1';
const {surveyedRouteFixture}=await import('./surveyed-route.fixture.mjs');
const {survey}=await import('../../../site/city2d-crosstown-survey.js');
const {byDoor,developmentEntrance}=await import('../../../site/city2d-development.js');
const {formalDistrictAtScene}=await import('../world63-pop-formal-local-scene.mjs');
if(old===undefined)delete process.env.CITY_NATIONAL;
else process.env.CITY_NATIONAL=old;

test('63 isolated city cycles use surveyed directions and mapped parcels for simulated food shops',()=>{
 const r=surveyedRouteFixture();
 assert.equal(r.formal,false);
 assert.deepEqual(r.missing,[]);
 assert.equal(r.elapsedMs,43200000);
 assert.deepEqual(r.totals,{cities:63,homeDistricts:63,population:252,entered:252,completed:252,
  paidShifts:126,wages:1512,spent:756,consumed:252,unmet:0});
 assert.equal(new Set(r.samples.map(x=>x.city)).size,63);
 for(const row of r.samples){
  const key=row.route.slice('ct329/'.length);
  assert.ok(Object.hasOwn(survey,key));
  assert.equal(Number(key.split('|')[0]),row.city);
  assert.ok(row.leg.startsWith(row.route+'/1/'));
  assert.ok(row.back.startsWith(row.route+'/-1/'));
  const entrance=developmentEntrance(row.door);
  assert.equal(byDoor.get(row.door).city,row.city);
  assert.equal(formalDistrictAtScene(entrance.x,entrance.y,row.city),row.district);
  assert.ok(row.approachMs>=60000&&row.approachMs*36/1000>=row.gapMapUnits-1);
  assert.equal(row.completed,4);
  assert.equal(row.paidShifts,2);
  assert.equal(row.consumed,4);
 }
});

test('missing route or site leaves an explicit gap instead of reusing another city',()=>{
 const r=surveyedRouteFixture({routes:['0|1'],parcels:[...byDoor.values()].filter(p=>p.city!==0)});
 assert.deepEqual(r.samples,[]);
 assert.equal(r.missing.length,63);
 assert.equal(r.missing[0].reason,'no-mapped-food-parcel');
 assert.ok(r.missing.slice(1).every(m=>m.reason==='no-surveyed-stop-in-shop-district'));
 assert.equal(r.totals.wages,0);
});
