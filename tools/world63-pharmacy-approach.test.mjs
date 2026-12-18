// CITY_NATIONAL=1 node tools/world63-pharmacy-approach.test.mjs BASELINE_CITY2D_JS
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {simulate,region}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const guide=await import('../site/city2d-journey-guide.js');
const world=expand(region(simulate(0)),0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const road=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y)==='road';
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function sourceRunner(raw){
 const start=raw.match(/function startFootSegment\([\s\S]*?(?=\nfunction updateBridgeApproach)/)?.[0];
 assert.ok(start);
 return Function('fixtures','from','point','roadBodies',[
  'const {world,walkable,pedestrianRoadPlace,roadsideWalkingPath,nextFootSegment,findFootPath,pedestrianVehicleBlocked}=fixtures;',
  'const [x,y]=from,roadWalkers=[],watching=false,world63OwnerPlay=true,silverRightSurvey={relevant:()=>false};',
  'let path=[],nav="",curbEgressPath=null;const refresh=()=>{};',
  'const surveyedCurbExit=()=>null,nextProvenWalkingChunk=()=>null,outwardFootSegment=()=>null;',
  'const route=(u,v,opts)=>findFootPath(from,[u,v],{width:world.w,...opts});',
  start,'return startFootSegment(point);'
 ].join('\n'));
}
const raw=readFileSync(process.argv[2],'utf8');
const next=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=sourceRunner(raw),b=sourceRunner(next);
const deps={...guide,world,walkable,pedestrianRoadPlace,pedestrianVehicleBlocked};
const feet=[7893483,8347672],point=world.at(7893666.5,8347856).stops['road-966043292'];
assert.equal(point[2],'杏花药房');
assert.ok(walkable(...feet)&&!road(...feet));
const dest={x:point[0],y:point[1]};
const old=a(deps,feet,dest,[]),fresh=b(deps,feet,dest,[]);
function measure(steps){
 let total=0,asphalt=0;
 for(const [i,p] of steps.entries()){
  const q=steps[i-1]??feet,len=d(q,p);total+=len;
  const n=Math.max(1,Math.ceil(len/.25));
  for(let k=0;k<n;k++){
   const f=(k+.5)/n,x=q[0]+(p[0]-q[0])*f,y=q[1]+(p[1]-q[1])*f;
   assert.ok(walkable(x,y),'same foot hull remains collision clear');
   if(road(x,y))asphalt+=len/n;
  }
 }
 return [total,asphalt];
}
const before=measure(old),after=measure(fresh);
assert.ok(before[1]>=300&&after[1]===0&&after[0]<before[0]);
assert.deepEqual(fresh.at(-1),[dest.x,dest.y]);
const body=[{x:dest.x,y:dest.y+4,c:1,s:0,halfLength:8,halfWidth:4}];
assert.deepEqual(b(deps,feet,dest,body),a(deps,feet,dest,body));
const platform={...dest,exactBusPoint:true};
assert.deepEqual(b(deps,feet,platform,[]),a(deps,feet,platform,[]));
const neighborFeet=[7893486,8348392],neighbor={x:7893669.5,y:8348576};
assert.deepEqual(b(deps,neighborFeet,neighbor,[]),a(deps,neighborFeet,neighbor,[]));
console.log(JSON.stringify({feet,originalDoor:[dest.x,dest.y],old:[...before],new:[...after],sameObstructed:true,sameBusPoint:true,sameOtherDoor:true}));
