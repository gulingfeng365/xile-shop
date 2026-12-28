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
  fedPeople:2,hungry:0,cash:64,shoppers:1,portions:3,pantry:1,stockGap:0,sharedPortions:0,donorHomes:0,giftPacks:0}]);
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

test('sharing is opt-in and only the volunteer pays for a gift at the new shelf quote',()=>{
 const d=sample([[worker],[senior],[worker]],{inventory:3});
 d.cash.set([66,0,0]);
 const plain=structuredClone(d);
 feedDistrict(plain);
 assert.equal(plain.reports[0].hungry,2);
 assert.equal(plain.reports[0].giftPacks,0);
 assert.deepEqual([...plain.cash],[48,0,0]);
 d.sharing=true;
 const result=feedDistrict(d);
 const r=d.reports[0];
 assert.deepEqual(result,{inventory:1,businessCash:42});
 assert.deepEqual([...d.cash],[24,0,0]);
 assert.deepEqual([...d.buyers],[1,0,0]);
 assert.deepEqual([...d.flags],[worker+32,senior+16,worker+16]);
 assert.deepEqual([r.bought,r.shoppers,r.giftPacks,r.donorHomes,r.sharedPortions],[2,1,1,1,2]);
 assert.deepEqual([r.hungry,r.unmet,r.unaffordable,r.stockGap],[0,2,2,0]);
});

test('hold tomorrow’s meal reserve and do not force a well-funded non-volunteer to pay',()=>{
 for(const day of [1,7,24]){
  // The first adult volunteers but cannot meet the reserve. The second
  // has both spare money and spare food but a different stable preference.
  const d=sample([[senior],[worker],[0]],{day,sharing:true,inventory:2});
  d.cash.set([47,200,0]);
  d.pantry.set([2,3,0]);
  const result=feedDistrict(d);
  assert.deepEqual(result,{inventory:2,businessCash:0});
  assert.deepEqual([...d.cash],[47,200,0]);
  assert.deepEqual([...d.pantry],[0,1,0]);
  assert.equal(d.reports[0].hungry,1);
  assert.equal(d.reports[0].donorHomes,0);
 }
});

test('existing servings go first to the longest unfed local residents still waiting after pantry use',()=>{
 const d=sample([[senior],[worker,child],[worker],[senior]],{sharing:true,inventory:0});
 d.cash.fill(0);
 d.pantry.set([3,1,0,0]);
 d.pressure.set([0,9,2,5,4]);
 feedDistrict(d);
 assert.deepEqual([...d.flags],[senior+32,worker+16,child,worker+16,senior]);
 assert.deepEqual([...d.pressure],[0,0,3,0,5]);
 const r=d.reports[0];
 assert.deepEqual([r.sharedPortions,r.donorHomes,r.giftPacks,r.bought,r.hungry],[1,1,0,0,2]);
 assert.equal(r.portions,4);
});

test('use leftovers before buying, count a donor once and keep unused half of an extra pack',()=>{
 const d=sample([[worker],[worker,child]],{sharing:true});
 d.cash.set([60,0]);
 d.pantry[0]=3;
 const result=feedDistrict(d);
 assert.deepEqual(result,{inventory:9,businessCash:18});
 assert.deepEqual([...d.cash],[42,0]);
 assert.deepEqual([...d.pantry],[1,0]);
 assert.deepEqual([...d.buyers],[1,0,0]);
 const r=d.reports[0];
 assert.deepEqual([r.sharedPortions,r.donorHomes,r.giftPacks,r.portions,r.unmet],[2,1,1,4,1]);
 assert.equal(r.portions+r.pantry,3+2*r.bought);
 nextDay(d,result);
 d.pantry[0]=4;
 const second=feedDistrict(d);
 assert.deepEqual(second,result);
 assert.equal(d.reports[0].sharedPortions,2);
 assert.equal(d.reports[0].giftPacks,0);
});

