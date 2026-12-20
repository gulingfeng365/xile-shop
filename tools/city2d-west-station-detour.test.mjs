import {UI_PATH_SLICE_MS} from "../site/city2d-path-budget.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {findFootPath,roadsideWalkingPath,nextFootSegment,outwardFootSegment}=await import('../site/city2d-journey-guide.js');
const {pedestrianRoadPlace,surveyedCurbExit}=await import('../site/city2d-streets.js');
const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const {silverRightBusSurvey}=await import('../site/city2d-physical-bus.js');
const world=expand(region(simulate(0)),0,()=>{});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const planner=source.slice(source.indexOf('function startFootSegment(target){'),source.indexOf('function updateBridgeApproach('));
const realSteer=source.slice(source.indexOf('function steer('),source.indexOf('let walkingMarch='));
const solid=(x,y)=>blocker('street',x,y,world,true),walkable=(x,y)=>!solid(x,y);
function scenario(roadBodies=[],roadWalkers=[]){
 let probes=0;
 const ctx=vm.createContext({performance,UI_PATH_SLICE_MS,waypoint:null,x:0,y:0,world,silverRightSurvey:silverRightBusSurvey(),
  watching:false,nav:'',path:[],curbEgressPath:null,roadBodies,roadWalkers,refresh(){},world63OwnerPlay:true,
  walkable,pedestrianRoadPlace,surveyedCurbExit,pedestrianVehicleBlocked,roadsideWalkingPath,nextFootSegment,outwardFootSegment,
  angle:()=>0,rotate:(a,b)=>[a,b],coastService:false,indoor:()=>false,world63ScopedPlay:true,dir:1,canvas:{dataset:{}},
  route(x,y,options){probes++;return findFootPath([ctx.x,ctx.y],[x,y],{width:world.w,...options})}
 });
 vm.runInContext(planner+'\n'+realSteer,ctx);return {ctx,probes:()=>probes}
}
function walkPhysical(ctx,route){
 assert.ok(route?.length);
 for(const [a,b] of route){
  const x=ctx.x,y=ctx.y,n=Math.max(1,Math.ceil(Math.hypot(a-x,b-y)/2));
  for(let i=1;i<=n;i++){
   const u=x+(a-x)*i/n,v=y+(b-y)*i/n;
   assert.ok(walkable(u,v),'each real footstep avoids solids');
   assert.equal(pedestrianVehicleBlocked(ctx.roadBodies,ctx.x,ctx.y,u,v),false);
   assert.equal(pedestrianVehicleBlocked(ctx.roadWalkers,ctx.x,ctx.y,u,v),false);
   ctx.steer(u-ctx.x,v-ctx.y);
   assert.ok(Math.hypot(ctx.x-u,ctx.y-v)<.001,'the actual foot integrator takes the checked step')
  }
 }
 route.length=0;
}
test('West station can pass the parked car when each distant search exhausts its slice',()=>{
 const car={kind:'car',x:7893301,y:8346766,c:1,s:0,halfLength:49.5,halfWidth:20};
 const {ctx}=scenario([car]);
 const dest={name:'喜乐市政厅',mode:'步行',x:7894120,y:8350068};
 const feet=[7893322.586083519,8346736.154864626];
 [ctx.x,ctx.y]=feet;
 let tick=performance.now()+10000,expired=0;
 ctx.performance={now:()=>tick};
 const route=ctx.route;
 ctx.route=(x,y,options)=>{
  if(Math.hypot(x-ctx.x,y-ctx.y)>320){
   tick=options.deadline+1;expired++;return []
  }
  return route(x,y,options);
 };
 const step=ctx.startFootSegment(dest);
 assert.deepEqual([ctx.x,ctx.y],feet);
 assert.ok(expired>0&&expired<=4);
 walkPhysical(ctx,step);
 assert.ok(ctx.y>car.y+car.halfWidth+7);
 assert.ok(Math.hypot(ctx.x-dest.x,ctx.y-dest.y)<Math.hypot(feet[0]-dest.x,feet[1]-dest.y)-100);
});

test('reverse 94m: walk around the tree even if the next lane consumes a full search slice',()=>{
 const car={kind:'car',x:7893399,y:8348716,c:1,s:0,halfLength:70.7,halfWidth:24};
 const {ctx}=scenario([car]);
 const goal={name:'喜乐西站',mode:'步行',x:7893290,y:8346600};
 const feet=[7893450,8348860];
 [ctx.x,ctx.y]=feet;
 assert.equal(Math.round(Math.hypot(ctx.x-goal.x,ctx.y-goal.y)/24),94);
 assert.equal(solid(ctx.x,ctx.y-10),'wood');
 let tick=performance.now()+10000;
 ctx.performance={now:()=>tick};
 const route=ctx.route;
 ctx.route=(x,y,options)=>{
  // Emulate the slow crossing search on the far side of the vehicle.
  if(Math.hypot(x-ctx.x,y-ctx.y)>120){tick=options.deadline+1;return []}
  return route(x,y,options);
 };
 const next=ctx.startFootSegment(goal);
 assert.deepEqual([ctx.x,ctx.y],feet);
 walkPhysical(ctx,next);
 assert.ok(ctx.y<feet[1]-50&&ctx.y>car.y+car.halfWidth+7);
});
