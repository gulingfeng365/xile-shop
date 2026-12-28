import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {rentalStress,validateRent} from '../src/quarter-housing.mjs';
import {distribution} from '../src/paid-households.mjs';
const read=name=>JSON.parse(gunzipSync(readFileSync(new URL('../evidence/'+name+'.json.gz',import.meta.url))));
const sample=read('housing-quarter'),bank=read('payroll-quarter');

test('only the original opening is available once, late wages do not pay a past rent on time',()=>{
 const stress=rentalStress();
 const month=i=>({receipt:{month:i,population:3,formal:false},cities:['a','b'],
   homes:{city:[0,1],size:[1,2],working:[1,1],older:[0,0],kids:[0,1],young:[0,1]}});
 const first=stress.begin(month(1));
 assert.throws(()=>stress.begin(month(1)));
 assert.throws(()=>first.finish());
 first.inspect(0,30,20,50,0,0,60,40,60);
 first.inspect(1,100,30,120,0,10,200,40,60);
 const one=first.finish();
 assert.equal(one.total.beforePayGap,70);
 assert.equal(one.total.afterPayGap,20);
 assert.equal(one.total.noRentGap,0);
 assert.deepEqual(one.cumulativeIncome,distribution([50,100,100]));
 assert.throws(()=>first.finish());
 assert.throws(()=>stress.begin(month(3)));
 assert.throws(()=>stress.begin({...month(2),cities:['b','a']}));
 const second=stress.begin(month(2));
 second.inspect(0,60,40,200,0,0,220,40,60);
 second.inspect(1,200,30,0,0,0,170,40,60);
 const two=second.finish();
 assert.equal(two.total.beforePayGap,120);
 assert.equal(two.total.priorOrCurrentShort,1);
 assert.equal(two.total.incomeShort,1);
 assert.equal(two.total.afterPayShort,0);
 assert.deepEqual(two.cumulativeIncome,distribution([250,100,100]));
 assert.throws(()=>second.inspect(0,60,40,200,0,0,220,40,60));
});

test('invalid or duplicated family inputs fail without producing a report',()=>{
 const data={cities:['a'],homes:{city:[0],size:[1],kids:[0],working:[1],young:[0],older:[0]},
   receipt:{month:1,formal:false,population:1}};
 for(const args of [[0,10,11,10,0,0,9,5,8],[0,10,5,10,0,0,12,5,8],
   [0,10,5,10,0,0,15,5,-1],[0,10,5,10,0,0,15,5,0],[1,10,5,10,0,0,15,5,5]]){
   const r=rentalStress().begin(data);
   assert.throws(()=>r.inspect(...args));
   assert.throws(()=>r.finish());
 }
 assert.throws(()=>rentalStress().begin({...data,receipt:{...data.receipt,formal:true}}));
});

test('three national home budgets agree with the confirmed deposits in every city',()=>{
 assert.equal(sample.formal,false);assert.equal(sample.pin,bank.pin);assert.equal(sample.unit,bank.unit);
 assert.equal(sample.kind,'all-renter-budget-sensitivity');
 assert.equal(sample.results.length,3);
 for(const [i,r] of sample.results.entries()){
   const h=bank.runs[0].months[i].homes;
   const q=validateRent(r,h,sample.results[i-1]);
   assert.equal(r.receipt,bank.posts[i].digest);
   assert.equal(q.homes,13227834);assert.equal(q.children,5823567);assert.equal(q.noRentShort,0);
   assert.equal(q.afterPayShort,[10920,151487,452887][i]);
   assert.equal(q.beforePayShort,[781448,823678,1085818][i]);
   assert.equal(r.low.shared+r.low.alone,r.low.under100);
   assert.equal(r.low.paid+r.low.retired+r.low.otherAdult,r.low.under100);
   assert.ok(r.low.under100<=r.low.under1000&&r.low.under1000<=bank.posts[i].total.adults);
   assert.ok(r.low.without100AtHome<=r.low.under100&&r.low.rest<=r.low.under100);
   assert.equal(r.low.under100,[0,0,8763][i]);
 }
 const r=sample.results[2];
 assert.equal(r.low.otherAdult,8763);assert.equal(r.low.rest,0);assert.equal(r.low.alone,0);
 assert.equal(r.low.without100AtHome,0);
 assert.equal(r.total.afterPayGap,61479903220);
 assert.equal(r.cities.find(c=>c.id==='YD-XL-XLC').afterPayShort,151199);
 assert.ok(Math.abs(r.cumulativeIncome.gini-.2376604451768634)<1e-10);
 assert.notEqual(r.cumulativeIncome.gini,bank.runs[0].months.reduce((s,m)=>s+m.homes.income.gini/3,0));
 assert.doesNotMatch(JSON.stringify(sample),/"(actor|deposit|account|address|user_id|members|records|slots|flags)":/);
});

test('missing receipts, changed coverage or mismatched cumulative counts are rejected',()=>{
 const h=bank.runs[0].months[1].homes;
 for(const change of [r=>r.total.income--,r=>r.total.beforePayGap=0,r=>r.cities.pop(),
    r=>r.cities[0].id=r.cities[1].id,r=>r.cities[0].rent=0,r=>r.cumulativeIncome.people--,
    r=>r.cities[1].priorOrCurrentShort=0,r=>r.cumulativeIncome.gini=NaN,r=>r.month=1]){
   const r=structuredClone(sample.results[1]);change(r);
   assert.throws(()=>validateRent(r,h,sample.results[0]));
 }
});
