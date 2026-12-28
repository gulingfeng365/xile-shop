import test from 'node:test';
import assert from 'node:assert/strict';
import {assignRelief,resting} from './national-relief.mjs';
import {child,senior,employedFlag} from './national-roster.mjs';
import {industries} from '../../../site/city2d-jobs.js';

// Local IDs 4 and 11 rest on day two. IDs 0 and 2 can bid for the
// same 16-coin post. ID 12 lives in a different settlement.
function fixture(seats=1){
 const n=13,day=2,origin=1,sector=6,role=2;
 const pay=industries[sector].jobs[role].pay;
 const trips=[];
 const book={capacity:seats,places:[{home:0,end:12},{home:12,end:13}],
  families:Uint32Array.from({length:n+1},(_,i)=>i),flags:new Uint8Array(n),
  sites:new Uint16Array(seats),fixed:new Uint8Array(seats),unit:new Uint32Array(seats),
  sector:new Uint8Array(seats).fill(sector),role:new Uint8Array(seats).fill(role),
  commute:{plan(...args){trips.push(args);return {reachable:true}}}};
 const careers={holders:Uint32Array.of(5,12).slice(0,seats),experience:new Uint8Array(n),
  funds:Float64Array.of(seats*pay),payroll:new Uint32Array(1)};
 const assignment=new Int32Array(n).fill(-1),events=new Uint8Array(n).fill(7);
 for(const i of [0,2,12])events[i]=0;
 for(const [r,id] of careers.holders.entries()){
  assignment[id-1]=r;
  book.flags[id-1]=employedFlag;
  events[id-1]=0;
 }
 const prior={bought:0,soldOut:24,sent:0,inventory:0,produced:0,
  tasks:industries.map(s=>s.jobs.map(()=>0))};
 const pressure=new Uint8Array(n),cash=new Float64Array(n).fill(50);
 pressure[2]=7;
 pressure[12]=9;
 return {day,origin,book,careers,prior,assignment,events,commitment:Uint32Array.of(seats*pay),
  cash,pressure,trips};
}

test('cover uses the resting holder’s cohort and leaves appointments, wallets and payroll untouched',()=>{
 const f=fixture(),{careers,assignment,trips,events}=f;
 const before=structuredClone({careers,cash:f.cash,events,commitment:f.commitment});
 assert.equal(assignRelief(f),1);
 assert.deepEqual(careers.relief,Uint32Array.of(3));
 assert.deepEqual(trips,[[0,6,0,4%4,0]]);
 assert.equal(assignment[4],0);
 assert.equal(assignment[2],0);
 assert.equal(assignment[0],-1);
 assert.equal(assignment[12],-1);
 const {relief,...retained}=careers;
 assert.deepEqual({careers:retained,cash:f.cash,events,commitment:f.commitment},before);
 assert.ok(resting(f.origin,4,f.day)&&!resting(f.origin,2,f.day));
 // The following morning moveCareers rebuilds the assignment vector
 // from holders. No borrowed appointment may survive in either vector.
 const next=fixture();
 next.careers=careers;
 next.day++;
 assert.equal(assignRelief(next),0);
 assert.deepEqual(careers.holders,Uint32Array.of(5));
 assert.deepEqual(careers.relief,Uint32Array.of(0));
 assert.equal(next.assignment[2],-1);
 assert.deepEqual(relief,Uint32Array.of(3));
});

test('no replacement for absent demand, spare capacity, protected positions or unavailable staff',()=>{
 const cases={
  'no previous orders':f=>{f.prior=null},
  'opening day':f=>{f.day=1;f.origin=2},
  'stock covers orders':f=>{f.prior.inventory=24},
  'output covers orders':f=>{f.prior.produced=24},
  'retail has enough shifts':f=>{f.prior.tasks[6][2]=2},
  'not a food sector':f=>{f.book.sector[0]=9},
  'fixed post':f=>{f.book.fixed[0]=1},
  'vacancy':f=>{f.careers.holders[0]=0;f.assignment[4]=-1},
  'holder present':f=>{f.day=3},
  'holder just hired':f=>{f.events[4]=1},
  'insufficient first-shift reserve':f=>{f.careers.funds[0]--},
  'inaccessible workplace':f=>{f.book.commute.plan=()=>({reachable:false})},
  'minor or retiree':f=>{f.book.flags[0]=child;f.book.flags[2]=senior},
  'studying or inactive':f=>{f.events[0]=6;f.events[2]=7},
  'training or separated':f=>{f.events[0]=5;f.events[2]=4},
  'seeker also resting':f=>{f.events[0]=f.events[2]=7;f.events[11]=0},
  'insufficient experience':f=>{f.book.role[0]=4;f.careers.funds[0]=f.commitment[0]=20},
  'no local candidates':f=>{f.events[0]=f.events[2]=7}
 };
 for(const [label,change] of Object.entries(cases)){
  const f=fixture();
  change(f);
  const holders=f.careers.holders.slice(),assignments=f.assignment.slice();
  assert.equal(assignRelief(f),0,label);
  assert.deepEqual(f.careers.relief,Uint32Array.of(0),label);
  assert.deepEqual(f.careers.holders,holders,label);
  assert.deepEqual(f.assignment,assignments,label);
 }
});

