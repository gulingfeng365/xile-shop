import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {avenues} from '../site/city2d-corridors.js';
import {blocker} from '../site/city2d-geometry.js';
import {bridgePoint} from '../site/city2d-boulevard.js';
import {footGait} from '../site/city2d-journey-guide.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {advanceFootbridge,footbridgeRoute,footbridgeEntryReady} from '../site/city2d-footbridge-nav.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const enabled=process.env.CITY_NATIONAL==='1';
function worldCase(){
 const world=region(simulate(0));expand(world,0,()=>{});
 const line=avenues.find(x=>x.tram),tile=world.at((line.left+1)*width,originY(line.j));
 assert.ok(tile.avenue?.bridge);
 const north=bridgePoint(tile,0),south=bridgePoint(tile,1);
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const config={walkable,connection:(from,to)=>walkingConnectionDistance(from,to,{width:world.w,walkable})};
 const from={x:north.x+25,y:north.y},to={x:south.x+25,y:south.y};
 return {world,tile,north,south,from,to,config}
}
test('survey actual national bridge entrances and pavement both ways; no plan for closed or unconnected landing',{skip:!enabled},()=>{
 const {tile,north,south,from,to,config}=worldCase(),a=footbridgeRoute(tile,from,to,config),b=footbridgeRoute(tile,to,from,config);
 assert.equal(a.dir,1);assert.equal(b.dir,-1);
 assert.deepEqual(a.entry,north);assert.deepEqual(a.exit,south);
 assert.deepEqual(b.entry,south);assert.deepEqual(b.exit,north);
 assert.equal(footbridgeRoute(tile,from,north,config),null);
 assert.equal(footbridgeRoute(tile,from,to,{...config,walkable:(x,y)=>y!==south.y&&config.walkable(x,y)}),null);
 assert.equal(footbridgeRoute(tile,from,to,{...config,connection:()=>null}),null);
 assert.equal(footbridgeEntryReady(a,from,config.walkable,()=>false),false);
 assert.equal(footbridgeEntryReady(a,north,config.walkable,()=>true),false);
 assert.equal(footbridgeEntryReady(a,north,config.walkable,()=>false),true);
});
test('the official route consumes real elevated motion before continuing and cannot resume after cancelling on the deck',{skip:!enabled},()=>{
 const {tile,north,south,to}=worldCase();
 const run=(cancel,dir)=>{
  let started=0,startedAt,ground=0,activeWaypoint={},observed=[],notices=[];
  const initial=dir===1?north:south,end=dir===1?south:north;
  const ctx=vm.createContext({advanceFootbridge,footGait,tile,phase:0,running:false,x:initial.x,y:initial.y,waypoint:activeWaypoint,
   stride:{walk:155},down:new Set(),frameSprintSeconds:0,sprintedThisFrame:false,wasMoving:false,exerting:false,footPaceThisFrame:0,
   canvas:{dataset:{}},refresh(){},tell:m=>notices.push(m),
   guideWalkingDestination:(name,u,v,opts)=>{started++;startedAt={...vm.runInContext('({x,y})',ctx),u,v,allow:opts.allowBridge}}
  });
  vm.runInContext(`let bridgeRide={tile,dir:${dir},f:${dir===1?0:1},marker:waypoint,automatic:true,
   continuation:{x:${to.x},y:${end.y},name:'目的地',end:${dir===1?1:0}}};
   ${source.slice(source.indexOf('function walkBridge('),source.indexOf('function marketHere('))}`,ctx);
  for(let i=0;i<800&&vm.runInContext('!!bridgeRide',ctx);i++){
   vm.runInContext('walkBridge(.04)',ctx);const p=vm.runInContext('({x,y,f:bridgeRide?.f})',ctx);
   if(i===230&&cancel)vm.runInContext('waypoint=null',ctx);
   const h=Number(ctx.canvas.dataset.height??0);
   assert.ok(Math.hypot(p.x-initial.x,p.y-initial.y)<700);
   if(observed.length){const before=observed.at(-1);assert.ok(Math.hypot(p.x-before.x,p.y-before.y)<1.46,JSON.stringify({p,before,i,dir,north,south}))}
   if(h>0)ground++;observed.push(p);
  }
  assert.ok(observed.length>=580&&ground>100,'must climb and cross, not set target coordinates in one frame');
  assert.deepEqual({x:ctx.x,y:ctx.y},{x:end.x,y:end.y});
  if(cancel){assert.equal(started,0);assert.match(notices.at(-1),/下到人行道/)}
  else{
   assert.equal(started,1);
   assert.deepEqual(startedAt,{x:end.x,y:end.y,u:to.x,v:end.y,allow:false})
  }
 };
 run(false,1);run(false,-1);run(true,1);
});

test('actual bridge hand-off waits for the verified foot coordinate; obstruction or manual take-over cannot start it',{skip:!enabled},()=>{
 const {world,tile,from,to,config}=worldCase(),route=footbridgeRoute(tile,from,to,config);
 const target={name:'南侧目的地',...to};
 const ctx=vm.createContext({
  world,route,target,footbridgeEntryReady,walkable:config.walkable,x:from.x,y:from.y,
  document:{hidden:false},roadBodies:[],blocked:false,
  pedestrianVehicleBlocked:()=>ctx.blocked,paused:()=>false,canPlanAtFeet:()=>true,
  stop(){},clearInput(){},transitGuide:{cancel(){}},tell(){},$:()=>({})
 });
 vm.runInContext(`let waypoint={},bridgeRide=null,bridgeApproach={route,destination:target,marker:waypoint};
  const setWaypoint=q=>{waypoint=q};
  ${source.slice(source.indexOf('function updateBridgeApproach('),source.indexOf('function guideWalkingDestination('))}
  const started=()=>bridgeRide!==null,queued=()=>bridgeApproach!==null;`,ctx);
 vm.runInContext('updateBridgeApproach(false)',ctx);
 assert.equal(vm.runInContext('started()',ctx),false);
 ctx.x=route.entry.x;ctx.y=route.entry.y;ctx.blocked=true;
 vm.runInContext('updateBridgeApproach(false)',ctx);
 assert.equal(vm.runInContext('started()',ctx),false);
 assert.equal(vm.runInContext('queued()',ctx),true);
 ctx.blocked=false;
 vm.runInContext('updateBridgeApproach(false)',ctx);
 assert.equal(vm.runInContext('started()',ctx),true);
 assert.equal(vm.runInContext('queued()',ctx),false);
 assert.equal(vm.runInContext('bridgeRide.continuation.name',ctx),target.name);
 vm.runInContext('bridgeRide=null;bridgeApproach={route,destination:target,marker:waypoint};updateBridgeApproach(true)',ctx);
 assert.equal(vm.runInContext('started()',ctx),false);
 assert.equal(vm.runInContext('queued()',ctx),false);
});
