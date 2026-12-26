import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {countryClass,pedestrianRoadPlace,onRoad,onLocalFootway,surveyedWideShoulder} from '../site/city2d-streets.js';
import {streetTrafficPace} from '../site/city2d-grid.js';
import {blocker} from '../site/city2d-geometry.js';
import {flows,pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {findFootPath,nextFootSegment,roadsideWalkingPath} from '../site/city2d-journey-guide.js';
import {longWalkingConnection} from '../site/city2d-traffic-clock.js';
const world=expand(region(simulate(0)),0,()=>{});
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const swept=(bodies=[])=>(a,b,u,v)=>{
 if(pedestrianVehicleBlocked(bodies,a,b,u,v))return false;
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=0;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
 return true
};
const cases=[
 {y:8401240,key:243052409,kind:'access',phase:11800},
 {y:8407000,key:243219041,kind:'gravel',phase:25000},
 {y:8412760,key:243385673,kind:'collector'}
];
const pathSafe=(from,points,edge)=>points.every((p,i)=>edge(...(i?points[i-1]:from),...p));
const physicalLength=(from,points)=>points.reduce((n,p,i)=>{
 const q=i?points[i-1]:from;
 return n+Math.hypot(p[0]-q[0],p[1]-q[1])
},0);

const observed=(tile,phase)=>phase===undefined?[]:
 flows(tile,phase/streetTrafficPace).map(roadVehicleFootprint).filter(Boolean);
// The surveyed blocks now have a 288-unit carriageway. An 80-unit lateral
// step is still on asphalt, and the previous 280-unit leg ends inside the
// transverse road. Check the actual approaches before the narrow fixture.
test('the three surveyed roads leave the lane on the painted side and stop before the junction',()=>{
 for(const {y,key,kind,phase} of cases){
  const from=[8095130,y],to=[8095410,y],tile=world.at(...from);
  assert.equal(tile.key,key);
  assert.equal(tile.rural,true);
  assert.equal(tile.fourLane,true);
  assert.equal(countryClass(Math.round(tile.y/720)),kind);
  const bodies=observed(tile,phase),edge=swept(bodies);
  if(phase!==undefined)assert.ok(pedestrianVehicleBlocked(bodies,...from,...to));
  assert.equal(roadPlace(from[0],y+80),'road');
  assert.equal(roadPlace(from[0],y-80),'road');
  assert.equal(roadsideWalkingPath(from,to,{roadPlace,edgePassable:edge}),null);
  const far=Object.freeze({x:8788730,y}),calls=[];
  const path=surveyedWideShoulder(tile,from,far,{groundPassable:swept(),
   edgePassable:(...args)=>{calls.push(args);return edge(...args)}}).path;
  const side=kind==='gravel'?-161:161;
  assert.deepEqual(path,[[from[0],y+side],[8095339,y+side]]);
  assert.ok(pathSafe(from,path,edge));
  assert.ok(calls.length<=4);
  for(const point of path){
   assert.ok(onLocalFootway(tile,...point));
   assert.equal(roadPlace(...point),null);
  }
  assert.equal(physicalLength(from,path),370);
  assert.equal(roadPlace(to[0],y+side),'road');
  assert.equal(surveyedWideShoulder(tile,from,far,{groundPassable:swept(),edgePassable:()=>false}).waiting,true);
 }
});

// Keep the original two-lane distances and waypoint contract on a local
// copy. Never mutate the cached national tile or shorten the real walk.
const narrow=(from)=>{
 const tile={...world.at(...from),fourLane:false};
 return {tile,roadPlace:(x,y)=>pedestrianRoadPlace(tile,x,y)};
};
test('two-lane profile: clear side approach replaces the all-lane baseline',()=>{
 for(const {y,key,kind,phase} of cases){
  const from=[8095130,y],to=[8095410,y],{tile,roadPlace}=narrow(from);
  assert.equal(tile.key,key);
  assert.equal(tile.rural,true);
  assert.equal(countryClass(Math.round(tile.y/720)),kind);
  const staticEdge=swept(),old=findFootPath(from,to,{width:world.w,cell:10,maxNodes:3500,passable:walkable,
   edgePassable:staticEdge,costAt:(x,y)=>onRoad(tile,x,y)?7:0});
  assert.equal(old.length,29);
  assert.ok(old.every(p=>roadPlace(...p)==='road'));
  let bodies=observed(tile,phase);
  if(kind==='access'){
   // At the old sample both the direct route and the final return from
   // the verge are blocked. Wait until the latter actually clears.
   assert.ok(pedestrianVehicleBlocked(bodies,...from,...to));
   assert.equal(roadsideWalkingPath(from,to,{roadPlace,edgePassable:swept(bodies)}),null);
   bodies=observed(tile,12200);
  }
  const edgePassable=swept(bodies),stats={sweeps:0};
  if(phase!==undefined)assert.ok(pedestrianVehicleBlocked(bodies,...from,...to),'the same rendered car must physically block the direct route');
  const path=roadsideWalkingPath(from,to,{roadPlace,edgePassable:(...args)=>{stats.sweeps++;return edgePassable(...args)}});
  assert.equal(path.length,3);assert.deepEqual(path.at(-1),to);
  assert.ok(pathSafe(from,path,edgePassable));
  assert.ok(path.slice(0,2).every(p=>roadPlace(...p)===null));
  assert.ok(stats.sweeps<=6,'do not search a huge new grid on a live frame');
  const proof=longWalkingConnection({x:from[0],y:from[1]},{x:to[0],y:to[1]},{width:world.w,walkable,
    roadway:(x,y)=>roadPlace(x,y)==='road'?1:0});
  assert.ok(pathSafe(from,proof.points,staticEdge));
  assert.deepEqual(proof.points.at(-1),to);
  assert.equal(physicalLength(from,proof.points),proof.distance);
  assert.equal(proof.comparisonDistance,280);
  assert.equal(proof.distance,440);
 }
});

test('ordinary unobstructed ground stays direct; no unobstructed side means normal wait; waypoint chunks need not re-enter the lane',()=>{
 const y=cases[0].y,from=[8095130,y],to=[8095410,y],edgePassable=swept();
 const {roadPlace}=narrow(from);
 const points=roadsideWalkingPath([from[0],from[1]+80],[to[0],to[1]+80],{roadPlace,edgePassable});
 assert.equal(points,null);
 assert.equal(roadsideWalkingPath(from,to,{roadPlace,edgePassable:(a,b,u,v)=>b===v&&v===y}),null);
 const far={x:from[0]+1200,y},calls=[];
 const chunk=nextFootSegment({from,target:far,maxSpan:280,plan:(x,v)=>{
  calls.push([x,v]);return roadsideWalkingPath(from,[x,v],{roadPlace,edgePassable,keepOnSide:true})
 }});
 assert.equal(calls.length,1);
 assert.ok(chunk);
 assert.ok(pathSafe(from,chunk,edgePassable));
 assert.equal(chunk.at(-1)[0],to[0]);
 assert.equal(roadPlace(...chunk.at(-1)),null);
});

test('an actual painted zebra replaces an unmarked cross-lane shortcut where the curb connects',()=>{
 const from=[7894086,8350045],to=[7894086,8350195],edgePassable=swept();
 assert.equal(world.at(...from).key,241573310);
 assert.equal(roadPlace(from[0],8350120),'road');
 const p=roadsideWalkingPath(from,to,{roadPlace,edgePassable});
 assert.ok(pathSafe(from,p,edgePassable));
 assert.deepEqual(p,[[7894006,8350045],[7894006,8350195],to]);
 assert.equal(roadPlace(p[0][0],8350120),'zebra');
 // A car occupying any actual crossing leg is still an obstruction.
 const guarded=(a,b,u,v)=>u!==p[0][0]&&a!==p[0][0]&&edgePassable(a,b,u,v);
 const rejected=roadsideWalkingPath(from,to,{roadPlace,edgePassable:guarded});
 assert.notDeepEqual(rejected,p);
});

test('two-lane 28.9km navigation preserves its far target while its first walking segment stays on the nearby verge',()=>{
 const y=cases[0].y,from=[8095130,y],far={x:from[0]+693600,y},attempts=[];
 const {tile,roadPlace}=narrow(from);
 const bodies=observed(tile,cases[0].phase),edgePassable=swept(bodies);
 const path=nextFootSegment({from,target:far,plan:(x,v)=>{
  attempts.push([x,v]);return roadsideWalkingPath(from,[x,v],{roadPlace,edgePassable,keepOnSide:true})
 }});
 assert.deepEqual(far,{x:8788730,y:8401240});
 // Default engine tried the actual 1350u intermediate point, not a test
 // caller's artificially shortened segment or a replacement destination.
 assert.deepEqual(attempts,[[from[0]+1350,y]]);
 assert.deepEqual(path,[[8095130,8401320],[8095410,8401320]]);
 assert.ok(pathSafe(from,path,edgePassable));
 assert.equal(roadPlace(...path.at(-1)),null);
});
