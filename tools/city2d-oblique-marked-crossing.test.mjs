import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {localMarkedCrossing} from '../site/city2d-journey-guide.js';
// Reuse the verified #336 real four-lane tile. Do not invent a crossing.
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(7842768,8346749);
const at=p=>[tile.x+p[0],tile.y+p[1]];
let probes=0;
const place=(x,y)=>{probes++;return pedestrianRoadPlace(world.at(x,y),x,y)};
const ground=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=0;i<=n;i++)if(blocker('street',a+(u-a)*i/n,b+(v-b)*i/n,world,true))return false;
 return true;
};
function exposure(start,path){
 let road=0,zebra=0,a=start;
 for(const b of path){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/3));
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,p=place(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
   if(p==='road')road+=d/n;else if(p==='zebra')zebra+=d/n;
  }a=b;
 }return {road,zebra}
}
test('real #336 arterial: oblique opposite-verge destinations use the actual zebra, not unmarked asphalt',()=>{
 assert.equal(tile.key,241469104);assert.equal(tile.fourLane,true);
 // The coordinates vary along the west pavement, not within the road.
 // x separation of 80/340 exceeds the old .22 rejection boundary.
 for(const [a,b] of [[[180,270],[260,610]],[[260,270],[180,610]],[[180,610],[260,270]],[[260,610],[180,270]]]){
  const from=at(a),target=at(b);
  assert.equal(place(...from),null);assert.equal(place(...target),null);
  assert(ground(...from,...from)&&ground(...target,...target),'actual feet and target must be legal');
  probes=0;
  const routed=localMarkedCrossing(from,target,{roadPlace:place,groundPassable:ground,edgePassable:ground});
  const planningProbes=probes;
  assert.ok(routed&&!routed.waiting,JSON.stringify({a,b,planningProbes}));
  assert.deepEqual(routed.path.at(-1),target);
  assert.ok(routed.path.every((p,i)=>ground(...(i?routed.path[i-1]:from),...p)));
  const risk=exposure(from,routed.path);
  assert.ok(risk.road<=12&&risk.zebra>260,JSON.stringify(risk));
  assert.ok(planningProbes<6000,'bounded planning work');
  const blocked=(u,v,x,y)=>ground(u,v,x,y)&&Math.hypot(x-u,y-v)<250;
  assert.deepEqual(localMarkedCrossing(from,target,{roadPlace:place,groundPassable:ground,edgePassable:blocked}),{path:null,waiting:true});
 }
});
test('short same-side, deliberate carriageway, missing marked geometry never claim a crossing',()=>{
 const from=at([180,270]),sameSide=at([260,270]),road=at([260,440]),across=at([260,610]);
 assert.equal(localMarkedCrossing(from,sameSide,{roadPlace:place,groundPassable:ground,edgePassable:ground}),null);
 assert.equal(localMarkedCrossing(from,road,{roadPlace:place,groundPassable:ground,edgePassable:ground}),null);
 const noZebra=(x,y)=>place(x,y)==='zebra'?'road':place(x,y);
 assert.equal(localMarkedCrossing(from,across,{roadPlace:noZebra,groundPassable:ground,edgePassable:ground}),null);
 assert.equal(localMarkedCrossing(from,across,{roadPlace:place,groundPassable:()=>false,edgePassable:()=>true}),null);
});
