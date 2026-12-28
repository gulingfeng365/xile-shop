import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {pedestrianRoadPlace,layout,localFootwaySpan} from '../../site/city2d-streets.js';
import {streetTrafficPace} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {flows,pedestrianVehicleBlocked,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {roadsideWalkingPath} from '../../site/city2d-journey-guide-old.js';
import {surveyedRuralShoulderPath,nextFootSegment} from '../../site/city2d-journey-guide.js';
const world=expand(region(simulate(0)),0,()=>{});
const roadPlace=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const groundPassable=(a,b,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));for(let i=0;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;return true};
const swept=bodies=>(a,b,u,v)=>!pedestrianVehicleBlocked(bodies,a,b,u,v)&&groundPassable(a,b,u,v);
const cases=[
 {y:8401240,key:243052409,phase:11800},
 {y:8407000,key:243219041,phase:25000},
 {y:8412760,key:243385673}
];
test('actual R830 three widened rural approaches use painted shoulder, stop before junction, do not invent route',()=>{
 const stats=[];
 for(const {y,key,phase} of cases){
  const from=[8095130,y],oldGoal=[from[0]+1350,y],target=Object.freeze({x:from[0]+693600,y});
  const tile=world.at(...from);assert.equal(tile.key,key);assert.ok(tile.rural&&tile.fourLane);
  const bodies=phase===undefined?[]:flows(tile,phase/streetTrafficPace).map(roadVehicleFootprint).filter(Boolean);
  const edgePassable=swept(bodies),opts={layout,localFootwaySpan,roadPlace,groundPassable,edgePassable};
  assert.equal(roadsideWalkingPath(from,oldGoal,{roadPlace,edgePassable,keepOnSide:true}),null,'old long generic fails');
  const res=surveyedRuralShoulderPath(tile,from,target,opts);
  assert.ok(res?.path,JSON.stringify({key,res}));assert.equal(res.waiting,false);
  const [entry,finish]=res.path;assert.equal(entry[0],from[0]);assert.equal(Math.abs(entry[1]-y),161);assert.equal(finish[0],8095339);assert.equal(finish[1],entry[1]);
  assert.ok(edgePassable(...from,...entry)&&edgePassable(...entry,...finish));
  assert.equal(roadPlace(...entry),null);assert.equal(roadPlace(...finish),null);
  assert.equal(roadPlace(from[0]+280,entry[1]),'road','cannot finish nominal 280 into transverse road');
  const actualGain=Math.hypot(target.x-from[0],target.y-from[1])-Math.hypot(target.x-finish[0],target.y-finish[1]);assert.ok(actualGain>200);
  assert.deepEqual(target,{x:8788730,y});
  assert.equal(surveyedRuralShoulderPath(tile,from,target,{...opts,edgePassable:()=>false}).waiting,true);
  assert.equal(surveyedRuralShoulderPath(tile,from,target,{...opts,groundPassable:()=>false}),null);
  for(const guard of ['water','lake','harbor','avenue','network','busCourt','place'])assert.equal(surveyedRuralShoulderPath({...tile,[guard]:true},from,target,opts),null);
  assert.equal(surveyedRuralShoulderPath({...tile,fourLane:false},from,target,opts),null);
  assert.equal(surveyedRuralShoulderPath(tile,from,{...target,exactBusPoint:true},opts),null);
  assert.equal(surveyedRuralShoulderPath(tile,from,{x:from[0],y:y+65},opts),null);
  stats.push({key,phase:phase??null,entryOffset:entry[1]-y,advance:finish[0]-from[0],waitWhenBlocked:true});
 }
 console.log(JSON.stringify({stats,formalWrites:0}));
});
