import {streetBusStandingPoint,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {vehiclePersonOverlap} from '../site/city2d-vehicle-impact.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotShortSpecs,apricotShortBus} from '../site/city2d-apricot-short-bus.js';
import {sharedBusBeat as beat,sharedBusTimetable} from '../site/city2d-bus-shared-timetable.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const x=7898820,y=8364449;
test('actual Apricot physical service registry exposes seven routes, 14 directed trips and no duplicate live buses',()=>{
 const reg=apricotShortBus();
 assert.equal(reg.owns('apricot-north-bus:06'),false);
 assert.equal(reg.owns('city-physical-bus:apricot-civic-feeder'),false);
 assert.equal(reg.services(world).length,0);
 assert.equal(reg.pump(world,{x:1,y:1}),false);
 for(let k=0;k<2500&&reg.services(world).length<14;k++)reg.pump(world,{x,y,budgetMs:500,maxSteps:32});
 const lines=reg.services(world);
 assert.equal(lines.length,14);
 assert.equal(new Set(lines.map(p=>p.line.route)).size,7);
 for(const spec of apricotShortSpecs){
  const slot=sharedBusTimetable[spec.key],{offset}=slot;
  const current=reg.at(world,beat*6+offset+20,spec.key);
  assert.equal(current.route,spec.key);
  assert.equal(current.atStop,'杏花北苑');
  assert.equal(current.stopped,true);
  assert.equal(current.footX,x);
  assert.equal(current.footY,y);
  const {arrivalPhase}=current,dest=spec.stops[1].name;
  assert.equal(reg.arrived(world,arrivalPhase-50,{key:spec.key,to:dest,arrivalPhase,serviceRevision:current.groundRevision}),null);
  const expected=reg.arrived(world,arrivalPhase,{key:spec.key,to:dest,arrivalPhase,serviceRevision:current.groundRevision});
  assert.ok(expected);
  assert.deepEqual(reg.arrived(world,arrivalPhase+3*beat,{key:spec.key,to:dest,arrivalPhase,serviceRevision:current.groundRevision}),expected);
  const unloading=reg.at(world,arrivalPhase+10,spec.key);
  assert.equal(unloading.atStop,dest);assert.equal(unloading.alightOnly,true);
  assert.deepEqual(expected,streetBusStandingPoint(unloading));
  assert.deepEqual(reg.finderPlatform(world,dest),expected);
  const hub=reg.arrived(world,offset+beat*7,{key:spec.key,to:current.atStop,arrivalPhase:offset+beat*7,serviceRevision:0});
  assert.deepEqual(hub,streetBusStandingPoint(current));
  for(const [bus,p] of [[unloading,expected],[current,hub]]){
   assert.equal(vehiclePersonOverlap(roadVehicleFootprint(bus),p,8),false,spec.name);
   assert.notEqual(pedestrianRoadPlace(world.at(p.x,p.y),p.x,p.y),'road',spec.name);
  }
  const during=reg.at(world,arrivalPhase+4000,spec.key);
  assert.equal(during.atStop,null);
  const eta=reg.nextArrival(world,arrivalPhase+4000,spec.key,dest);
  assert.ok(eta>arrivalPhase+4000);
  const boarding=reg.at(world,eta+10,spec.key);
  assert.equal(boarding.atStop,dest);assert.notEqual(boarding.alightOnly,true);
 }
 world.busGroundRevision=()=>999;
 assert.equal(reg.services(world).length,0);
 assert.equal(reg.at(world,1,apricotShortSpecs[0].key),null);
 assert.equal(reg.arrived(world,10000,{key:apricotShortSpecs[0].key,to:'杏花北苑',arrivalPhase:100,serviceRevision:0}),null);
});

test('offscreen reload surveys only certified active and connecting routes and respects revision',()=>{
 const map=region(simulate(0));expand(map,0,()=>{});
 const reg=apricotShortBus();
 const routes=[4,5].map(n=>apricotShortSpecs.find(s=>s.name.endsWith(' '+n+' 路')).key);
 const base={x:1,y:1,budgetMs:500,maxSteps:32};
 assert.equal(reg.pendingRoute(map,'not-an-apricot-route'),false);
 assert.equal(reg.pump(map,{...base,priority:'unknown'}),false);
 assert.deepEqual(reg.services(map),[]);
 for(const priority of routes){
  assert.equal(reg.pendingRoute(map,priority),true);
  for(let i=0;i<2000&&reg.pendingRoute(map,priority);i++)reg.pump(map,{...base,priority});
  assert.equal(reg.pendingRoute(map,priority),false);
  assert.ok(reg.at(map,beat*6+sharedBusTimetable[priority].offset+20,priority));
 }
 assert.deepEqual([...new Set(reg.services(map).map(s=>s.line.route))],routes);
 map.busGroundRevision=()=>100;
 assert.ok(reg.pendingRoute(map,routes[0]));
 assert.deepEqual(reg.services(map),[]);
});

test('a failed priority survey settles without fabricating a service or stranding the next route',()=>{
 const [first,second]=apricotShortSpecs;
 const reg=apricotShortBus({work:function*(){yield;return null}});
 const step=priority=>reg.pump(world,{x:1,y:1,priority,maxSteps:1});
 step(first.key);
 assert.ok(reg.pendingRoute(world,first.key));
 step(first.key);
 assert.equal(reg.pendingRoute(world,first.key),false);
 assert.ok(reg.pendingRoute(world,second.key));
 assert.deepEqual(reg.services(world),[]);
});

test('after cold eastern reload, a verified western destination cannot settle the departure survey',()=>{
 const reg=apricotShortBus();
 const west=apricotShortSpecs.find(s=>s.name.endsWith(' 4 路'));
 const east=apricotShortSpecs.find(s=>s.name.endsWith(' 5 路'));
 const finish=priority=>{
  for(let k=0;k<2000&&reg.pendingRoute(world,priority);k++)
   reg.pump(world,{x:1,y:1,priority,budgetMs:500,maxSteps:32});
 };
 finish(west.key);
 assert.equal(reg.requestFinderStop(world,'杏花北苑西站'),'ready');
 assert.equal(reg.state(world,7902180,8364445),'operating');
 assert.equal(reg.services(world).some(s=>s.from==='杏花北苑东站'),false);
 assert.equal(reg.pendingOrigin(world,9407,11617),east.key);
 assert.equal(reg.pendingOrigin(world,9399,11617),null);
 assert.equal(reg.pendingOrigin(world,0,0),null);
 finish(east.key);
 assert.equal(reg.pendingOrigin(world,9407,11617),null);
 assert.ok(reg.services(world).some(s=>s.from==='杏花北苑东站'));
});

test('unavailable departure releases the preview, revision change requires another check',()=>{
 const reg=apricotShortBus({work:function*(){return null}});
 let rev=1;
 const map={busGroundRevision:()=>rev};
 const key=reg.pendingOrigin(map,9407,11617);
 assert.ok(key);
 reg.pump(map,{x:1,y:1,priority:key});
 assert.equal(reg.pendingOrigin(map,9407,11617),null);
 assert.deepEqual(reg.services(map),[]);
 rev++;
 assert.equal(reg.pendingOrigin(map,9407,11617),key);
});
