// Independent fixture adapted from tools/city2d-metro-entrance-progress.test.mjs; original untouched.
// CITY_NATIONAL=1 node --test tools/city2d-metro-entrance-progress.test.mjs
// Use the real entrance and physical street. A deterministic 15ms increment
// expires each 14ms synchronous slice even on a fast developer machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {stops} from '../../site/city2d-transit.js';
import {installSilverMetro2Entrance,metro2Stops} from '../../site/city2d-corridors.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {createProgressFootQueue,nextFootSegment} from '../../site/city2d-journey-guide.js';
import {UI_PATH_SLICE_MS} from '../../site/city2d-path-budget.js';

const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const frameDeclaration=main.match(/^let pedestrianRoadFramePending=false;$/m)?.[0];
assert.ok(frameDeclaration,'actual runtime owns the frame guard');
const source=frameDeclaration+'\n'+main.slice(main.indexOf('const footEscapeQueue='),main.indexOf('function updateBridgeApproach('))+
 main.slice(main.indexOf('function steer('),main.indexOf('let walkingMarch='));
const from=metro2Stops[0],scope='a'.repeat(64);
let world;
function scene(){
 if(!world){
  world=region(simulate(0));
  world.at(...streetStops.home.slice(0,2)).stops={...streetStops};
  expand(world,0,()=>{});
 }
 const walkable=(a,b)=>!blocker('street',a,b,world,true);
 const [x,y]=installSilverMetro2Entrance(world,stops.get(from),walkable);
 const point={x,y,id:'metro-0',name:from,exactBusPoint:true};
 // The ordinary unsurveyed first step before a street reload.
 const [u,v]=streetStops.home,ratio=28/Math.hypot(x-u,y-v);
 const waypoint={x,y,name:from,mode:'步行',station:{name:from,point}};
 let time=0;
 const ctx=vm.createContext({
  x:u+(x-u)*ratio,y:v+(y-v)*ratio,world,walkable,waypoint,
  world63OwnerPlay:true,watching:false,roadBodies:[],roadWalkers:[],outerCrossings:[],
  silverRightSurvey:{relevant:()=>false},pedestrianRoadPlace,pedestrianWalkingPenalty,
  occupiedLanding,pedestrianVehicleBlocked,createProgressFootQueue,nextFootSegment,
  society:{visualReturnScope:()=>scope,sessionRejected:()=>false},
  autoTrip:{state:'metro-approach',metro:true,scope,from},
  metroStreetGate:name=>name===from?{x,y,id:'metro-0'}:null,
  performance:{now:()=>time+=UI_PATH_SLICE_MS+1},UI_PATH_SLICE_MS,
  refresh(){},nav:'',path:[],canvas:{dataset:{}},dir:0,indoor:()=>false,
  coastService:false,rotate:(a,b)=>[a,b],angle:()=>0
 });
 vm.runInContext(source+'\nthis.queue=footEscapeQueue;this.job=()=>footEscapeContext(waypoint);this.setPending=value=>{pedestrianRoadFramePending=value};',ctx);
 return ctx;
}
function plan(ctx){
 assert.equal(ctx.startFootSegment(ctx.waypoint),null);
 assert.ok(ctx.queue.pending(ctx.job()));
 let steps=0;
 while(!ctx.queue.advance(ctx.job()))assert.ok(++steps<1000);
}
function follow(ctx,path){
 for(const [u,v] of path){
  const {x,y}=ctx,n=Math.ceil(Math.hypot(u-x,v-y)/2);
  for(let i=1;i<=n;i++){
   const a=x+(u-x)*i/n,b=y+(v-y)*i/n;
   assert.ok(ctx.walkable(a,b));
   assert.equal(pedestrianVehicleBlocked(ctx.roadBodies,ctx.x,ctx.y,a,b),false);
   ctx.steer(a-ctx.x,b-ctx.y);
   assert.ok(Math.hypot(a-ctx.x,b-ctx.y)<.001);
  }
 }
 path.length=0;
}
test('resumed metro approach bypasses the physical obstruction and walks to the exact gate',{skip:!national},()=>{
 const ctx=scene(),{x,y,waypoint:goal}=ctx;
 assert.equal(blocker('street',7843290,8347160,world,true),'metal');
 plan(ctx);
 assert.deepEqual([ctx.x,ctx.y],[x,y]);
 for(let k=0;k<18&&Math.hypot(ctx.x-goal.x,ctx.y-goal.y)>=.15;k++){
  const path=ctx.startFootSegment(goal);
  assert.ok(path?.length);
  follow(ctx,path);
 }
 assert.deepEqual([ctx.x,ctx.y],[goal.x,goal.y]);
 assert.equal(ctx.autoTrip.state,'metro-approach');
});

test('the resumed walk also leaves the far side of the station block below 320 units',{skip:!national},()=>{
 const ctx=scene(),goal=ctx.waypoint;
 // A more northerly route during traffic can end behind the same building.
 ctx.x=7843613.163999951;ctx.y=8346968;
 assert.equal(Math.round(Math.hypot(ctx.x-goal.x,ctx.y-goal.y)),199);
 assert.equal(ctx.walkable(ctx.x,ctx.y),true);
 plan(ctx);
 for(let k=0;k<18&&Math.hypot(ctx.x-goal.x,ctx.y-goal.y)>=.15;k++){
  const path=ctx.startFootSegment(goal);
  assert.ok(path?.length);
  follow(ctx,path);
 }
 assert.deepEqual([ctx.x,ctx.y],[goal.x,goal.y]);
});

test('queue is limited to the same signed entrance and cannot reuse a blocked result',{skip:!national},()=>{
 for(const modify of [
  c=>c.autoTrip.state='approach', c=>c.autoTrip.scope='b'.repeat(64),
  c=>c.society.sessionRejected=()=>true, c=>c.autoTrip.from=metro2Stops[1],
  c=>c.waypoint.x++, c=>c.waypoint.station.point.id='bus:银杏路'
 ]){
  const ctx=scene();modify(ctx);
  assert.equal(ctx.startFootSegment(ctx.waypoint),null);
  assert.equal(ctx.queue.pending(ctx.job()),false);
 }
 const ctx=scene();plan(ctx);
 // A pedestrian moves into the only bypass after the search has finished.
 ctx.roadWalkers.push({x:7843300,y:8347182,c:1,s:0,halfLength:16,halfWidth:14});
 assert.equal(ctx.startFootSegment(ctx.waypoint),null);
 assert.deepEqual(Array.from(ctx.path),[]);
 assert.equal(ctx.queue.pending(ctx.job()),false,'no requeue in the same tick');
 ctx.roadWalkers.length=0;
 plan(ctx);
 assert.ok(ctx.startFootSegment(ctx.waypoint)?.length,'the next retry computes a fresh route after the pedestrian leaves');
 const next=scene();plan(next);next.autoTrip.scope='b'.repeat(64);
 assert.equal(next.startFootSegment(next.waypoint),null);
});

test('actual pending-road-frame guard does not start movement or invalidate identity',()=> {
 const ctx=scene();ctx.setPending(true);
 const before=[ctx.x,ctx.y];
 assert.equal(ctx.startFootSegment(ctx.waypoint),null);
 assert.equal(ctx.queue.pending(ctx.job()),false);
 assert.deepEqual([ctx.x,ctx.y],before);
 ctx.setPending(false);plan(ctx);
});
