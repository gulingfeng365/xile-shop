import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY,width}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {address}=await import('../site/city2d-jobs.js');
const {findFootPath,roadsideWalkingPath,nextFootSegment,outwardFootSegment}=await import('../site/city2d-journey-guide.js');
const {pedestrianRoadPlace,surveyedCurbExit,localFootwaySpan}=await import('../site/city2d-streets.js');
const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const {silverRightBusSurvey}=await import('../site/city2d-physical-bus.js');
const world=expand(region(simulate(0)),0,()=>{});
const start=[7895356,8353018],bakery=address(0,6),origin=world.at(...start);
const [u,v,name]=world.at(bakery.i*width,originY(bakery.j)).stops[bakery.id],target={x:u,y:v,name};
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const planner=source.slice(source.indexOf('function startFootSegment(target){'),source.indexOf('function updateBridgeApproach('));
const realSteer=source.slice(source.indexOf('function steer('),source.indexOf('let walkingMarch='));
const solid=(x,y)=>blocker('street',x,y,world,true),walkable=(x,y)=>!solid(x,y);
function scenario(roadBodies=[],roadWalkers=[]){
 let probes=0;
 const ctx=vm.createContext({x:start[0],y:start[1],world,silverRightSurvey:silverRightBusSurvey(),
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
test('the exact 杏花东街 101 m trap reaches a marked curb and continues to the same real bakery entrance',()=>{
 assert.equal(origin.area,'杏花新城 · 杏花东街');
 assert.deepEqual([target.x,target.y],[7894484,8350760]);
 assert.equal(name,'喜乐城面包房');
 assert.equal(Math.round(Math.hypot(u-start[0],v-start[1])/24),101);
 assert.equal(solid(...start),undefined);assert.equal(solid(u,v),undefined);
 assert.equal(pedestrianRoadPlace(origin,...start),'road');
 const {ctx,probes}=scenario(),curb=ctx.startFootSegment(target);
 assert.equal(probes(),0,'both original bounded bands hit solids; no route search ever started');
 assert.equal(curb,ctx.curbEgressPath);assert.deepEqual([ctx.x,ctx.y],start,'planner cannot move the actor');
 assert.equal(curb.length,1);
 const [cx,cy]=curb[0],span=localFootwaySpan(origin,'horizontal',cx-origin.x,-1);
 assert.equal(cx,start[0]);assert.ok(origin.y+span[0]<=cy&&cy<=origin.y+span[1]);
 walkPhysical(ctx,curb);
 for(let i=0;i<4&&Math.hypot(ctx.x-u,ctx.y-v)>=16;i++)walkPhysical(ctx,ctx.startFootSegment(target));
 assert.ok(Math.hypot(ctx.x-u,ctx.y-v)<16,'same entrance; no teleport or replacement destination');
 assert.ok(probes()>0,'the curb reconnects the original planner');
});

test('the narrow recovery never crosses an occupied curb, a reserved rail strip, or relocates an exact boarding target',()=>{
 const body={x:start[0],y:start[1]-55,c:1,s:0,halfLength:26,halfWidth:12,kind:'car'},
  person={...body,halfLength:7,halfWidth:7,kind:'pedestrian'};
 for(const [cars,people] of [[[body],[]],[[],[person]]]){
  const {ctx}=scenario(cars,people);
  assert.equal(ctx.startFootSegment(target),null);
  assert.deepEqual([ctx.x,ctx.y],start);
 }
 const rails={...origin,footwayRail:[()=>false]};
 assert.equal(surveyedCurbExit(rails,start,target,()=>true),null);
 assert.equal(surveyedCurbExit({...origin,water:[1,1,12,12]},start,target,()=>true),null);
 const {ctx}=scenario();
 assert.equal(ctx.startFootSegment({...target,exactBusPoint:true}),null);
 assert.match(source,/path!==curbEgressPath\|\|!pedestrianVehicleBlocked\(roadWalkers,x,y,u,v\)/,
  'each live curb step rechecks pedestrians that may enter after path planning');
});
