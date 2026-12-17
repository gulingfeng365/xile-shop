import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {blocker,streetStops,suppressPassByPrompt,hasWalkingGuide,walkingRouteHint} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

test('running past a station does not announce arrival or give up the destination',()=>{
 const context={official:true,outside:true,manual:true};
 for(const id of ['bus','stop1697'])assert.ok(suppressPassByPrompt(id,context));
 assert.equal(suppressPassByPrompt('district-0-1',context),false);
 for(const key of ['official','outside','manual'])
  assert.equal(suppressPassByPrompt('stop1697',{...context,[key]:false}),false);
});

test('the top card keeps the active navigation cue across a blank retry frame at a bus stop',()=>{
 const official=true,localHint='选择线路。';
 for(const mode of ['步行','公交','地铁','有轨电车','高铁','航空'])for(const pathLength of [12,0,2]){
  const marker={transit:true,mode,name:'正式目的地'};
  assert.equal(hasWalkingGuide(official,marker),true);
  assert.equal(walkingRouteHint({official,marker,pathLength,localHint}),'可切换跑步或慢走，也可手动接管。');
 }
 assert.equal(walkingRouteHint({official,marker:null,pathLength:0,localHint}),localHint);
});
test('pedestrians pass under the bus sign at the screenshot block, but still collide with its pole',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const tile=w.at(9354*width,originY(11607));assert.equal(tile.key,1697);
 const [x,y,name,label,hit]=tile.stops['stop'+tile.key];
 assert.deepEqual([x,y],[7857660,8357249]);assert.equal(name,'公交站');assert.equal(label,'查看公交站牌');
 assert.deepEqual(hit,[x-18,y-63,48,43]);
 const clear=(u,v)=>!blocker('street',u,v,w,true);
 const from={x:x+22,y:y+10},to={x:x+22,y:y-22};
 // This path is just beside the pole and inside the old 29u interaction radius.
 assert.equal(walkingConnectionDistance(from,to,{width:w.w,walkable:clear}),32);
 assert.ok(Math.hypot(from.x-x,from.y-y)<29);
 assert.equal(blocker('street',x+4,y-20,w,true),'metal');
 assert.equal(blocker('street',x+22,y-23,w,false),'metal');
});
