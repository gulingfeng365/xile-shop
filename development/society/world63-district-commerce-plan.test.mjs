import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readIncomeAggregate} from './world63-c38-income-read-runtime.mjs';
import {planDistrictCommerce,DEFAULT_COMMERCE_SCENARIO} from './world63-district-commerce-plan.mjs';
const data=await readIncomeAggregate(await readFile(new URL('./world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8'));
test('pinned nationwide income data feeds every distinct district and city, population never double counted',()=>{
 const result=planDistrictCommerce(data);
 assert.equal(result.districts.length,296);assert.equal(result.cities.length,63);
 assert.equal(new Set(result.districts.map(r=>r.district)).size,296);
 assert.equal(result.total.people,25000000);assert.equal(result.total.meals,75000000);
 assert.equal(result.cities.reduce((s,r)=>s+r.total.people,0),result.total.people);
 assert.equal(result.total.grocery+result.total.prepared,result.total.meals);
 assert.equal(result.total.warehouse,result.total.meals*3);
 assert.equal(result.writes,0);assert.equal(result.formalChange,false);
 for(const district of result.districts){
  assert.equal(district.actualCapacity,null);assert.equal(district.actualShortfall,null);
  assert.equal(district.urban.people+district.rural.people,district.total.people);
  assert.equal(district.total.grocery+district.total.prepared,district.total.meals);
  assert.ok(district.targetNodes.processing*DEFAULT_COMMERCE_SCENARIO.processingPerNodeDay>=district.total.meals);
  assert.ok(district.targetNodes.warehouse*DEFAULT_COMMERCE_SCENARIO.warehousePerNode>=district.total.warehouse);
 }
});
test('explicit scenario switches channel without altering nutrition or resident source',()=>{
 const raw=JSON.stringify(data);
 const run=bps=>planDistrictCommerce(data,{scenario:{...DEFAULT_COMMERCE_SCENARIO,preparedMealBps:Array(6).fill(bps)}});
 const low=run(0),high=run(10000);
 assert.equal(low.total.prepared,0);assert.equal(high.total.grocery,0);
 assert.equal(low.total.grocery,high.total.prepared);
 assert.equal(low.total.meals,high.total.meals);
 assert.equal(JSON.stringify(data),raw);
});
test('invalid scenario, corrupted district group, duplicate district and missing areas rejected',()=>{
 assert.throws(()=>planDistrictCommerce(data,{scenario:{...DEFAULT_COMMERCE_SCENARIO,reserveDays:0}}),/scenario/);
 const bad=structuredClone(data);bad.districts[0].urban.groups[0].people++;
 assert.throws(()=>planDistrictCommerce(bad),/aggregate|mismatch/);
 const shifted=structuredClone(data);shifted.districts[0].all.groups[0].people++;shifted.districts[0].all.groups[1].people--;
 assert.throws(()=>planDistrictCommerce(shifted),/mismatch/);
 const dupe=structuredClone(data);dupe.districts[1].district=dupe.districts[0].district;
 assert.throws(()=>planDistrictCommerce(dupe),/district/);
});
