import {layout as streetLayout,localFootwaySpan} from '../site/city2d-streets.js';
import {surveyedRuralShoulderPath,createProgressFootQueue} from '../site/city2d-journey-guide.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty,surveyedZebraExit} from '../site/city2d-streets.js';
import {flows,roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding} from '../site/city2d-traffic.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const world=expand(region(simulate(0)),0,()=>{}),tile=world.at(8349*width,originY(10898));
const from=[7013600,7846832],west=[7013419,7846832],east=[7013741,7846832];
const hospital={name:'松泽市中心医院',x:7013368,y:7837536,mode:'步行'};
// Actual generated four-lane tile, actual traffic phase. These are bounded
// sampled fixture feet, not a claim about a real player's server position.
const bodies=flows(tile,13920).map(car=>({...roadVehicleFootprint(car),level:'surface'}));
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const groundPassable=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const edge=traffic=>(...a)=>groundPassable(...a)&&!pedestrianVehicleBlocked(traffic,...a);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('const footEscapeQueue='),source.indexOf('function updateBridgeApproach(manual){'));
function client(traffic){
 const state={streetLayout,localFootwaySpan,surveyedRuralShoulderPath,createProgressFootQueue,
  x:from[0],y:from[1],watching:false,pedestrianRoadFramePending:false,outerCrossings:[],roadBodies:traffic,roadWalkers:[],world,walkable,
  pedestrianVehicleBlocked,occupiedLanding,surveyedZebraExit,pedestrianRoadPlace,pedestrianWalkingPenalty,world63OwnerPlay:true,
  waypoint:{mode:'步行'},silverRightSurvey:{relevant:()=>false},nav:'',path:[],curbEgressPath:null,refresh(){},performance};
 return {state,start:runInNewContext(fn+'\nstartFootSegment',state)};
}
test('actual north-side zebra at 8349/10898 exits west when closer east exit is occupied by real generated traffic',()=>{
 assert.equal(tile.key,227012791);assert.equal(tile.fourLane,true);
 assert.equal(pedestrianRoadPlace(tile,...from),'zebra');assert.equal(pedestrianRoadPlace(tile,...west),null);assert.equal(pedestrianRoadPlace(tile,...east),null);
 assert.equal(occupiedLanding(bodies,...from),false);
 assert.ok(edge(bodies)(...from,...west));assert.equal(edge(bodies)(...from,...east),false);
 assert.deepEqual(surveyedZebraExit(tile,from,{groundPassable,edgePassable:groundPassable}),{point:east,waiting:false},'nearest wins when genuinely open');
 assert.deepEqual(surveyedZebraExit(tile,from,{groundPassable,edgePassable:edge(bodies)}),{point:west,waiting:false},'farther existing surveyed exit is better than standing in a blocked crossing');
 const c=client(bodies),target={...hospital,walkingProof:{points:[hospital.x,hospital.y]}},proof=structuredClone(target.walkingProof);
 const path=c.start(target);
 assert.deepEqual(Array.from(path[0]),west);assert.equal(c.state.curbEgressPath,path);
 assert.deepEqual([c.state.x,c.state.y],from,'planning never changes physical feet');assert.deepEqual(target.walkingProof,proof,'retain existing route target and proof');
 const length=Math.hypot(west[0]-from[0],west[1]-from[1]);let ordinary=0;
 for(let i=1;i<=Math.ceil(length*2);i++){
  const f=i/Math.ceil(length*2),a=from[0]+(west[0]-from[0])*f,b=from[1]+(west[1]-from[1])*f;
  assert.ok(walkable(a,b));if(pedestrianRoadPlace(tile,a,b)==='road')ordinary+=length/Math.ceil(length*2);
 }
 assert.ok(ordinary<=8,'no invented unmarked-lane traversal');
});
test('both actual surveyed ends occupied must remain blocked; never skip swept vehicle collision',()=>{
 const body={...roadVehicleFootprint({x:tile.x+312,y:tile.y+272,angle:Math.PI/2,shape:'heavy'}),level:'surface'};
 // The second painted exit admits a bounded sidestep even when both
 // straight exits are blocked. Check its two sweeps before closing it.
 const direct=[...bodies,body];
 assert.equal(edge(direct)(...from,...west),false);assert.equal(edge(direct)(...from,...east),false);
 const detour=surveyedZebraExit(tile,from,{groundPassable,edgePassable:edge(direct)});
 assert(detour.approach&&detour.point&&!detour.waiting);
 assert(edge(direct)(...from,...detour.approach)&&edge(direct)(...detour.approach,...detour.point));
 assert.equal(pedestrianRoadPlace(tile,...detour.approach),'zebra');
 assert.equal(pedestrianRoadPlace(tile,...detour.point),null);
 const eastCar={...roadVehicleFootprint({x:tile.x+528,y:from[1],angle:-Math.PI/2,shape:'sedan'}),level:'surface'};
 const blocked=[...direct,eastCar];
 assert.equal(occupiedLanding(blocked,...from),false);
 assert.deepEqual(surveyedZebraExit(tile,from,{groundPassable,edgePassable:edge(blocked)}),{point:null,waiting:true});
 const c=client(blocked);assert.equal(c.start(hospital),null);assert.deepEqual(c.state.path,[]);assert.deepEqual([c.state.x,c.state.y],from);
});
