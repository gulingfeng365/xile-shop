import test from 'node:test';
import assert from 'node:assert/strict';
import {metro2AutoJourney,metro2Stops,metro2Sample,installSilverMetro2Entrance,metro2StreetHandoff} from '../site/city2d-corridors.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {stops} from '../site/city2d-transit.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
test('only the actual two signed station entrances qualify; strict mode and verified endpoints',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const doors=installSilverMetro2Entrance(world,stops.get(metro2Stops[0]),walkable);
 assert.ok(doors);
 const gate=name=>{
  const q=stops.get(name),tile=world.at(q.i*width,originY(q.j));
  const p=tile.stops['metro-'+tile.key];return p&&{x:p[0],y:p[1]};
 };
 const [a,b]=metro2Stops.map(gate);
 assert.ok(walkable(a.x,a.y));assert.ok(walkable(b.x,b.y));
 const walk=(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable});
 const q={from:{x:a.x+8,y:a.y},to:{x:b.x,y:b.y},modes:new Set(['地铁']),gate,walk};
 assert.deepEqual(metro2AutoJourney(q),{kind:'metro2',from:metro2Stops[0],to:metro2Stops[1],gate:a,longEgress:false,score:8});
 assert.equal(metro2AutoJourney({...q,modes:new Set(['公交'])}),null);
 assert.equal(metro2AutoJourney({...q,gate:name=>name===metro2Stops[0]?a:null}),null);
 assert.equal(metro2AutoJourney({...q,walk:()=>null}),null);
 // A player can press the A-exit action themselves after the true arrival;
 // the automatic intent is consumed only at that real street landing.
 for(const [origin,dest] of [[0,1],[1,0]]){
  const unit=metro2Sample(origin?475000:25000),landing=gate(metro2Stops[dest]);
  const trip={from:unit.from,to:unit.to,service:unit.id,state:'metro-exit'};
  const saved={id:unit.id,to:unit.to};
  const at={trip,history:saved,location:unit.to,atExit:true};
  assert.equal(metro2StreetHandoff({...at,atExit:false}),'wait','must walk to A inside the station');
  assert.equal(metro2StreetHandoff(at),'exit','same issued ride can use normal exit action');
  const street={...at,location:'street',atExit:false,position:landing,gate:landing};
  assert.equal(metro2StreetHandoff(street),'walk','manual A exit resumes the existing trip');
  assert.equal(metro2StreetHandoff({...street,position:gate(metro2Stops[origin])}),'cancel');
  assert.equal(metro2StreetHandoff({...street,gate:null}),'cancel');
  assert.equal(metro2StreetHandoff({...street,history:{id:'other service',to:unit.to}}),'cancel');
  assert.equal(metro2StreetHandoff({...street,history:null}),'wait','do not reuse another ride or invent a receipt');
  assert.equal(metro2StreetHandoff({...street,trip:{...trip,state:'cancelled'}}),'cancel');
 }
 const unit=metro2Sample(25000);assert.equal(unit.from,metro2Stops[0]);assert.equal(unit.to,metro2Stops[1]);assert.equal(unit.doors,1);
 assert.equal(metro2Sample(unit.depart+1).docked,false);
});
