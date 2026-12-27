import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,localFootwaySpan} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {findFootPath,nextFootSegment,roadsideWalkingPath,preferPedestrianPath,createProgressFootQueue} from '../site/city2d-journey-guide.js';
import {longWalkingConnection,nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';

const world=expand(region(simulate(0)),0,()=>{});
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const clear=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
 return true
};
const risk=(start,points)=>{
 let road=0,zebra=0,a=start;
 for(const b of points){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/2));
  for(let i=0;i<n;i++){
   const k=(i+.5)/n,p=roadPlace(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k);
   if(p==='road')road+=d/n;
   else if(p==='zebra')zebra+=d/n;
  }
  a=b;
 }
 return {road,zebra};
};
function localWalk(from,end,edgePassable=clear){
 const target={x:end[0],y:end[1]};
 // Same short, non-authored walking path rules and node caps used by
 // startFootSegment in city2d.js. No wall-clock limit to avoid CI jitter:
 // a failure here is not caused by a slow runner.
 const plan=(cell,maxNodes)=>(u,v)=>{
  if(!walkable(u,v))return null;
  const verge=roadsideWalkingPath(from,[u,v],{roadPlace,edgePassable,
   keepOnSide:u!==target.x||v!==target.y});
  if(verge)return verge;
  return findFootPath(from,[u,v],{width:world.w,maxNodes,cell,passable:walkable,
   edgePassable,costAt:(i,j)=>5*cell*pedestrianWalkingPenalty(world.at(i,j),i,j)})
 };
 return nextFootSegment({from,target,plan:plan(10,900)})??
  nextFootSegment({from,target,maxSpan:260,plan:plan(2,700)});
}
const cases=[
 {tile:241489933,from:[7842959,8347156],to:[7842959,8347324],crossX:7842760},
 {tile:241469105,from:[7843799,8346596],to:[7843799,8346764],crossX:7843600}
];
for(const {tile:key,from,to,crossX} of cases)test('actual city tile '+key+' keeps a short cross-street approach on its pavement and painted zebra',()=>{
 const tile=world.at(...from);
 assert.equal(tile.key,key);
 const band=localFootwaySpan(tile,'horizontal',from[0]-tile.x,-1);
 assert.ok(band&&from[1]-tile.y>=band[0]&&from[1]-tile.y<=band[1]);
 // The exact second destination is on the accessible parking-side
 // verge, not on the further painted pavement behind the parking bay.
 assert.equal(roadPlace(...to),null);assert.ok(walkable(...to));
 assert.equal(risk(from,[to]).road,144);
 const visible=[[crossX,from[1]],[crossX,to[1]],to];
 assert.ok(visible.every((p,i)=>clear(...(i?visible[i-1]:from),...p)));
 assert.ok(risk(from,visible).road<12);
 const path=localWalk(from,to);
 assert.ok(path?.length);
 const measured=risk(from,path);
 assert.deepEqual(path.at(-1),to,'do not stop the first segment in the middle of a motor lane: '+JSON.stringify(measured));
 assert.ok(measured.zebra>=130&&measured.road<=12,JSON.stringify(measured));
 assert.ok(path.every((p,i)=>clear(...(i?path[i-1]:from),...p)));
 const proof=preferPedestrianPath(from,[to],{roadPlace,edgePassable:clear});
 assert.deepEqual(proof.at(-1),to);
 assert.ok(risk(from,proof).road<=12);
});
test('no physically swept zebra is fabricated if the actual crossing is occupied',()=>{
 const {from,to}=cases[0];
 const edgePassable=(a,b,u,v)=>!(b<8347240&&v>8347240)&&clear(a,b,u,v);
 assert.equal(roadsideWalkingPath(from,to,{roadPlace,edgePassable}),null);
});

test('tile 177 crosses the actual vertical street between two painted sidewalks',()=>{
 const from=[7891287,8347590],to=[7891473,8347590],tile=world.at(...from);
 assert.equal(tile.key,177);
 for(const [p,side] of [[from,-1],[to,1]]){
  const band=localFootwaySpan(tile,'vertical',p[1]-tile.y,side);
  assert.ok(band&&p[0]-tile.x>=band[0]&&p[0]-tile.x<=band[1]);
  assert.equal(pedestrianWalkingPenalty(world.at(...p),...p),0);
 }
 const shown=[[from[0],8347848],[to[0],8347848],to];
 assert.ok(shown.every((p,i)=>clear(...(i?shown[i-1]:from),...p)));
 assert.ok(risk(from,shown).road<=12);
 const path=localWalk(from,to);
 assert.ok(path?.length);
 assert.deepEqual(path.at(-1),to);
 const measured=risk(from,path);
 assert.ok(measured.zebra>=130&&measured.road<=12,JSON.stringify(measured));
 assert.ok(path.every((p,i)=>clear(...(i?path[i-1]:from),...p)));
});


