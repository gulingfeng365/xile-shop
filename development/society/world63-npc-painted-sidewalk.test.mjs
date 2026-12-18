
import {region,simulate,originY,row,column} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,layout,localFootwaySpan} from '../../site/city2d-streets.js';
import {identity,locate,routinePhase,routineScene,sidewalk} from '../../site/city2d-routine.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});

import assert from 'node:assert/strict';
import test from 'node:test';
const a=[7894104,8347136],b=[7894489,8347136],oldY=8347175,now=450000;
const npc=identity('local-9397-11593-1');
const t=world.at(...a),u=world.at(...b);
assert.equal(t.key,241489994);assert.equal(u.key,241489995);
const road=(map,x,y)=>pedestrianRoadPlace(map.at(x,y),x,y);
function onStrip(map,x,y){
 const tile=map.at(x,y),span=localFootwaySpan(tile,'horizontal',x-tile.x,-1);
 return span&&y>=tile.y+span[0]&&y<=tile.y+span[1]
}
test('same NPC and clock minute use the continuous painted north footway in place of the lane',()=>{
 const plan=sidewalk(world,a,b);
 assert.equal(plan.pts.length,4);
 assert.deepEqual(plan.pts[0],a);assert.deepEqual(plan.pts.at(-1),b);
 const p=routineScene(world,[t,u],'street',[],now,{}).find(p=>p.id===npc.id);
 const q=routineScene(world,[t,u],'street',[],now+10000,{}).find(p=>p.id===npc.id);
 assert.ok(p&&q);assert.equal(p.y,q.y);assert.ok(q.x>p.x);
 const v=locate(world,npc,now,[],{});
 assert.deepEqual(v.door,b);assert.deepEqual([p.x,p.y],[v.x,v.y]);assert.equal(routinePhase(npc,now).index,0);
 assert.deepEqual(p.door,b);assert.equal(p.y,8347162);
 for(let x=a[0];x<=b[0];x++){
  assert.equal(!!onStrip(world,x,p.y),true);
  assert.equal(road(world,x,p.y),null);
  assert.equal(blocker('street',x,p.y,world,true),undefined);
 }
});
test('same old route stays when the painted sidewalk is blocked, never pretend the obstruction is passable',()=>{
 const wall={...u,boxes:[...u.boxes,[25,190,40,14,'fixture wall']]};
 const map={...world,at(x,y){const z=world.at(x,y);return z?.key===u.key?wall:z}};
 assert.ok(blocker('street',u.x+45,8347162,map,true));
 const plan=sidewalk(map,a,b);assert.equal(plan.pts[1][1],oldY);
 assert.equal(road(map,7894124,oldY),'road');
});

test('a tile with a water boundary does not enter the road-to-sidewalk preference',()=>{
 const wet={...u,water:[700,100,6,6]};
 const map={...world,at(x,y){const z=world.at(x,y);return z?.key===u.key?wet:z}};
 assert.ok(map.at(...b).water);
 assert.equal(sidewalk(map,a,b).pts[1][1],oldY);
});
