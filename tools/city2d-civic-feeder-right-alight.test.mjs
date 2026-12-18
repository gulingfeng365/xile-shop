import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {civicFeeder,civicFeederAt,civicFeederNextArrival,stampCivicFeederRide,civicFeederAlighting} from '../site/city2d-apricot-civic-bus.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {visibleStreetBusBoarding,streetBusStandingPoint} from '../site/city2d-traffic.js';
import {national,localLane} from '../site/city2d-grid.js';
import {region,simulate,originY,width,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';
import {transitSize} from '../site/city2d-vehicles.js';

const names=civicFeeder.stops.map(s=>s.name);
const end=(name,x,y)=>({name,x,y,angle:0,doorX:x+36,doorY:y+45,footX:x+36,footY:y+70,length:0});
const stations=[end(names[0],1000,1500),end(names[1],2000,2000)];
const travel=30000,dwell=9000,hold=28000,cycleMs=2*(dwell+travel),period=cycleMs+hold;
const legs=stations.map((s,i)=>({travel,poses:[{...s,travel:0},{...stations[1-i],travel,length:300}]}));
// Small physical-shape fixture; stops, production phase projection, right-door
// geometry, boarding and arrival predicates are the real modules.
const compiled={period,hold,offset:0,route:{key:civicFeeder.key,name:civicFeeder.name,color:'#22765c',stations,legs,cycleMs}};
const pose=t=>civicFeederAt(t,compiled);
const board=(from,to)=>{
 const at=civicFeederNextArrival(5,compiled,from)+10;
 const first=pose(at);
 return {at,first,stamp:stampCivicFeederRide(at,compiled,from,to,first)};
};
const remit=(stamp,t,bus=pose(t),rendered=pose(t),extra={})=>
 civicFeederAlighting(stamp,compiled,t,bus,rendered,{walkable:()=>true,...extra});

test('round-trip right doors bind to the boarded cycle, and City Hall return is alight-only',()=>{
 const out=board(names[0],names[1]),back=board(names[1],names[0]);
 assert.ok(out.stamp&&back.stamp);
 for(const {first,stamp} of [out,back]){
  const at=stamp.arrives+5,bus=pose(at);
  assert.equal(bus.cycle,first.cycle+(stamp===back.stamp?1:0));
  assert.equal(streetBusAccess(bus).side,1);
  const landing=remit(stamp,at);
  assert.deepEqual(landing,streetBusStandingPoint(bus));
  if(stamp===back.stamp){
   assert.equal(bus.atStop,null);
   assert.equal(bus.alightOnly,true);
   assert.equal(bus.alightStop,names[0]);
   assert.equal(visibleStreetBusBoarding(bus,bus,landing.x,landing.y,{walkable:()=>true}),false);
   assert.equal(stampCivicFeederRide(at,compiled,names[0],names[1],bus),null);
  }else assert.equal(bus.alightOnly,undefined);
 }
});

test('missing right-door sighting, changed geometry, old/wrong cycle and closed windows never invent alighting',()=>{
 const {stamp}=board(names[1],names[0]),at=stamp.arrives+5,bus=pose(at);
 assert.equal(remit(stamp,stamp.arrives-1),null);
 assert.equal(remit(stamp,stamp.closes),null);
 assert.equal(remit(stamp,at+period),null);
 assert.equal(remit(stamp,at,bus,null),null);
 assert.equal(remit(stamp,at,bus,{...bus,cycle:bus.cycle+1}),null);
 assert.equal(remit(stamp,at,bus,{...bus,vehicleId:'different-vehicle'}),null);
 assert.equal(remit(stamp,at,bus,{...bus,doorY:bus.doorY-97}),null);
 assert.equal(remit(stamp,at,bus,{...bus,alightStop:names[1]}),null);
 assert.equal(remit(stamp,at,bus,bus,{walkable:()=>false}),null);
 assert.equal(remit(stamp,at,bus,bus,{bodies:[{x:bus.doorX,y:bus.doorY,c:1,s:0,halfLength:15,halfWidth:15,kind:'car',level:'surface'}]}),null);
 assert.equal(civicFeederAlighting(stamp,{...compiled},at,bus,bus,{walkable:()=>true}),null);
});

test('only the community feeder replaces the world-map time-only fallback',()=>{
 const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const bound=map.match(/  const civicRide=silverRide\.key===civicFeeder\.key;[\s\S]*?\n  const alight=.*?;/)?.[0];
 assert.ok(bound);assert.match(bound,/civicRide\?civicFeederAlighting/);
 assert.match(bound,/!civicRide&&!silverRide\.silverStop&&reachesPhase/);
 assert.doesNotMatch(map,/const civicArrived/);
 assert.match(map,/stampApricotBoarding\([\s\S]*?if\(bus\.route===apricotBus\.key&&!apricotStamp\)return false/);
});

test('published City Hall and Apricot platforms share the actual walkable right-door standing point',{skip:!national},()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const source=readFileSync(new URL('../site/city2d-physical-bus.js',import.meta.url),'utf8');
 const geometry=source.match(/ const stop=station=>\{[\s\S]*?\n \};/)?.[0];
 assert.ok(geometry);
 // Run the exact stop survey without recompiling and sampling the whole itinerary.
 const ctx={world,width,column,row,resolveSurveyedBusCurb,pedestrianRoadPlace,blocker,lane:localLane/2,
  model:transitSize['公交'].slice(0,2).map(v=>v/2),distance:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])};
 ctx.tile=(i,j)=>world.at(i*width,originY(j));
 ctx.roadY=j=>{const t=ctx.tile(civicFeeder.stops[0].i,j);return t.y+t.dy+280};
 for(const [i,s] of civicFeeder.stops.entries()){
  const actual=new Function(...Object.keys(ctx),'station',geometry+'\nreturn stop(station)')(...Object.values(ctx),s);
  assert.ok(actual);
  const bus={...actual,angle:actual.d===1?0:Math.PI,route:civicFeeder.key,vehicleId:civicFeeder.key,bus:true,stopped:true,
   atStop:null,alightOnly:true,alightStop:s.name,nextStop:names[1-i]};
  const door=streetBusAccess(bus);assert.equal(door?.side,1);
  const p=streetBusStandingPoint(bus,door);
  const n=Math.ceil(Math.hypot(p.x-door.thresholdX,p.y-door.thresholdY)/2);
  for(let k=0;k<=n;k++)assert.equal(blocker('street',door.thresholdX+(p.x-door.thresholdX)*k/n,
   door.thresholdY+(p.y-door.thresholdY)*k/n,world,true),undefined);
  assert.equal(visibleStreetBusBoarding(bus,bus,p.x,p.y,{walkable:()=>true}),false);
 }
});
