import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {passers} from '../site/city2d-footfall.js';
import {delayAt,second} from '../site/city2d-routine.js';
import test from 'node:test';
import assert from 'node:assert/strict';
test('Silver Road daily street crowd keeps all identities off traffic, walls and street lamps',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));
 w.at(coreX,coreY).stops=streetStops;
 expand(w,0,()=>{});
 const tile=w.at(coreX,coreY),bounds=new Map();
 let road=0,blocked=0;
 // Keep daytime visibility while sweeping every movement phase.
 for(let i=0;i<1728;i++){
  const people=outsideCrowd(tile,i*1000,9,false,true);
  passers(tile,i*second,{},delayAt,people);
  for(const p of people){
   const b=bounds.get(p.id)??{first:p,range:0};
   b.range=Math.max(b.range,Math.hypot(p.x-b.first.x,p.y-b.first.y));
   bounds.set(p.id,b);
   if(pedestrianRoadPlace(tile,p.x,p.y)==='road')road++;
   if(blocker('street',p.x,p.y,w,true))blocked++;
  }
 }
 assert.equal(bounds.size,24);
 for(const id of ['0-5','0-6','0-7','0-8','0-9','0-10'])assert.ok(bounds.get(id).range>=25,id);
 assert.equal(road,0);
 assert.equal(blocked,0);
});
