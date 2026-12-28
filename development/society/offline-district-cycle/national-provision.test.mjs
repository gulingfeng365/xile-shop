import test from 'node:test';
import assert from 'node:assert/strict';
import {applyProvision} from './national-provision.mjs';
import {feedDistrict} from './national-kitchen.mjs';
import {employedFlag,workedFlag,senior} from './national-roster.mjs';

const working=employedFlag|workedFlag;
const total=a=>a.reduce((x,y)=>x+y,0);
function fixture(){
 // Two retail employees at one firm, plus a mill, logistics, farm and
 // clinic. One senior and one jobseeker in the second settlement.
 return {
  day:2,produced:16,
  book:{
   units:5,unit:[0,0,1,2,3,4],sector:[6,6,7,8,10,4],role:[0,0,0,0,0,0],sites:[0,0,0,0,1,1],
   unitSector:[6,7,8,10,4],seats:[2,1,1,1,1],
   families:Uint32Array.from([0,1,2,3,4,5,6,7,8]),
   places:[{home:0,end:4,first:0},{home:4,end:8,first:4}]
  },
  careers:{funds:new Float64Array(5).fill(200),holders:Uint32Array.from([1,2,3,4,5,6]),
   payroll:Uint32Array.from([24,12,12,12,12])},
  flags:Uint8Array.from([working,working,working,working,working,working,senior,0]),
  pressure:new Uint8Array(8),events:new Uint8Array(8),
  cash:Float64Array.from([200,200,200,200,200,200,0,1]),pantry:new Uint8Array(8),
  taxByUnit:new Uint32Array(5),benefits:new Uint16Array(8),reports:[{},{}]
 };
}

test('only completed production funds the poorest households and the payment source stays traceable',()=>{
 const d=fixture(),before=structuredClone(d),result=applyProvision(d);
 assert.deepEqual(result,{productionTax:10,residentReturn:10,relievedHomes:2,taxByUnit:d.taxByUnit});
 assert.deepEqual([...d.taxByUnit],[10,0,0,0,0]);
 assert.deepEqual([...d.benefits],[0,0,0,0,0,0,6,4]);
 assert.deepEqual(d.reports,[{productionTax:10,residentReturn:0,relievedHomes:0},
  {productionTax:0,residentReturn:10,relievedHomes:2}]);
 assert.equal(total(before.careers.funds)+total(before.cash),total(d.careers.funds)+total(d.cash));
 for(let u=0;u<d.book.units;u++)assert.equal(d.careers.funds[u]+d.taxByUnit[u],before.careers.funds[u]);
 for(let h=0;h<d.cash.length;h++)assert.equal(before.cash[h]+d.benefits[h],d.cash[h]);
 assert.deepEqual(d.careers.payroll,before.careers.payroll);
 assert.deepEqual(d.pantry,before.pantry);
 assert.deepEqual(d.careers.holders,before.careers.holders);
 assert.deepEqual(d.flags,before.flags);
 const after=structuredClone(d);
 assert.throws(()=>applyProvision(d),/provision/);
 assert.deepEqual(d,after);
});

test('same-unit overlapping shifts count once, second periods count only when occupied and paid',()=>{
 for(const second of [0,1,2]){
  const d=fixture();
  for(let i=0;i<second;i++){
   d.events[i]|=16;
   d.careers.payroll[0]+=12;
  }
  assert.equal(applyProvision(d).productionTax,second?12:10);
 }
 const d=fixture();
 d.flags[5]=employedFlag;
 d.careers.payroll[4]=0;
 assert.equal(applyProvision(d).productionTax,8);
});

test('reserve the full next-day double payroll, ignore carried stock and never collect unmatched taxes',()=>{
 for(const [funds,produced,expected] of [[81,16,0],[86,16,6],[200,0,0],[200,1,0],[200,2,2],[200,5,4]]){
  const d=fixture();
  d.careers.funds[0]=funds;
  d.produced=produced;
  assert.equal(applyProvision(d).residentReturn,expected);
  assert.ok(d.careers.funds[0]>=80);
  assert.equal(d.careers.funds[0],funds-expected);
 }
 const d=fixture();
 d.cash.fill(200);
 assert.equal(applyProvision(d).productionTax,0);
 d.cash[7]=199;
 assert.equal(applyProvision(d).productionTax,2);
 assert.equal(d.cash[7],201);
});

test('when equally poor, continuous hunger takes priority over a stocked pantry',()=>{
 for(const servings of [0,1]){
  const d=fixture();
  d.produced=2;
  d.cash[7]=0;
  d.pressure[6]=3;
  d.pressure[7]=9;
  d.pantry[7]=servings;
  applyProvision(d);
  assert.equal(d.benefits[7-servings],2);
  assert.equal(total(d.benefits),2);
 }
});

test('the return changes the household budget, checkout still consumes real stock at the shelf price',()=>{
 const d=fixture();
 d.cash[6]=14;
 d.cash[7]=200;
 d.pantry.fill(2,0,6);
 d.pantry[7]=2;
 d.produced=2;
 applyProvision(d);
 assert.equal(d.cash[6],16);
 const buyers=new Uint8Array(8);
 const result=feedDistrict({...d,buyers,inventory:14,businessCash:6201});
 assert.equal(result.inventory,13);
 assert.equal(result.businessCash,6216);
 assert.equal(d.cash[6],1);
 assert.equal(d.flags[6]>>4,2);
 assert.equal(d.reports[1].residentReturn,2);
 assert.equal(d.reports[1].spent,15);
});

test('stale vectors, inflated production, duplicate occupants and incomplete payroll fail before mutation',()=>{
 for(const change of [
  d=>d.benefits[1]=1,d=>d.taxByUnit[0]=2,d=>d.careers.payroll[0]++,
  d=>d.events[3]=16,d=>d.events[0]=128,d=>d.flags[7]=working,d=>d.flags[0]|=senior,
  d=>d.careers.holders[1]=1,d=>d.careers.funds[4]=-1,d=>d.cash[7]=0.5,
  d=>d.book.sites[3]=4,d=>d.book.sites[0]=-1,d=>d.book.seats[0]=1,d=>d.produced=17,d=>d.produced=-1
 ]){
  const d=fixture();
  change(d);
  const before=structuredClone(d);
  assert.throws(()=>applyProvision(d),/provision/);
  assert.deepEqual(d,before);
 }
});

test('a multi-site retailer shares one reserve while tax follows the duty sites',()=>{
 const d=fixture();
 d.book.sites[1]=1;
 const result=applyProvision(d);
 assert.deepEqual(d.reports.map(r=>r.productionTax),[4,6]);
 assert.equal(result.taxByUnit[0],10);
 assert.equal(d.careers.funds[0],190);
});

test('a funded checkout cover earns one wage but produces no retail batches',()=>{
 const f=fixture();
 f.book.role[1]=1;
 f.events[1]=32;
 f.flags[1]=employedFlag;
 f.flags[7]=workedFlag;
 f.careers.relief=Uint32Array.of(0,8,0,0,0,0);
 f.book.units++;
 f.book.unit[1]=5;
 f.book.seats[0]=1;
 f.book.seats.push(1);
 f.book.unitSector.push(6);
 f.careers.payroll=Uint32Array.of(12,12,12,12,12,14);
 f.careers.funds=new Float64Array(6).fill(200);
 f.taxByUnit=new Uint32Array(6);
 f.retailSupport=1;
 assert.throws(()=>applyProvision(f),/provision/);
 f.produced=12;
 assert.equal(applyProvision(f).productionTax,10);
 assert.deepEqual([...f.taxByUnit],[10,0,0,0,0,0]);
});
