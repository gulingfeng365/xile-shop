import {occupiedLanding} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {UI_PATH_SLICE_MS} from '../site/city2d-path-budget.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {journeyGuide} from '../site/city2d-journey-guide.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const real=src.slice(src.indexOf('function startFootSegment('),src.indexOf('function guideWalkingDestination('));
function scenario({remaining=17,precise=false,blocks=false}={}){
 const target={name:'同一目的地',x:100,y:0,exactBusPoint:precise};
 let token,pos=[0,0],states=[],markers=[],onArrival=0;
 const ctx=vm.createContext({occupiedLanding,pedestrianRoadPlace,performance,UI_PATH_SLICE_MS,waypoint:null,world:{at:()=>({})},watching:null,roadBodies:[],walkingProof:null,target,x:0,y:0,
  path:[],nav:'',refresh(){},walkable:()=>true,world63OwnerPlay:false,
  pedestrianVehicleBlocked:()=>blocks,route:()=>[],nextFootSegment:()=>null});
 vm.runInContext(real,ctx);
 const final=p=>{ctx.x=pos[0];ctx.y=pos[1];ctx.aim=p;return token=vm.runInContext('startFootSegment(aim)',ctx)};
 const nav=journeyGuide({
  canWalk:()=>true,atPlatform:()=>!blocks&&Math.hypot(pos[0]-target.x,pos[1])<(precise?.15:16),
  currentPosition:()=>pos,startWalk:()=>token=[[100-remaining,0]],continueWalk:final,
  walkActive:r=>r===token&&r.length>0,segmentEnded:r=>r===token&&!r.length,
  stopWalk:()=>{},setMarker:p=>markers.push(p),clearMarker:p=>markers=markers.filter(q=>q!==p),
  blockedRetryDelay:6000,retryWhen:()=>blocks,publish:s=>states.push(s?.state)
 });
 nav.start({name:target.name,point:target},'步行',target,{retryObstructions:true,onArrival:()=>onArrival++});
 pos=token.shift();nav.tick();
 return {trace:()=>({token,states,markers,pos,onArrival}),complete(){
  pos=[...token.shift()];nav.tick();return this.trace()
 }};
}
test('hands-off path at 17u from an unobstructed destination receives a final physical step rather than losing six seconds',()=>{
 const j=scenario(),step=j.trace();
 assert.deepEqual(JSON.parse(JSON.stringify(step.token)),[[100,0]]);
 assert.deepEqual(step.states,['walking']);assert.equal(step.markers.length,1);
 assert.equal(step.onArrival,0);
 assert.equal(j.complete().onArrival,1);
});
test('an exact bus approach under 1u away still walks and still needs the actual curb; blocked passage never jumps',()=>{
 const j=scenario({remaining:.9,precise:true});
 assert.deepEqual(JSON.parse(JSON.stringify(j.trace().token)),[[100,0]]);
 assert.equal(j.trace().onArrival,0);assert.equal(j.complete().onArrival,1);
 const blocked=scenario({remaining:17,blocks:true}).trace();
 assert.equal(blocked.token,null);assert.equal(blocked.markers.length,1);
 assert.equal(blocked.onArrival,0);assert.equal(blocked.states.at(-1),'waiting');
});

test('actual national freight apron, exact planner and exact steer: only real ground movement can complete final metre',{skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const {region,simulate}=await import('../site/city2d-region.js');
 const {expand}=await import('../site/city2d-roam.js');
 const {blocker}=await import('../site/city2d-geometry.js');
 const {surveyedCurbExit}=await import('../site/city2d-streets.js');
 const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
 const world=region(simulate(0));expand(world,0,()=>{});
 const start=[7895301,8349728], target={x:start[0]+17,y:start[1]};
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 for(let n=0;n<=17;n++)assert.equal(walkable(start[0]+n,start[1]),true,'real roadway geometry');
 const moveSrc=src.slice(src.indexOf('function steer('),src.indexOf('let walkingMarch='));
 const context=vm.createContext({occupiedLanding,pedestrianRoadPlace,performance,UI_PATH_SLICE_MS,waypoint:null,
  x:start[0],y:start[1],target,world,walkable,pedestrianVehicleBlocked,blocker,watching:null,
  path:[],nav:'',refresh(){},roadBodies:[],roadWalkers:[],coastService:false,world63OwnerPlay:true,
  silverRightSurvey:{relevant:()=>false},surveyedCurbExit,
  angle:()=>0,rotate:(a,b)=>[a,b],dir:1,indoor:()=>false,canvas:{dataset:{}},world63ScopedPlay:true,
  route:()=>{throw Error('Near continuation should not snap to the grid')},nextFootSegment:()=>{throw Error('No grid replan expected')}
 });
 vm.runInContext(real+'\n'+moveSrc,context);
 const point=()=>[context.x,context.y],distance=()=>Math.hypot(context.x-target.x,context.y-target.y);
 assert.equal(distance(),17);
 const tail=vm.runInContext('startFootSegment(target)',context);
 assert.deepEqual(JSON.parse(JSON.stringify(tail)),[[target.x,target.y]]);
 assert.deepEqual(point(),start,'Planning cannot move the actor');
 const footStep=1.44; // 36 map units/s × 40 milliseconds, ordinary physical gait.
 vm.runInContext('steer('+footStep+',0)',context);
 assert.ok(distance()<16&&distance()>15,'Arrived within radius only after actual swept advance');
 assert.equal(point()[1],start[1]);assert.ok(Math.abs(point()[0]-start[0]-footStep)<1e-8);
 const before=[context.x,context.y];
 context.target={x:before[0]+17,y:before[1]};
 // Give the real swept check a temporary footprint crossing the same lane.
 context.roadBodies=[{x:before[0]+12,y:before[1],c:1,s:0,halfLength:3,halfWidth:3}];
 context.route=()=>[];context.nextFootSegment=()=>null;
 assert.equal(vm.runInContext('startFootSegment(target)',context),null);
 assert.deepEqual(point(),before);
});
