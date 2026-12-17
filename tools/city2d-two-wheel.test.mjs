import assert from 'node:assert/strict';
import test from 'node:test';
import {twoWheelTypes,createTwoWheelRack,cycleCanMount,cycleCanDismount,advanceCycle} from '../site/city2d-two-wheel.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {driveSurface} from '../site/city2d-drive-ground.js';

const layout=createTwoWheelRack(coreX,coreY),bike=layout[0],home={x:coreX+160,y:coreY+200};
const permission={walkable:()=>true,clear:()=>true};
const world=expand(region(simulate(0)),0,()=>{});
test('three real distinct sidewalk parking positions; no mount from spawn or through a blocker',()=>{
 assert.deepEqual(layout.map(v=>v.id),['bike','ebike','moto']);
 for(const v of layout){
  assert.equal(driveSurface(world.at(v.x,v.y),v.x,v.y),'sidewalk');
  assert.equal(blocker('street',v.x,v.y,world,true),undefined);
  const shape=twoWheelTypes[v.id];
  for(const dx of [-shape.length+2,0,shape.length-2])for(const dy of [-shape.width,0,shape.width])assert.equal(blocker('street',v.x+dx,v.y+dy,world,false),undefined);
  assert.equal(cycleCanMount(v,home,permission),false);
  assert.equal(cycleCanMount(v,{x:v.x,y:v.y+19}, {walkable:(x,y)=>!blocker('street',x,y,world,true),clear:()=>true}),true);
 }
 assert.equal(cycleCanMount(bike,{x:bike.x,y:bike.y+19},{...permission,clear:()=>false}),false)
});
test('movement is collision-safe, with three different pace/acceleration curves and slower sidewalks',()=>{
 const steps=(v,surface='paved')=>{for(let i=0;i<40;i++)v=advanceCycle(v,{x:1,y:0},.04,{surface:()=>surface,clear:()=>true});return v;};
 assert.deepEqual(layout.map(v=>Math.round(steps(v).speed)),[150,210,350]);
 assert.ok(steps(layout[2]).x>steps(layout[1]).x&&steps(layout[1]).x>steps(layout[0]).x);
 assert.ok(steps(layout[2],'sidewalk').speed<steps(layout[2]).speed);
 const muzzle=steps(layout[2]);
 const stop=advanceCycle(muzzle,{x:1,y:0},.04,{surface:()=> 'paved',clear:(a,b)=>b.x<=muzzle.x+3.1});
 assert.equal(stop.speed,0);assert.equal(stop.blocked,true);assert.equal(stop.x,muzzle.x+3);
 const brake=advanceCycle(muzzle,{x:0,y:0,brake:true},.04,{surface:()=> 'paved',clear:()=>true});
 assert.ok(brake.speed<muzzle.speed);
 assert.ok(muzzle.speed<=twoWheelTypes.moto.top)
});
test('dismount requires low speed and physically free side',()=>{
 assert.equal(cycleCanDismount({...bike,speed:60},permission),null);
 assert.equal(cycleCanDismount(bike,{walkable:()=>false}),null);
 assert.deepEqual(cycleCanDismount(bike,{walkable:(x,y)=>y>bike.y}),[bike.x,bike.y+19]);
});
