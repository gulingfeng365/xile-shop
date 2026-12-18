import assert from 'node:assert/strict';
import test from 'node:test';
import {anchors,coreI,coreJ} from '../site/city2d-grid.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';

const shape=tile=>({x:tile.x,y:tile.y,streetLights:(tile.streetLights??[]).map(
 ({x,y,height,reach})=>({x,y,height,reach}))});
const make=()=>{
 const world=region(simulate(12)),events=[];
 expand(world,12,(t,on)=>events.push([t.key,on]));
 return {world,events};
};
const locate=(w,i,j)=>w.at(i*width,originY(j));

test('detached cold, live cold and live warm lights are identical without live registration or door writes',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const {world,events}=make(),control=make();
 const beforeDoors=[...world.venues.entries()];
 const places=[...anchors.slice(1,8),[coreI+80,coreJ+1],[coreI+25,coreJ-1]];
 let lit=0;
 for(const [i,j] of places){
  const detached=world.readStreetLightGeometry(i,j);
  assert.ok(detached, 'expected a detached non-core tile at '+i+','+j);
  const cold=locate(control.world,i,j),warm=locate(control.world,i,j);
  assert.equal(cold,warm);
  assert.deepEqual(detached,shape(cold));assert.deepEqual(detached,shape(warm));
  if(detached.streetLights.length)lit++;
 }
 assert.ok(lit>0);
 assert.deepEqual(events,[]);assert.deepEqual([...world.venues.entries()],beforeDoors);
});

test('cold preview cannot evict a live map tile or modify the warm light data',()=>{
 const {world,events}=make(),row=coreJ+30,start=coreI+50;
 const first=locate(world,start,row);
 for(let k=1;k<256;k++)locate(world,start+k,row);
 assert.equal(events.length,256);
 const before=[...world.venues.entries()];
 assert.ok(world.readStreetLightGeometry(start+256,row));
 assert.equal(locate(world,start,row),first);
 const warm=world.readStreetLightGeometry(start,row);
 assert.ok(Object.isFrozen(warm.streetLights));
 assert.deepEqual(warm,shape(first));
 assert.deepEqual([...world.venues.entries()],before);
 assert.equal(events.length,256);
});

test('unprepared core and out-of-range cells never use the live generator',()=>{
 const {world,events}=make();
 assert.equal(world.readStreetLightGeometry(coreI,coreJ),undefined);
 assert.equal(world.readStreetLightGeometry(-1,coreJ),undefined);
 assert.equal(world.readStreetLightGeometry(coreI,NaN),undefined);
 const core=locate(world,coreI,coreJ);
 assert.deepEqual(world.readStreetLightGeometry(coreI,coreJ),shape(core));
 assert.deepEqual(events,[]);
});
