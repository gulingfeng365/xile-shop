import test from 'node:test';
import assert from 'node:assert/strict';
import {metro2AutoJourney,metro2Stops,metro2Sample,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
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
 const unit=metro2Sample(25000);assert.equal(unit.from,metro2Stops[0]);assert.equal(unit.to,metro2Stops[1]);assert.equal(unit.doors,1);
 assert.equal(metro2Sample(unit.depart+1).docked,false);
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {column,row} from '../site/city2d-region.js';

test('mixed search retains a verified local metro when citywide planning exhausts the slice',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const sample=source.slice(source.indexOf('function sampleAutomaticTrip('),source.indexOf('const sameAutoPlan='));
 const from={x:7893780,y:8350049},start={x:7894042,y:8350032},end={x:7843645,y:8347164};
 const plan=(blocked=false,bus=null,modes=['公交','地铁'])=>{
  let spent=false;
  const ctx={...from,metro2AutoJourney,column,row,cross:false,canPlanAtFeet:()=>true,
   metroStreetGate:name=>name===metro2Stops[1]?start:end,
   walkingStationDistance:(a,b)=>spent||blocked?null:Math.hypot(a.x-b.x,a.y-b.y),
   newLongWalkingBudget:()=>null,tripPlanner:{sample(){spent=true;return {from,plan:bus??{kind:'pending'}}}},
   planCoastAutoTrip:()=>null,coastService:null,coastScope:()=>null,society:null};
  return runInNewContext(sample+';sampleAutomaticTrip',ctx)(end,new Set(modes)).plan;
 };
 assert.equal(plan().kind,'metro2');
 assert.equal(plan(true).kind,'pending');
 assert.equal(plan(false,null,['公交']).kind,'pending');
 const shorter={kind:'bus',walkingDistance:26,accessProof:{distance:16},lastWalkDistance:10};
 assert.equal(plan(false,shorter),shorter);
});
