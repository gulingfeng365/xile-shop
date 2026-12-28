import test from 'node:test';
import assert from 'node:assert/strict';
import {feedDistrict} from './national-kitchen.mjs';
import {child,senior,employedFlag,workedFlag} from './national-roster.mjs';

const worker=employedFlag|workedFlag;
function sample(homes,overrides={}){
 const families=[0];
 for(const h of homes)families.push(families.at(-1)+h.length);
 const n=families.at(-1);
 const places=[{first:0,home:0,end:homes.length}];
 return {day:1,book:{families:Uint32Array.from(families),places},
  flags:Uint8Array.from(homes.flat()),pressure:new Uint8Array(n),
  cash:new Float64Array(homes.length).fill(100),pantry:new Uint8Array(homes.length),
  reports:[{name:'local'}],buyers:new Uint8Array(n),inventory:10,businessCash:0,...overrides};
}
function nextDay(x,result){
 x.day++;
 x.buyers.fill(0);
 for(let i=0;i<x.flags.length;i++)x.flags[i]&=15;
 Object.assign(x,result);
}

test('one adult shops for the family, split meals carry over without a second purchase',()=>{
 const d=sample([[child,worker]]);
 const result=feedDistrict(d);
 assert.deepEqual(result,{inventory:8,businessCash:36});
 assert.deepEqual([...d.buyers],[0,1]);
 assert.deepEqual([...d.flags],[child+16,worker+32]);
 assert.deepEqual([...d.pantry],[1]);
 assert.deepEqual(d.reports,[{name:'local',spent:36,bought:2,soldOut:0,unaffordable:0,unmet:0,
  fedPeople:2,hungry:0,cash:64,shoppers:1,portions:3,pantry:1,stockGap:0}]);
 nextDay(d,result);
 assert.deepEqual(feedDistrict(d),{inventory:7,businessCash:54});
 assert.equal(d.reports[0].portions,3);
 assert.equal(d.reports[0].shoppers,1);
 assert.equal(d.reports[0].pantry,0);
 assert.equal(d.reports[0].bought,1);
 d.pantry[0]=4;
 nextDay(d,result);
 assert.deepEqual(feedDistrict(d),result);
 assert.equal(d.reports[0].shoppers,0);
 assert.equal(d.pantry[0],1);
});

test('every pack uses the current shelf quote, including the cash, surplus and scarcity thresholds',()=>{
 for(const [inventory,businessCash,spent] of [[15,6201,30],[15,6200,33],[14,6201,33],[3,100,42],[2,100,48]]){
  const d=sample([[worker,senior]],{inventory,businessCash});
  assert.deepEqual(feedDistrict(d),{inventory:inventory-2,businessCash:businessCash+spent});
  assert.equal(d.reports[0].spent,spent);
  assert.equal(d.cash[0],100-spent);
  assert.equal(d.reports[0].shoppers,1);
 }
});

test('one wallet cannot buy or request the same pack twice, even with more than one dependent',()=>{
 const d=sample([[worker,senior,child,child]],{inventory:1});
 d.cash[0]=48;
 d.pressure.set([0,1,4,3]);
 assert.deepEqual(feedDistrict(d),{inventory:0,businessCash:24});
 assert.deepEqual([...d.flags],[worker,senior,child+16,child+16]);
 assert.deepEqual([...d.pressure],[1,2,0,0]);
 const r=d.reports[0];
 assert.deepEqual([r.soldOut,r.stockGap,r.unaffordable,r.unmet],[1,2,2,4]);
 assert.equal(r.hungry,2);
 assert.equal(d.cash[0],24);
});

test('first portions take precedence over extra servings throughout the district',()=>{
 const d=sample([[worker,worker],[senior,worker]],{inventory:2});
 feedDistrict(d);
 assert.deepEqual(Array.from(d.flags,n=>n>>4),[1,1,1,1]);
 assert.equal(d.reports[0].shoppers,2);
 assert.equal(d.reports[0].hungry,0);
 assert.equal(d.reports[0].unmet,4);
 assert.deepEqual([...d.buyers],[1,0,1,0]);
});

