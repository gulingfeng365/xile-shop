import test from 'node:test';
import assert from 'node:assert/strict';
import {airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {testMap} from '../air/fixture.mjs';

test('all 20 aviation express shafts block both directions and retain the street projection',async()=>{
 const view=await testMap();
 const world=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
 assert.equal(airports.length,20);
 for(const site of airports){
  const {i,j,key,rect:[x,y,w,h]}=site.dock;
  const street=streetGround(await view.district(site.fieldDistrict,view.pin),world);
  const tile=world.at(x,y),ground=street.lookup(i,j);
  assert.equal(ground.changed,false);assert.equal(ground.tile.key,key);
  assert.equal(ground.tile.airfieldShaft.id,site.dock.id);
  assert.equal(ground.tile.boxes.length,tile.boxes.length+1);
  assert.deepEqual(ground.tile.boxes.at(-1),[x-tile.x,y-tile.y,w,h,'airfield-shaft']);
  const cx=x+w/2,cy=y+h/2;
  for(const [a,b] of [[[cx,cy],[cx,cy]],[[x-8,cy],[x+w+8,cy]],[[cx,y-8],[cx,y+h+8]]]){
   for(const r of [6,19,24]){
    assert.equal(street.clear(a,b,r),false);
    assert.equal(street.clear(b,a,r),false);
   }
  }
  street.invalidate();
  assert.equal(street.lookup(i,j).tile.boxes.length,tile.boxes.length+1);
 }
});
