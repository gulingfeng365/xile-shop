import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,driveSurface,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {apartment} from '../../site/city2d-atlas.js';
import {parkingBays} from '../../site/city2d-streets.js';

import {address} from '../../site/city2d-jobs.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {blocker} from '../../site/city2d-geometry.js';

const world=()=>{assert.equal(process.env.CITY_NATIONAL,'1');const w=region(simulate(0));expand(w,0,()=>{});return w};
test('verified freight access reaches the paved road, not the pedestrian threshold, in all cities',()=>{
 const w=world();let north=0,south=0;
 for(let city=0;city<63;city++){
  const {point,apron}=freightPickupCounter(w,'district-'+city+'-8');
  const {x,y,heading,access}=apron;
  assert.notDeepEqual([access.x,access.y],point);
  assert.equal(driveSurface(w.at(access.x,access.y),access.x,access.y),'paved');
  assert.equal(x<access.x&&y===access.y&&heading===0,true);
  if(y<point[1])north++;else if(y>point[1])south++;
 }
 assert.deepEqual({north,south},{north:62,south:1})
});
test('same-city verified pedestrian apartment doorway does not register a parking bay',()=>{
 const w=world(),home=apartment(18),block=w.at(home.i*width,originY(home.j));
 assert.equal(home.city,0);
 assert.deepEqual(block.stops[home.id].slice(0,3),[7903376,8358680,'杏花苑']);
 assert.deepEqual(parkingBays(block),[])
});

test('four relocated pedestrian thresholds do not move the freight bay, lane or verified sedan approach',()=>{
 for(const city of [0,2]){
  const id='district-'+city+'-8',model=fleet.findIndex(v=>v[4]==='sedan'),spec=models[fleet[model][4]];
  const a=address(city,8);
  const lookup=w=>w.at(a.i*width,originY(a.j));
  const old=world(),before=chooseRegisteredDepotBay(old,{city,model}).pickup;
  assert.equal(before.source,'freight-apron');
  // Fresh map each case: the apron WeakMap must not hide dependency on the old doors.
  for(const [dx,dy] of [[-16,0],[16,0],[0,-16],[0,16]]){
   const w=world(),tile=lookup(w),point=tile.stops[id],replacement=[point[0]+dx,point[1]+dy];
   tile.stops[id]=[...replacement,...point.slice(2)];
   const after=chooseRegisteredDepotBay(w,{city,model}).pickup;
   assert.deepEqual({x:after.x,y:after.y,heading:after.heading,access:after.access,door:after.door},
                    {x:before.x,y:before.y,heading:before.heading,access:before.access,door:before.door});
   assert.ok(vehicleDoor(after,after.door.x,after.door.y,{
    halfWidth:spec[1],walkable:(x,y)=>!blocker('street',x,y,w,true),
    clear:(x,y,heading)=>clearDriveHull(w,spec,x,y,heading)
   }));
  }
 }
});