test('yesterday’s longest hunger wins, then locality and household turns break ties',()=>{
 const d=sample([[worker],[worker],[senior],[0]],{inventory:1});
 d.book.places=[{first:0,home:0,end:2},{first:2,home:2,end:4}];
 d.reports=[{},{}];
 d.pressure.set([0,3,6,1]);
 const selected=[];
 for(let day=1;day<=4;day++){
  d.inventory=1;
  const result=feedDistrict(d);
  selected.push(d.buyers.indexOf(1));
  assert.equal(d.reports[0].hungry+d.reports[1].hungry,3);
  nextDay(d,result);
 }
 assert.deepEqual(selected,[2,1,3,0]);
 d.pressure.fill(0);
 d.day=2;
 d.inventory=1;
 feedDistrict(d);
 assert.equal(d.buyers.indexOf(1),3);
});

test('children receive one portion, pressure saturates and a day without shopping leaves wallets untouched',()=>{
 const d=sample([[senior,child],[0]],{inventory:0});
 d.pantry[0]=1;
 d.cash.fill(0);
 d.pressure.set([1,4,255]);
 assert.deepEqual(feedDistrict(d),{inventory:0,businessCash:0});
 assert.deepEqual([...d.flags],[senior,child+16,0]);
 assert.deepEqual([...d.pressure],[2,0,255]);
 assert.equal(d.reports[0].soldOut,0);
 assert.equal(d.reports[0].unaffordable,4);
 assert.equal(d.reports[0].shoppers,0);
});

test('validate the entire partition before touching stocks, household balances or resident flags',()=>{
 for(const change of [
  d=>d.cash[1]=-1,d=>d.cash[1]=0.5,d=>d.inventory=-1,d=>d.businessCash=Number.MAX_SAFE_INTEGER,
  d=>d.book.places[0].end--,d=>d.flags[1]=child,d=>d.buyers[1]=1,d=>d.flags[1]+=16,
  d=>d.pressure=new Uint8Array(0),d=>d.pantry=new Uint8Array(0),d=>d.day=0
 ]){
  const d=sample([[worker],[senior]]);
  change(d);
  const before=structuredClone(d);
  assert.throws(()=>feedDistrict(d),/invalid national kitchen/);
  assert.deepEqual(d,before);
 }
});

test('daily rotation, pockets and kitchen leftovers reconcile through repeated shortages',()=>{
 const homes=Array.from({length:121},(_,h)=>[h%3===0?senior:worker,child,0,child].slice(0,1+h%4));
 const d=sample(homes);
 d.cash.fill(0);
 d.book.places=[{first:0,home:0,end:38},{first:d.book.families[38],home:38,end:121}];
 d.reports=[{},{}];
 const sum=k=>d.reports.reduce((s,r)=>s+r[k],0);
 const total=a=>a.reduce((s,x)=>s+x,0);
 const need=homes.flat().reduce((n,v)=>n+((v&child)?1:2),0);
 for(let day=1;day<=20;day++){
  for(let h=0;h<homes.length;h++)d.cash[h]+=(h*17+day*13)%38;
  d.inventory=(day*97)%240;
  const beforeCash=total(d.cash),beforeFood=total(d.pantry);
  const result=feedDistrict(d);
  assert.equal(total(d.cash)+result.businessCash,beforeCash+d.businessCash);
  assert.equal(sum('spent'),beforeCash-total(d.cash));
  assert.equal(sum('cash'),total(d.cash));
  assert.equal(result.inventory+sum('bought'),d.inventory);
  assert.equal(sum('portions')+sum('pantry'),beforeFood+2*sum('bought'));
  assert.equal(sum('pantry'),total(d.pantry));
  assert.equal(sum('portions')+sum('unmet'),need);
  assert.equal(sum('unaffordable')+sum('stockGap'),sum('unmet'));
  assert.equal(sum('fedPeople')+sum('hungry'),d.flags.length);
  assert.equal(sum('shoppers'),total(d.buyers));
  for(let h=0;h<homes.length;h++){
   const first=d.book.families[h],end=d.book.families[h+1];
   const meals=Array.from(d.flags.subarray(first,end),v=>v>>4);
   assert.ok(total(d.buyers.subarray(first,end))<=1);
   assert.ok(!meals.includes(2)||!meals.includes(0));
   assert.ok(d.cash[h]>=0);
   for(let i=first;i<end;i++)if(d.flags[i]&child){
    assert.equal(d.buyers[i],0);
    assert.ok((d.flags[i]>>4)<=1);
   }
  }
  nextDay(d,result);
 }
});