const liveNorth=[7842945,8347150],liveSouth=[7842960,8347337],chosenRoad=[7842950,8347311];
test('R450 observed two directions remain on the actual zebra when their destinations are verges',()=>{
 for(const [from,to] of [[liveSouth,liveNorth],[liveNorth,[7842959,8347324]]]){
  assert.equal(roadPlace(...from),null);assert.equal(roadPlace(...to),null);
  const q=localWalk(from,to);
  assert.deepEqual(q?.at(-1),to);
  const measured=risk(from,q);
  assert.ok(measured.road<=12&&measured.zebra>=130,JSON.stringify(measured));
 }
});
test('R450 observed north-to-road target: prefer the zebra, then finish the short ingress at the exact selected point',()=>{
 const from=liveNorth,to=chosenRoad;
 assert.equal(world.at(...from).key,241489933);
 assert.equal(roadPlace(...from),null);assert.equal(roadPlace(...to),'road');
 const sampled=[7178,7181,7209,7228,7236,7252,7270,7286,7304,7311];
 for(const y of sampled)assert.equal(roadPlace(7842950,8340000+y),'road');
 assert.ok(risk(from,[to]).road>140);
 const path=localWalk(from,to);
 assert.deepEqual(path?.at(-1),to);
 const measured=risk(from,path);
 assert.ok(measured.road<=14&&measured.zebra>=130,JSON.stringify(measured));
 const curb=path.at(-2);
 assert.equal(roadPlace(...curb),null);
 assert.ok(Math.hypot(curb[0]-to[0],curb[1]-to[1])<=8);
 assert.ok(path.every((q,i)=>clear(...(i?path[i-1]:from),...q)));
 const proof=longWalkingConnection({x:from[0],y:from[1]},{x:to[0],y:to[1]},
  {width:world.w,walkable,roadway:(x,y)=>roadPlace(x,y)==='road'?1:0,
    walkCost:(x,y)=>pedestrianWalkingPenalty(world.at(x,y),x,y)});
 assert.deepEqual(proof?.points?.at(-1),to);
 // Both a newly generated proof and an older saved direct polyline
 // must retain the exact selected point but use the safe approach.
 for(const candidate of [proof,{points:[to],cursor:0}]){
  const restored=nextProvenWalkingChunk(candidate,from,{edgePassable:clear,passable:walkable,
   preferPath:points=>preferPedestrianPath(from,points,{roadPlace,edgePassable:clear,
    plan:point=>findFootPath(from,point,{width:world.w,cell:12,maxNodes:1300,
     passable:walkable,edgePassable:clear,costAt:(x,y)=>60*pedestrianWalkingPenalty(world.at(x,y),x,y)})})});
  assert.deepEqual(restored?.at(-1),to);
  assert.ok(risk(from,restored).road<=14);
 }
});
test('personal walk 16-unit arrival tolerance cannot complete this cross-road trip in a motor lane',()=>{
 for(const [from,to] of [[liveNorth,chosenRoad],[liveSouth,[7842945,8347170]]]){
  assert.equal(roadPlace(...to),'road');
  const path=localWalk(from,to);
  assert.deepEqual(path?.at(-1),to);
  const measured=risk(from,path);
  assert.ok(measured.road<=14&&measured.zebra>=130,JSON.stringify(measured));
  // The real atPlatform guard in city2d.js uses strict <16 (with
  // clear vehicle edge) for non-door personal walking points.
  let arrived=null,last=from;
  for(const end of path){
   const d=Math.hypot(end[0]-last[0],end[1]-last[1]),n=Math.max(1,Math.ceil(d/2));
   for(let i=0;i<=n;i++){
    const q=[last[0]+(end[0]-last[0])*i/n,last[1]+(end[1]-last[1])*i/n];
    if(Math.hypot(q[0]-to[0],q[1]-to[1])<16){arrived=q;break}
   }
   if(arrived)break;
   last=end;
  }
  assert.ok(arrived);
  assert.equal(roadPlace(...arrived),null,'arrive at a clear verge before the intended short ingress');
 }
});
test('an obstructed crossing cannot be used to reach the selected road point',()=>{
 const edgePassable=(a,b,u,v)=>!(Math.min(b,v)<8347240&&Math.max(b,v)>8347240)&&clear(a,b,u,v);
 assert.equal(roadsideWalkingPath(liveNorth,chosenRoad,{roadPlace,edgePassable}),null);
});

