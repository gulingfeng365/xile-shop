import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as impacts from '../site/city2d-vehicle-impact.js';

const script=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const resolve=script.slice(script.indexOf('function resolveVehicleImpacts('),script.indexOf('const keepRoadClear='));
function fixture(){
 const npc={id:'walker',x:0,y:1};
 const ctx={...impacts,world63OwnerPlay:true,indoor:()=>false,car:false,world:{at:()=>({})},
  x:300,y:300,crowd:[npc],lastVehiclePose:new Map(),pedestrianRoadPlace:()=> 'road',
  sidewalkSafeFromTraffic:()=>false,impactTracker:impacts.createImpactTracker(),walkable:()=>true,
  impactOffsets:new Map(),impactActors:new Map(),streetCombat:{ensure:()=>({}),float:()=>{}},
  silverRide:null,streetTramRide:null,trainRide:null,coastRide:null,cab:null,bridgeRide:null,passage:null};
 const step=(time,x,y,route='a')=>{
  ctx.roadBodies=[{route,x,y,c:1,s:0,halfLength:30,halfWidth:12}];
  runInNewContext(resolve+';resolveVehicleImpacts('+time+')',ctx);
 };
 const stamp=()=>ctx.impactActors.get(npc.id)?.combatInjuredAt;
 const renderY=()=>npc.y+ctx.impactOffsets.get(npc.id).y;
 step(0,-4,0);step(1000/60,0,0);
 assert.ok(renderY()>20);
 return {step,stamp,renderY,npc};
}
test('after cooldown the unshifted route cannot re-hit a pedestrian drawn outside the hull',()=>{
 const {step,stamp,renderY,npc}=fixture();
 const original=stamp(),p=renderY();
 step(1000,-4,0);step(1000+1000/60,0,0);
 assert.equal(stamp(),original);
 assert.equal(renderY(),p);
 assert.equal(npc.y,1);
});
test('an actual second vehicle at the displaced pose can still push the pedestrian farther',()=>{
 const {step,stamp,renderY}=fixture();
 const y=renderY(),t=1000+1000/60;
 step(1000,-4,y-1,'b');step(t,0,y-1,'b');
 assert.equal(stamp(),t);
 assert.ok(renderY()>y+20);
});
