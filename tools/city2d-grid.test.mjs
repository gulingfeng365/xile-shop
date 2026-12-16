import test from 'node:test';
import assert from 'node:assert/strict';
import {across,north,deep,blockKey,legacyBlock,blockCoords,metresFor,kmh,kilometres,pixelsPerKm,speed} from '../site/city2d-grid.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {wilds,capitals} from '../site/city2d-cities.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {roomTile} from '../site/city2d-routine.js';

test('all old row keys and all four expanded edges round-trip without aliasing',()=>{
 assert.equal(across*width/pixelsPerKm,352.8);
 assert.equal(Math.round(across*width/speed/60),214);
 for(let j=-north;j<deep;j++){
  for(const i of [0,3359,3360,across-1]){
   const key=blockKey(i,j);
   if(i<3360&&j>=-1310&&j<2610)assert.equal(key,10000+i+3360*(j<0?2609-j:j));
   assert.deepEqual(blockCoords(key),{i,j})
  }
 }
 assert.equal(blockCoords(blockKey(across-1,deep-1)+1),undefined)
});
test('reserves stay uninhabited after growth and the ten centers still resolve',()=>{
 const map=expand(region(simulate(0)),30,()=>{});
 for(const {i,j,name} of wilds){
  for(let u=Math.max(i-3,0);u<=Math.min(i+3,across-1);u++)
   for(let v=Math.max(j-3,-north);v<=Math.min(j+3,deep-1);v++){
    const tile=map.at(u*width,originY(v));
    if(legacyBlock(u,v)){assert.ok(!tile.wilderness);continue}
    assert.equal(tile.area,name);
    assert.ok(tile.wilderness&&tile.lots.every(l=>!l.use));
    assert.deepEqual(outsideCrowd(tile,0),[]);
    assert.ok(tile.trees.length||tile.lots.some(l=>l.terrain==='farmland'||l.terrain==='waterfront'))
   }
 }
 for(const {i,j} of capitals){
  const tile=map.at(i*width,originY(j));
  assert.ok(!tile.wilderness);
  for(const lot of tile.lots)if(lot.use)assert.equal(roomTile(map,lot.plotId+':1')?.key,tile.key)
 }
});
test('car, garage, navigation and distance audit use a common real-time scale',()=>{
 assert.equal(kmh(660),99);
 assert.equal(kilometres(660*3600),99);
 assert.equal(metresFor(24),1);
 assert.equal(kilometres(840),0.035)
});