test('no sharing across localities, no spending for a second serving while everyone has eaten',()=>{
 const d=sample([[worker],[senior],[worker]],{sharing:true});
 d.book.places=[{first:0,home:0,end:2},{first:2,home:2,end:3}];
 d.reports=[{},{}];
 d.cash.set([500,0,0]);
 d.pantry.set([3,1,0]);
 const result=feedDistrict(d);
 assert.deepEqual(result,{inventory:10,businessCash:0});
 assert.deepEqual([...d.pantry],[1,0,0]);
 assert.deepEqual([...d.cash],[500,0,0]);
 assert.deepEqual(d.reports.map(r=>r.donorHomes),[0,0]);
 assert.deepEqual(d.reports.map(r=>r.hungry),[0,1]);
});

test('multi-day local gifts conserve food and funds and never debit a receiving household',()=>{
 const total=a=>a.reduce((s,x)=>s+x,0);
 const d=sample(Array.from({length:121},()=>[worker]),{sharing:true});
 d.cash.fill(0);
 let gifts=0;
 for(let day=1;day<=30;day++){
  for(let h=0;h<d.cash.length;h+=2)d.cash[h]+=50;
  d.inventory=(day*37)%150;
  const oldCash=total(d.cash),oldFood=total(d.pantry);
  const result=feedDistrict(d),r=d.reports[0];
  gifts+=r.giftPacks;
  assert.equal(result.businessCash+total(d.cash),d.businessCash+oldCash);
  assert.equal(total(d.pantry)+r.portions,oldFood+2*r.bought);
  assert.equal(result.inventory+r.bought,d.inventory);
  assert.equal(r.unaffordable+r.stockGap,r.unmet);
  assert.equal(r.portions+r.unmet,2*d.flags.length);
  assert.equal(total(d.buyers),r.shoppers);
  assert.ok(r.giftPacks<=r.donorHomes&&r.donorHomes<=r.sharedPortions);
  assert.ok(r.sharedPortions<=r.portions&&r.giftPacks<=r.bought);
  for(let h=1;h<d.cash.length;h+=2){
   assert.equal(d.cash[h],0);
   assert.equal(d.buyers[h],0);
   assert.equal(d.pantry[h],0);
  }
  nextDay(d,result);
 }
 assert.ok(gifts>0);
});

function tracked(homes,overrides={}){
 const n=homes.length;
 const receipts={packs:new Uint8Array(n),spent:new Uint8Array(n),shared:new Int8Array(n),joint:new Int32Array(n)};
 return sample(homes,{sharing:true,receipts,...overrides});
}

test('a voluntary gift fills two empty plates before a second dinner can exhaust the shop',()=>{
 const d=tracked([[worker],[worker,worker],[senior],[0]],{inventory:3});
 d.cash.set([66,100,0,0]);
 const without=structuredClone(d);
 without.sharing=false;
 const control=feedDistrict(without),result=feedDistrict(d);
 assert.deepEqual(result,{inventory:0,businessCash:66});
 assert.deepEqual(result,control);
 assert.equal(without.reports[0].hungry,2);
 const r=d.reports[0];
 assert.deepEqual([r.hungry,r.fedPeople,r.sharedPortions,r.giftPacks,r.donorHomes,r.shoppers],[0,5,2,1,1,2]);
 assert.deepEqual([r.soldOut,r.stockGap,r.unaffordable,r.unmet],[1,2,2,4]);
 assert.deepEqual([...d.receipts.shared],[-2,0,1,1]);
 assert.deepEqual([...d.receipts.spent],[42,24,0,0]);
 assert.deepEqual([...d.cash],[24,76,0,0]);
 assert.deepEqual(Array.from(d.flags,v=>v>>4),[2,1,1,1,1]);
});

