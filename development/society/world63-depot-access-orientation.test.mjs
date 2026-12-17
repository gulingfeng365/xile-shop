import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {driveSurface} from '../../site/city2d-drive-ground.js';
import {apartment} from '../../site/city2d-atlas.js';
import {parkingBays} from '../../site/city2d-streets.js';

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