test('limit covers by orders, funded shifts and distinct local workers',()=>{
 const f=fixture(2);
 f.prior.soldOut=12;
 assert.equal(assignRelief(f),1);
 assert.deepEqual([...f.careers.relief].filter(Boolean),[3]);
 const single=fixture(2);
 single.events[0]=6;
 assert.equal(assignRelief(single),1);
 assert.equal(single.careers.relief.filter(x=>x===3).length,1);
 const two=fixture(2);
 two.prior.soldOut=12;
 two.prior.sent=12;
 assert.equal(assignRelief(two),2);
 assert.deepEqual(two.careers.relief.slice().sort(),Uint32Array.of(1,3));
 assert.notEqual(two.assignment[0],two.assignment[2]);
 assert.deepEqual(two.careers.holders,Uint32Array.of(5,12));
 assert.deepEqual(two.trips.map(t=>t[3]).sort(),[0,3]);
 const insolvent=fixture(2);
 insolvent.careers.funds[0]--;
 assert.equal(assignRelief(insolvent),0);
});

test('an employee on duty elsewhere cannot take another wage or be displaced',()=>{
 const f=fixture(2);
 f.careers.holders[1]=3;
 f.assignment[2]=1;
 f.assignment[11]=-1;
 f.events[11]=7;
 f.book.flags[2]=employedFlag;
 f.book.flags[11]=0;
 assert.equal(assignRelief(f),1);
 assert.deepEqual(f.careers.holders,Uint32Array.of(5,3));
 assert.deepEqual(f.careers.relief,Uint32Array.of(1,0));
 assert.equal(f.assignment[2],1);
});

test('retail, manufacturing, logistics and agriculture each stop at their own throughput',()=>{
 for(const [sector,rate] of [[6,12],[7,16],[8,32],[10,24]]){
  const f=fixture();
  f.book.sector[0]=sector;
  f.prior.soldOut=rate;
  f.prior.tasks[sector][1]=1;
  assert.equal(assignRelief(f),0);
  f.prior.soldOut++;
  assert.equal(assignRelief(f),1);
  assert.equal(f.careers.relief[0],3);
 }
});

test('priority is household hunger, then available cash, with no out-of-area substitution',()=>{
 for(const [daysA,daysB,cashA,cashB,expected] of [[1,7,0,50,3],[0,1,0,50,3],[0,0,0,50,1],[0,0,50,0,3]]){
  const f=fixture();
  f.pressure[0]=daysA;f.pressure[2]=daysB;f.cash[0]=cashA;f.cash[2]=cashB;
  assert.equal(assignRelief(f),1);
  assert.equal(f.careers.relief[0],expected);
 }
 // A child who missed meals raises the priority of their household.
 const f=fixture();
 f.book.families=f.book.families.filter(i=>i!==3);
 f.book.places=[{home:0,end:11},{home:11,end:12}];
 f.book.flags[3]=child;
 f.cash=f.cash.slice(1);
 f.pressure[0]=1;f.pressure[2]=0;f.pressure[3]=7;
 assert.equal(assignRelief(f),1);
 assert.equal(f.careers.relief[0],3);
});

function checkoutFixture(n=1){
 const f=fixture(n);
 Object.assign(f.prior,{bought:24,soldOut:0,inventory:12,produced:24,shoppers:24,jointPacks:0,
  places:[{bought:24,shoppers:24,jointPacks:0},{bought:0,shoppers:0,jointPacks:0}]});
 f.book.seats=[n];
 f.careers.revenue=Uint32Array.of(16*n);
 f.careers.funds[0]=280*n;
 f.cash[0]=f.cash[2]=6;
 f.pressure[0]=1;
 f.support={retailSupport:0};
 return f;
}

test('retail cover spends each prior local checkout once, including joint buyers',()=>{
 const f=checkoutFixture(2);
 f.prior.jointPacks=f.prior.places[0].jointPacks=1;
 f.book.role[1]=1;
 assert.equal(assignRelief(f),1);
 assert.equal(f.support.retailSupport,1);
 assert.equal(f.assignment[0],-1);
 assert.notEqual(f.assignment[2],-1);
 assert.deepEqual(f.careers.holders,Uint32Array.of(5,12));
 const both=checkoutFixture(2);
 assert.equal(assignRelief(both),2);
 assert.equal(both.support.retailSupport,2);
 const limited=checkoutFixture(2);
 limited.careers.revenue[0]--;
 assert.equal(assignRelief(limited),1);
});

test('service requires a funded local support role, hunger and an unmatched workload',()=>{
 for(const change of [
  f=>f.prior.inventory=0,
  f=>f.prior.places[0].shoppers=11,
  f=>f.prior.tasks[6][2]=2,
  f=>{f.prior.places[0].jointPacks=25},
  f=>f.book.role[0]=0,
  f=>f.book.sector[0]=7,
  f=>f.book.fixed[0]=1,
  f=>f.pressure.fill(0),
  f=>f.cash.fill(15),
  f=>f.careers.funds[0]--,
  f=>f.careers.revenue[0]--,
  f=>f.book.commute.plan=()=>({reachable:false})
 ]){
  const f=checkoutFixture();
  change(f);
  assert.equal(assignRelief(f),0,change.toString());
  assert.equal(f.support.retailSupport,0);
 }
});

test('next production shortage ignores yesterday’s checkout support',()=>{
 const f=checkoutFixture();
 f.prior.soldOut=24;
 f.prior.tasks[6][2]=3;
 assert.equal(assignRelief(f),0);
 f.prior.retailSupport=1;
 assert.equal(assignRelief(f),1);
 assert.equal(f.support.retailSupport,0);
});