test('the two passes share one daily donor limit while newly covered families may join later',()=>{
 // Adults 0 and 5 volunteer. The second household with money must cover
 // its own second servings before it can buy its single extra pack.
 const d=tracked([[worker],[senior,child,child,child],[worker,worker]]);
 d.cash.set([200,0,200]);
 d.pressure.set([0,1,6,3,8,0,0]);
 const close=feedDistrict(d);
 assert.deepEqual(close,{inventory:5,businessCash:90});
 assert.deepEqual([...d.receipts.packs],[2,0,3]);
 assert.deepEqual([...d.receipts.spent],[36,0,54]);
 assert.deepEqual([...d.receipts.shared],[-2,4,-2]);
 assert.deepEqual([...d.buyers],[1,0,0,0,0,1,0]);
 const r=d.reports[0];
 assert.deepEqual([r.hungry,r.donorHomes,r.sharedPortions,r.giftPacks,r.shoppers],[0,2,4,2,2]);
 assert.equal(r.portions+r.pantry,2*r.bought);
 assert.equal(r.cash+close.businessCash,400);
});

test('a donor cannot buy again in the second pass when there are still hungry neighbours',()=>{
 const d=tracked([[child,child,worker],[senior,child,child]]);
 d.cash.set([300,0]);
 d.pressure.set([0,0,0,1,6,4]);
 feedDistrict(d);
 assert.deepEqual([...d.buyers],[0,0,1,0,0,0]);
 assert.deepEqual([...d.receipts.packs],[3,0]);
 assert.deepEqual([...d.receipts.shared],[-2,2]);
 assert.deepEqual([...d.pressure],[0,0,0,2,0,0]);
 const r=d.reports[0];
 assert.deepEqual([r.hungry,r.sharedPortions,r.giftPacks,r.donorHomes],[1,2,1,1]);
});

test('a self-funded joint purchase takes the last pack before any volunteer',()=>{
 const d=tracked([[worker],[0],[senior],[senior]],{inventory:2});
 d.cash.set([100,12,12,0]);
 d.pressure[3]=9;
 const close=feedDistrict(d),r=d.reports[0];
 assert.deepEqual(close,{inventory:0,businessCash:48});
 assert.deepEqual([...d.cash],[76,0,0,0]);
 assert.deepEqual([...d.buyers],[1,1,1,0]);
 assert.deepEqual([r.jointPacks,r.sharedPortions,r.giftPacks,r.hungry],[1,0,0,1]);
});

test('a gift cannot be counted as a second meal after the till crosses the discount threshold',()=>{
 const d=tracked([[worker],[senior],[senior]],{inventory:20,businessCash:6181});
 d.cash.set([100,15,0]);
 const result=feedDistrict(d);
 assert.deepEqual(result,{inventory:18,businessCash:6217});
 assert.deepEqual([...d.cash],[64,15,0]);
 assert.deepEqual([...d.receipts.shared],[-2,1,1]);
 assert.deepEqual(Array.from(d.flags,v=>v>>4),[2,1,1]);
 assert.deepEqual([...d.buyers],[1,0,0]);
});

test('equal hunger reaches large and small settlements proportionally on a finite shared shelf',()=>{
 for(let day=1;day<=12;day++){
  const d=sample(Array.from({length:128},()=>[worker]),{day,inventory:32});
  d.book.places=[{first:0,home:0,end:96},{first:96,home:96,end:128}];
  d.reports=[{},{}];const out=feedDistrict(d);
  assert.equal(out.inventory,0);
  assert.deepEqual(d.reports.map(r=>r.fedPeople),[24,8]);
  assert.equal(out.businessCash+d.reports[0].cash+d.reports[1].cash,12800);
  assert.equal(d.reports[0].portions+d.reports[1].portions,64);
 }
});
test('longer hunger wins across settlement rounds, even at the very end of a large queue',()=>{
 const d=sample(Array.from({length:128},()=>[worker]),{inventory:1});
 d.book.places=[{first:0,home:0,end:96},{first:96,home:96,end:128}];
 d.reports=[{},{}];d.pressure[127]=9;
 const out=feedDistrict(d);assert.equal(out.inventory,0);
 assert.equal(d.buyers[127],1);assert.equal(d.pressure[127],0);
 assert.deepEqual(d.reports.map(r=>r.fedPeople),[0,1]);
});
