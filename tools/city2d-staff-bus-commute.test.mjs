import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {apricotShortBus,apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {staffCommuteRead,chooseWorkerCommute} from '../site/city2d-staff-bus-commute.js';
import {identity} from '../site/city2d-routine.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const specs=apricotShortSpecs.filter(s=>/ [45] 路$/.test(s.name));
const registry=apricotShortBus({specs});
for(let k=0;k<2500&&registry.services(world).length<4;k++)
 registry.pump(world,{x:7898820,y:8364449,budgetMs:500,maxSteps:96});
assert.equal(registry.services(world).length,4);
const midnight=86400000-8*3600000,companies=view(create(midnight),'guest').firms;
const clock=(s,phase=100000)=>({protocol:'world63-dual-phase-v1',worldMs:midnight+s*1000,motionMs:phase,rate:1.5,revision:3,paused:false});

test('three actual existing staff and workplaces prefer their genuine pedestrian commutes if the operating 4/5 do not help',()=>{
 for(const [idx,at] of [[28,28500],[31,28515],[51,28530]]){
  const p=identity('civic-'+idx),c=companies[p.firm].crew[p.slot];
  assert.equal(c.id,p.id);
  const ctx={world,staffId:p.id,companies,registry,clock:clock(at-5)};
  const before=JSON.stringify(companies);
  const result=staffCommuteRead(ctx);
  assert.equal(result.kind,'walk');
  assert.ok(result.walkDistance>0&&result.workplace);
  assert.equal(staffCommuteRead({...ctx,clock:clock(at+1)}).kind,'not-commuting');
  assert.equal(staffCommuteRead({...ctx,clock:{...ctx.clock,paused:true,rate:0}}).kind,'unavailable');
  assert.equal(staffCommuteRead({...ctx,staffId:'walk-imaginary'}).kind,'unavailable');
  assert.equal(JSON.stringify(companies),before);
 }
});

test('verified full path selection can use a real operating actor, but never a partial connector or expired shift',()=>{
 const [line]=registry.services(world).filter(q=>q.line.name==='杏花北苑 4 路'&&q.from==='杏花北苑');
 const route=line.line.route;
 const phase=registry.nextArrival(world,150000,route,line.from)+.1;
 const bus=registry.at(world,phase,route);
 const from=streetBusStandingPoint(bus),work=streetBusStandingPoint(registry.at(world,bus.arrivalPhase+.1,route));
 const walkable=(x,y)=>!blocker('street',x,y,world,true)&&pedestrianRoadPlace(world.at(x,y),x,y)!=='road';
 assert.ok(walkable(from.x,from.y)&&walkable(work.x,work.y));
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
 // Real map and 4 bus, but chosen stop-to-stop to exercise the branch.
 // No claim that a worker or their workplace is at either stop.
 const input={world,registry,from,work,atMotion:phase,untilMotion:bus.arrivalPhase+1000,walkingPace:.01,
  walk:(a,b)=>a===from&&b===work?null:walk(a,b)};
 const plan=chooseWorkerCommute(input);
 assert.equal(plan.kind,'bus-option');
 assert.equal(plan.route,route);
 assert.equal(plan.vehicle,bus.vehicleId);
 assert.equal(plan.alightingMotion,bus.arrivalPhase);
 assert.equal(chooseWorkerCommute({...input,untilMotion:bus.arrivalPhase-1}).kind,'unavailable');
 assert.equal(chooseWorkerCommute({...input,registry:null}).kind,'unavailable');
 assert.equal(chooseWorkerCommute({...input,walk:(a,b)=>b===work?null:walk(a,b)}).kind,'unavailable');
});
