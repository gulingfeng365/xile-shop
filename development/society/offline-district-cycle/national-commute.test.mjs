import {test as run} from 'node:test';
import {national} from '../../../site/city2d-grid.js';
import assert from 'node:assert/strict';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import links from '../../../design/world/rural-links.json' with {type:'json'};
import {districtCommute,commuteAt} from './national-commute.mjs';
import {replayCommuteBus} from './national-commute-bus.mjs';

const test=national?run:run.skip;
if(!national)run('legacy grid cannot silently shift nationwide pavement coordinates',()=>{
 assert.throws(()=>districtCommute({district:settlements[0].districtId,places:[settlements[0]]}),/CITY_NATIONAL/);
});

const districts=Object.groupBy(settlements,p=>p.districtId);
const byId=new Map(settlements.map(p=>[p.id,p]));
const dist=([x,y],[a,b])=>Math.hypot(a-x,b-y);

test('all local catchments give four shared shifts and two work destinations without per-slot state',()=>{
 let n=0,population=0,curbs=0,workers=0;
 const times=new Set();
 for(const [district,places] of Object.entries(districts)){
  const {plan,at}=districtCommute({district,places});
  for(const [k,p] of places.entries()){
   n++;
   population+=p.population;
   workers+=p.employed;
   const first=plan(k,0,0,0);
   if(first.homeBasis==='surveyed-curbs')curbs++;
   assert.notDeepEqual(first.work,plan(k,10,4,0).work);
   for(let shift=0;shift<4;shift++)for(const sector of [0,10]){
    const r=plan(k,sector,1,shift,k);
    assert.equal(plan(k,sector,0,shift),r);
    assert.ok(r.reachable&&r.simulated&&!r.formal);
    assert.equal(r.origin,p.id);
    assert.equal(r.destination,p.id);
    assert.ok(r.km>0&&r.walkMinutes===Math.ceil(r.km/.075));
    assert.equal(r.start,480+60*shift);
    assert.equal(r.end-r.start,240);
    assert.equal(r.arrive-r.end,r.start-r.depart);
    assert.equal(r.waitMinutes+r.rideMinutes,0);
    assert.equal(at(r,r.depart).activity,'outbound');
    assert.equal(at(r,r.start).activity,'working');
    assert.equal(at(r,r.end).activity,'returning');
    assert.equal(at(r,r.arrive).activity,'home');
    times.add(r.walkMinutes);
   }
  }
 }
 assert.deepEqual([Object.keys(districts).length,n,population,workers,curbs],[296,18138,25000000,11791445,63]);
 assert.ok(times.size>30);
});

function pair(link){
 const places=[byId.get(link.origin),byId.get(link.destination)];
 return districtCommute({district:places[0].districtId,places});
}

test('rural walking retains candidate bends, exact outbound order and its reverse on return',()=>{
 const link=links.find(r=>r.mode==='乡村道路'&&r.path.length>=6&&r.km<5);
 const {plan,at}=pair(link),r=plan(0,1,1,2,1);
 assert.ok(r.reachable&&r.km>link.km);
 assert.deepEqual(r.links,[link.id]);
 const i=r.path.findIndex(q=>dist(q,link.path[0])<1e-8);
 assert.deepEqual(r.path.slice(i,i+link.path.length),link.path);
 assert.notEqual(r.origin,r.destination);
 assert.deepEqual(at(r,r.depart-1),{activity:'home',position:r.home});
 assert.deepEqual(at(r,r.start),{activity:'working',position:r.work});
 assert.deepEqual(at(r,r.end),{activity:'returning',position:r.work});
 for(let j=0;j<r.walkMinutes;j++){
  const m=r.depart+j;
  assert.ok(dist(at(r,m).position,at(r,m+1).position)<=.075000001);
  assert.deepEqual(at(r,m).position,at(r,r.arrive-j).position);
 }
 assert.deepEqual(plan(1,1,1,2,0).links,[link.id]);
 assert.throws(()=>plan(1,1,1,4));
 assert.throws(()=>plan(1,1,1,0,2));
 assert.throws(()=>at(r,-1));
});

