import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../../site/city2d-grid.js';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {districtCommute,surveyedCorridor} from './national-commute.mjs';
import {nationalRidership,rideFor,ridershipAt} from './national-ridership.mjs';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {scheduledBusRiders} from '../../../site/city2d-npc-street-mobility.js';

const test=national?run:run.skip;
const ms=60000;
const core=settlements.filter(p=>p.kind==='main');

function row(p){
 const {plan}=districtCommute({district:p.districtId,places:[p]}),flows=[];
 let remaining=p.employed;
 for(const shift of [0,1,2,3])for(const sector of [0,10])for(const double of [0,1]){
  const r=plan(0,sector,0,shift);
  const count=Math.floor(remaining/(16-flows.length));
  flows.push([r.start,r.end+240*double,r.walkMinutes,count,p.id]);
  remaining-=count;
 }
 return {...p,day:8,worked:p.employed,flows};
}

test('all 63 service catchments share actual vehicle seats, retain duty windows and walk outside the catchment',()=>{
 const rows=settlements.map(p=>p.kind==='main'?row(p):
  {...p,day:8,worked:p.employed,flows:[[480,720,10,p.employed,p.id]]});
 const {cities,totals,capacity,formal}=nationalRidership(rows);
 assert.equal(formal,false);
 assert.equal(cities.length,63);
 assert.equal(capacity,36);
 assert.equal(totals.worked,11791445);
 assert.equal(totals.busLegs,totals.riders*2);
 assert.equal(totals.riders+totals.walkOnly,totals.worked);
 assert.equal(totals.eligible,totals.riders+totals.denied);
 assert.ok(totals.denied>0&&totals.noConnection>0);
 const seats=new Map();
 for(const city of cities){
  const p=core.find(r=>r.id===city.id),flows=rows.find(r=>r.id===p.id).flows;
  const {source}=surveyedCorridor(p),cross=crosstown({list:[source]},new Map());
  const {plan}=districtCommute({district:p.districtId,places:[p]});
  assert.ok(city.riders>0);
  assert.equal(city.riders,city.trips.reduce((n,t)=>n+t.count,0));
  assert.equal(city.riders+city.denied+city.noConnection,city.worked);
  for(const trip of city.trips){
   const {flowIndex,first,count,start,end,outbound:out,inbound:back}=trip;
   const [s,e,w,n,id]=flows[flowIndex];
   assert.deepEqual([start,end,trip.walkMinutes,trip.id],[s,e,w,id]);
   assert.equal(rideFor(city,flowIndex,first+count),null);
   assert.ok(first+count<=n);
   for(let k=first;k<first+count;k++)assert.equal(rideFor(city,flowIndex,k),trip);
   const route=plan(0,flowIndex%4>=2?10:0,0,Math.floor(flowIndex/4));
   assert.deepEqual(ridershipAt(trip,0).position,route.home);
   assert.deepEqual(ridershipAt(trip,start),{activity:'working',mode:'work',position:route.work});
   assert.equal(ridershipAt(trip,end-1).activity,'working');
   assert.equal(ridershipAt(trip,end).activity,'returning');
   assert.deepEqual(ridershipAt(trip,end).position,route.work);
   assert.ok(out.arriveMs<=start*ms&&back.departMs===end*ms&&back.arriveMs<=Math.max(1080,end+w)*ms);
   assert.deepEqual(ridershipAt(trip,back.arriveMs/ms).position,route.home);
   for(const leg of [out,back]){
    assert.ok(leg.departMs<leg.queueMs&&leg.queueMs<=leg.boardMs&&leg.boardMs<leg.alightMs&&leg.alightMs<leg.arriveMs);
    assert.equal(ridershipAt(trip,leg.boardMs/ms).mode,'bus');
    assert.equal(ridershipAt(trip,leg.alightMs/ms).mode,'walk');
    if(leg.queueMs<leg.boardMs)assert.equal(ridershipAt(trip,leg.queueMs/ms).mode,'waiting');
    const bus=cross.at({},leg.boardMs,leg.route);
    assert.ok(bus.stopped&&Number.isFinite(bus.doorX)&&Number.isFinite(bus.footY));
    assert.equal(bus.atStop,leg.from);
    assert.equal(bus.nextStop,leg.to);
    assert.equal(bus.vehicleId,leg.vehicleId);
    assert.equal(Math.ceil(bus.arrivalPhase),leg.alightMs);
    const mid=Math.floor((leg.boardMs+leg.alightMs)/2),moving=cross.at({},mid,leg.route);
    assert.equal(ridershipAt(trip,mid/ms).vehicleId,bus.vehicleId);
    assert.equal(leg.reserved,scheduledBusRiders([moving],mid).onboard.length);
    const used=seats.get(bus.vehicleId)??new Set();
    for(let i=0;i<count;i++){
     const seat=leg.seatFirst+i;
     assert.ok(seat>leg.reserved&&seat<=capacity&&!used.has(seat));
     used.add(seat);
    }
    seats.set(bus.vehicleId,used);
   }
  }
 }
 assert.equal([...seats.values()].reduce((n,s)=>n+s.size,0),totals.busLegs);
});

test('only workers in matching daily flows enter, limited round trips fall back without changing walks',()=>{
 const p=core[0],r=row(p),unchanged=JSON.stringify(r);
 const {cities:[city]}=nationalRidership([r]);
 assert.equal(JSON.stringify(r),unchanged);
 const flow=city.trips[0].flowIndex,groups=[0,1,2].map(()=>[...r.flows[flow]]);
 const shared={...r,flows:groups,worked:groups.reduce((s,g)=>s+g[3],0)};
 const scheduled=nationalRidership([shared]).cities[0];
 assert.equal(scheduled.riders,35);
 assert.equal(scheduled.trips.length,3);
 assert.ok(scheduled.trips.every(t=>t.count===11||t.count===12));
 assert.deepEqual(nationalRidership([shared]).cities[0],scheduled);
 const other={...r,worked:95,flows:[[480,720,1,90,p.id],[480,720,10,5,'other']]};
 const missed=nationalRidership([other]).cities[0];
 assert.equal(missed.riders,0);
 assert.equal(missed.walkOnly,95);
 assert.equal(rideFor(missed,0,0),null);
 assert.equal(ridershipAt(null,600),null);
 assert.throws(()=>nationalRidership([r,r]));
 assert.throws(()=>nationalRidership([r,{...row(core[1]),day:9}]));
 assert.throws(()=>nationalRidership([{...r,worked:0}]));
 assert.throws(()=>nationalRidership([{...r,cityId:'wrong'}]));
});

test('a later return cannot displace shopping or consume the seat of an earlier worker',()=>{
 const p=core.find(p=>p.id==='YD-XL-XLC/main/0001');
 const {plan}=districtCommute({district:p.districtId,places:[p]});
 const route=plan(0,0,0,3),w=route.walkMinutes;
 const r={...p,worked:60,day:3,flows:[[660,1140,w,25,p.id],[660,900,w,35,p.id]]};
 const city=nationalRidership([r]).cities[0];
 assert.equal(city.noConnection,25);
 assert.equal(city.denied,0);
 assert.equal(city.riders,35);
 assert.equal(rideFor(city,0,0),null);
 assert.equal(rideFor(city,1,34).inbound.departMs,900*ms);
 assert.equal(rideFor(city,1,35),null);
});
