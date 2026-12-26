import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import * as guide from '../site/city2d-journey-guide.js';
import * as streets from '../site/city2d-streets.js';
import {nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
import {flows,roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding} from '../site/city2d-traffic.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=expand(region(simulate(0)),0,()=>{});
const target={x:7013368,y:7837536,name:'松泽市中心医院',mode:'步行'};
const from=[7012591,7842093],tile=world.at(...from);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const roadPlace=(x,y)=>streets.pedestrianRoadPlace(world.at(x,y),x,y);
const swept=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function startFootSegment(target){'),source.indexOf('function updateBridgeApproach(manual){'));
function client(point,bodies=[]){
 const state={...guide,...streets,nextProvenWalkingChunk,x:point[0],y:point[1],watching:false,roadBodies:bodies,roadWalkers:[],world,walkable,
  pedestrianVehicleBlocked,occupiedLanding,world63OwnerPlay:true,waypoint:{mode:'步行'},silverRightSurvey:{relevant:()=>false},
  nav:'',path:[],curbEgressPath:null,refresh(){},performance:{now:()=>0},UI_PATH_SLICE_MS:14};
 // Deterministic offline pathfinding; exercise full bounded node budgets
 // without pretending the lack of wall-clock timeout is browser performance.
 state.route=(x,y,o)=>guide.findFootPath([state.x,state.y],[x,y],{...o,width:world.w,deadline:null});
 return{state,start:runInNewContext(fn+'\nstartFootSegment',state)};
}
test('R478 actual saved feet already have a 5u approach to a surveyed crossing; obstruction remains authoritative',()=>{
 assert.equal(tile.key,226866987);assert.equal(roadPlace(...from),'road');
 const a=[7012586,7842093],p=[7012586,7842121];
 assert.equal(roadPlace(...a),'zebra');assert.equal(roadPlace(...p),null);
 const c=client(from),path=c.start(target);
 assert.deepEqual(JSON.parse(JSON.stringify(path)),[a,p]);assert.deepEqual([c.state.x,c.state.y],from);
 let open=0,wait=0;
 for(let t=0;t<120000;t+=125){const bodies=flows(tile,t).map(car=>({...roadVehicleFootprint(car),level:'surface'})),edge=(...v)=>swept(...v)&&!pedestrianVehicleBlocked(bodies,...v);const r=streets.surveyedZebraExit(tile,from,{groundPassable:swept,edgePassable:edge,nearbyRoad:true});if(r?.waiting)wait++;else if(r?.point){open++;assert.ok(edge(...from,...r.approach));assert.ok(edge(...r.approach,...r.point))}}
 assert.ok(open>0&&wait>0);assert.equal(open+wait,960);console.log({open,wait});
});
test('when the bounded search exhausts, prefer a swept 128u frontage over the 28u direct bearing that drifts into the road',()=>{
 const point=[7012591.035991912,7841785.456601781],c=client(point);
 const d=Math.hypot(target.x-point[0],target.y-point[1]),oldStep=[point[0]+28*(target.x-point[0])/d,point[1]+28*(target.y-point[1])/d];
 assert.equal(roadPlace(...point),null);assert.equal(roadPlace(...oldStep),'road');
 const path=c.start(target);assert.deepEqual(JSON.parse(JSON.stringify(path)),[[point[0],point[1]-128]]);
 assert.equal(roadPlace(...path.at(-1)),null);assert.ok(swept(...point,...path.at(-1)));
});
test('actual generated map reaches hospital from saved feet without ordinary-road segment endpoints',()=>{
 const c=client(from);let completed=false,legs=0;
 for(;legs<14;legs++){
  const before=[c.state.x,c.state.y],path=c.start(target);
  assert.ok(path?.length,'no static planning dead end at '+before.join(','));
  const end=path.at(-1);assert.notEqual(roadPlace(...end),'road','avoid a new intermediate lane stop');
  assert.deepEqual([c.state.x,c.state.y],before,'planner does not move the character');
  // All actual planned legs use the existing two-unit ground sweep.
  for(let i=0;i<path.length;i++)assert.ok(swept(...(i?path[i-1]:before),...path[i]));
  [c.state.x,c.state.y]=end;c.state.path=[];
  if(Math.hypot(target.x-end[0],target.y-end[1])<16){completed=true;break}
 }
 assert.equal(completed,true);assert.ok(legs<11);
});