test('water, unconfirmed coaches, missing joins and overlong travel cannot issue an arrival',()=>{
 for(const [link,reason] of [
  [links.find(r=>r.mode==='渡轮'),'unverified-ferry'],
  [links.find(r=>r.mode==='城乡客运'),'unverified-service'],
  [links.find(r=>r.mode==='乡村道路'&&r.km>10),'walking-limit']
 ]){
  const r=pair(link).plan(0,2,0,0,1);
  assert.equal(r.reason,reason);
  assert.equal(r.reachable,false);
  assert.equal(r.arrive,null);
  assert.deepEqual(commuteAt(r,r.start),{activity:'cancelled',position:r.home});
 }
 const [p,q]=Object.values(districts).find(ps=>ps.length>3);
 const d=districtCommute({district:p.districtId,places:[p,{...q,id:'missing'}]});
 assert.equal(d.plan(0,1,0,0,1).reason,'missing-link');
 assert.equal(replayCommuteBus(q,[],1).reason,'no-surveyed-corridor');
});

test('a surveyed bus replays FIFO, incumbent tie priority, denied seats, paired doors and late return',()=>{
 const p=settlements[0],{plan}=districtCommute({district:p.districtId,places:[p]});
 const riders=[1,2,3].map(slot=>({slot,incumbent:slot===3,plan:plan(0,2,slot,0)}));
 const bus=replayCommuteBus(p,riders,1);
 assert.equal(bus.boarded,6);
 assert.equal(bus.completed,6);
 assert.ok(bus.leftBehind>0);
 const [a,b,c]=bus.riders;
 assert.ok(c.events[1].atMs<a.events[1].atMs&&a.events[1].atMs<b.events[1].atMs);
 assert.ok(c.onTime&&!b.onTime);
 for(const r of bus.riders){
  assert.deepEqual(r.events.map(e=>e.action),['候车','上车','下车','候车','上车','下车']);
  const [queue,board,exit,back,ride,stop]=r.events;
  assert.ok(r.departMs<queue.atMs&&queue.atMs<=board.atMs&&board.atMs<exit.atMs);
  assert.ok(exit.atMs<r.atWorkMs&&back.atMs>r.plan.end*60000);
  assert.ok(back.atMs<=ride.atMs&&ride.atMs<stop.atMs&&stop.atMs<r.homeMs);
  assert.equal(board.vehicleId,exit.vehicleId);
  assert.equal(ride.vehicleId,stop.vehicleId);
  assert.equal(r.waitMs,board.atMs-queue.atMs+ride.atMs-back.atMs);
 }
 assert.throws(()=>replayCommuteBus(p,[...riders,riders[0]],1));
 const overloaded=replayCommuteBus(p,Array.from({length:10},(_,slot)=>({...riders[0],slot})),1);
 assert.ok(overloaded.riders.some(r=>r.reason==='return-incomplete'&&!r.homeMs));
});

test('every direct feeder is accounted for and each city can replay its own paired service',()=>{
 const parents=new Map(links.map(l=>[l.origin,l.destination]));
 const outcomes={},basis={},times=new Set();
 let cities=0;
 for(const [district,places] of Object.entries(districts)){
  const {plan}=districtCommute({district,places});
  const keys=new Map(places.map((p,i)=>[p.id,i]));
  for(const [i,p] of places.entries()){
   const r=plan(i,0,0,0);
   basis[r.homeBasis]=(basis[r.homeBasis]??0)+1;
   times.add(r.walkMinutes);
   times.add(plan(i,10,0,0).walkMinutes);
   if(p.kind==='main'){
    const run=replayCommuteBus(p,[{slot:0,incumbent:true,plan:r}],1);
    assert.equal(run.completed,2);
    assert.ok(run.riders[0].homeMs);
    cities++;
   }
   if(!parents.has(p.id))continue;
   const j=keys.get(parents.get(p.id));
   assert.ok(Number.isInteger(j));
   const cross=plan(i,0,0,0,j);
   assert.deepEqual(cross.links,['F/'+p.id]);
   const outcome=cross.reason??cross.mode;
   outcomes[outcome]=(outcomes[outcome]??0)+1;
  }
 }
 assert.equal(cities,63);
 assert.deepEqual(basis,{'surveyed-curbs':63,'settlement-grid':17720,'housing-landing':125,'infill-center':230});
 assert.deepEqual(outcomes,{walk:9621,'walking-limit':7487,'unverified-service':733,'unverified-ferry':1});
 assert.deepEqual([times.size,Math.min(...times),Math.max(...times)],[55,1,67]);
});
