import {layout as streetLayout,localFootwaySpan} from '../site/city2d-streets.js';
import {surveyedRuralShoulderPath,createProgressFootQueue} from '../site/city2d-journey-guide.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,surveyedZebraExit,surveyedCurbExit} from '../site/city2d-streets.js';
import {flows,roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding} from '../site/city2d-traffic.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=expand(region(simulate(0)),0,()=>{});
const from=[7012633,7843552],target={name:'松泽市中心医院',x:7013368,y:7837536,mode:'步行'};
const tile=world.at(...from),approach=[7012633,7843554],west=[7012579,7843554];
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const groundPassable=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const edge=bodies=>(...v)=>groundPassable(...v)&&!pedestrianVehicleBlocked(bodies,...v);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('const footEscapeQueue='),source.indexOf('function updateBridgeApproach(manual){'));
function client(bodies=[]){
 const state={streetLayout,localFootwaySpan,surveyedRuralShoulderPath,createProgressFootQueue,
  x:from[0],y:from[1],watching:false,pedestrianRoadFramePending:false,outerCrossings:[],roadBodies:bodies,roadWalkers:[],world,walkable,
  pedestrianVehicleBlocked,occupiedLanding,surveyedZebraExit,pedestrianRoadPlace,pedestrianWalkingPenalty,world63OwnerPlay:true,
  waypoint:{mode:'步行'},silverRightSurvey:{relevant:()=>false},nav:'',path:[],curbEgressPath:null,refresh(){},performance};
 return {state,start:runInNewContext(fn+'\nstartFootSegment',state)};
}
test('actual R475 QA feet are two map units outside a real zebra; choose the existing swept west footway even though it briefly increases distance',()=>{
 assert.equal(tile.key,226908645);assert.equal(pedestrianRoadPlace(tile,...from),'road');
 assert.equal(pedestrianRoadPlace(tile,...approach),'zebra');assert.equal(pedestrianRoadPlace(tile,...west),null);
 assert.equal(surveyedCurbExit(tile,from,target,groundPassable),null);
 assert.equal(surveyedZebraExit(tile,from,{groundPassable,edgePassable:groundPassable}),null,'old zebra-only entry unchanged without opt-in');
 assert.deepEqual(surveyedZebraExit(tile,from,{groundPassable,edgePassable:groundPassable,nearbyRoad:true}),{point:west,approach,waiting:false});
 const c=client(),path=c.start(target);
 assert.deepEqual(JSON.parse(JSON.stringify(path)),[approach,west]);assert.deepEqual([c.state.x,c.state.y],from);
 assert.equal(c.state.curbEgressPath,path);
 let ordinary=0;
 for(const [a,b] of [[from,approach],[approach,west]]){
  const distance=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.ceil(distance*2);
  for(let i=1;i<=n;i++){const f=i/n,x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f;assert.ok(walkable(x,y));if(pedestrianRoadPlace(tile,x,y)==='road')ordinary+=distance/n}
 }
 assert.ok(ordinary<=8);
});
test('480 actual generated vehicle phases preserve both collision sweeps; if occupied, hold the route instead of inventing a shortcut',()=>{
 let open=0,blocked=0;
 for(let t=0;t<60000;t+=125){
  const bodies=flows(tile,t).map(car=>({...roadVehicleFootprint(car),level:'surface'}));
  const v=surveyedZebraExit(tile,from,{groundPassable,edgePassable:edge(bodies),nearbyRoad:true});
  if(v?.waiting){blocked++;if(!occupiedLanding(bodies,...from)){const c=client(bodies);assert.equal(c.start(target),null);assert.deepEqual([c.state.x,c.state.y],from)}}
  else if(v?.point){open++;assert.ok(edge(bodies)(...from,...v.approach));assert.ok(edge(bodies)(...v.approach,...v.point))}
 }
 assert.equal(open+blocked,480);assert.ok(open&&blocked);console.log({open,blocked});
});
test('outside the narrow eight-unit approach, leave existing route planning alone',()=>{
 assert.equal(surveyedZebraExit(tile,[from[0],from[1]-20],{groundPassable,edgePassable:groundPassable,nearbyRoad:true}),null);
});