test('R451 exact northern stone edge reserves a safe two-unit curb egress before marked crossing',async()=>{
 const {localMarkedCrossing}=await import('../site/city2d-journey-guide.js');
 const from=[7842941,8347145],to=[7842950,8347307];
 assert.equal(blocker('street',...from,world,true),'stone');
 assert.equal(clear(...from,7842765,8347145),false);
 assert.equal(roadsideWalkingPath(from,to,{roadPlace,edgePassable:clear}),null);
 const result=localMarkedCrossing(from,to,{roadPlace,groundPassable:clear,edgePassable:clear});
 assert.equal(result?.waiting,false);
 assert.deepEqual(result.path[0],[7842941,8347147]);
 assert.deepEqual(result.path.at(-1),to);
 assert.ok(result.path.every((q,i)=>clear(...(i?result.path[i-1]:from),...q)));
 const m=risk(from,result.path);
 assert.ok(m.road<20&&m.zebra>=130,JSON.stringify(m));
 // Exercise the actual axis-wise steering resolution at 0.5-unit increments.
 // No initial stone bypass, position teleport or modified collision shape.
 let [x,y]=from,arrived=null;
 for(const [u,v] of result.path){
  for(let n=0;n<2000;n++){
   const d=Math.hypot(u-x,v-y);if(d<.01)break;
   const s=Math.min(.5,d),nx=x+(u-x)*s/d,ny=y+(v-y)*s/d;
   if(nx!==x&&walkable(nx,y))x=nx;
   if(ny!==y&&walkable(x,ny))y=ny;
   if(!arrived&&Math.hypot(x-to[0],y-to[1])<16)arrived=[x,y];
  }
  assert.ok(Math.hypot(u-x,v-y)<.01,'sub-frame did not reach the verified waypoint');
 }
 assert.equal(roadPlace(...arrived),null);
});

test('R451 actual startFootSegment waits for a car on zebra and resumes same target after clearance',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const {localMarkedCrossing}=await import('../site/city2d-journey-guide.js');
 const {roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding}=await import('../site/city2d-traffic.js');
 const {silverRightBusSurvey,silverRightWalkFor,silverRightBus}=await import('../site/city2d-physical-bus.js');
 const from=[7842941,8347145],to=[7842950,8347307],survey=silverRightBusSurvey();
 assert.equal(survey.relevant(...to),true,'broad coverage does not mean an authored berth walk');
 const car={...roadVehicleFootprint({x:7842774,y:8347240,angle:0,shape:'sedan'}),level:'surface'};
 // It blocks the proven marked crossing, not the tempting direct lane.
 assert.equal(pedestrianVehicleBlocked([car],...from,...to),false);
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const context={x:from[0],y:from[1],watching:false,createProgressFootQueue,roadBodies:[car],world,walkable,
  pedestrianVehicleBlocked,occupiedLanding,roadsideWalkingPath,localMarkedCrossing,
  pedestrianRoadPlace,pedestrianWalkingPenalty,world63OwnerPlay:true,
  waypoint:{mode:'步行'},silverRightSurvey:survey,silverRightWalkFor,silverRightBus,
  silverRightPlatform:()=>null,society:{visualReturnScope:()=>'qa'},nav:'',path:[],
  refresh:()=>{},route:()=>{throw Error('must not enter the unmarked grid fallback')},
  performance};
 const run=source.slice(source.indexOf('const footEscapeQueue='),source.indexOf('function updateBridgeApproach(manual){'));
 const start=runInNewContext(run+'\nstartFootSegment',context),target={x:to[0],y:to[1]};
 assert.equal(start(target),null,'blocked marked crossing must wait, not choose unmarked approach');
 assert.deepEqual(context.path,[]);
 context.roadBodies=[];
 const resumed=start(target);
 assert.ok(resumed?.length);
 assert.deepEqual(Array.from(resumed.at(-1)),to);
 const m=risk(from,resumed);assert.ok(m.road<20&&m.zebra>=130,JSON.stringify(m));
});

test('a country road without a marked crossing retains its normal path planning',async()=>{
 const {localMarkedCrossing}=await import('../site/city2d-journey-guide.js');
 const a=[8095130,8401160],b=[8095130,8401320];
 assert.equal(world.at(...a).rural,true);
 assert.equal(localMarkedCrossing(a,b,{roadPlace,groundPassable:clear,edgePassable:clear}),null);
});
