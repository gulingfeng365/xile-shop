import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mealGaps} from './national-meal-gap.mjs';

const read=name=>JSON.parse(readFileSync(new URL('./national-coverage/'+name,import.meta.url),'utf8'));
test('a missed first and a missed top-up are two separate targets for one adult and only one for a minor',()=>{
 const b={families:Uint32Array.of(0,3,4)},s={
  report:{policy:'c38-local-day-v16',inventory:5,aidLimit:15,mealAid:15,population:4,households:2,hungry:2,unmet:5},
  flags:Uint8Array.of(1,4,18,28),events:Uint8Array.of(0,32,0,0),cash:Float64Array.of(0,7),
  receipts:{aid:Uint8Array.of(15,0),orders:Uint16Array.of(0,0)}};
 const a=mealGaps();a.add(b,s);
 assert.deepEqual(a.totals.ageActivity,{minor:1,retired:1,working:1,resting:2,otherAdult:0});
 assert.equal(a.totals.coverage.first,2);assert.equal(a.totals.coverage.second,3);
 assert.equal(a.totals.cash.zero.households,1);
 s.report.unmet=3;assert.throws(()=>mealGaps().add(b,s),/meal-gap-total/);
 s.report.unmet=5;s.cash[0]=1;assert.throws(()=>mealGaps().add(b,s),/meal-gap-aid/);
});

test('snapshot matches closing district heads; every independent breakdown reconciles',()=>{
 const r=read('v16-gap-30.json'),close=read('v16-month-30.json');
 assert.equal(r.headsSha256,close.headsSha256);
 assert.equal(r.coverage.households,close.national.households);
 assert.equal(r.coverage.people,close.national.people);
 assert.equal(r.coverage.first,0);assert.equal(r.coverage.second,566253);
 assert.equal(Object.values(r.ageActivity).reduce((a,n)=>a+n,0),r.coverage.first+r.coverage.second);
 for(const k of ['cash','receiving','channel','districtBudget','districtStock','paidShifts','family']){
  const rows=Object.values(r[k]);
  for(const [name,n] of Object.entries(r.affected))assert.equal(rows.reduce((s,row)=>s+row[name],0),n,k+' '+name);
 }
 assert.equal(r.affected.second,r.districtBudget.depleted.second);
 assert.equal(r.affected.second,r.districtStock.inStock.second);
 assert.equal(r.cash.sevenToFourteen.households,90151);
 assert.equal(r.ageActivity.minor,0);
});
