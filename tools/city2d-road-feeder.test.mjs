import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {streetReplay} from '../site/city2d-road-view.js';

for(const [name,city,ward,i,j,minExit] of [
 ['Dengyuan through traffic gets a gap between right turners',35,13,18340,6316,50],
 ['Haitang Yupu feeder keeps its launch gap beside the tram line',6,14,8053,1521,190],
 ['Haitang neighboring junction still clears both approaches',6,0,8029,1497,145]
]){
 test(name,{skip:!national},()=>{
  let last;
  for(const frame of streetReplay(city,ward))last=frame;
  const s=last.stats;
  assert.deepEqual([s.i,s.j],[i,j]);
  assert.ok(s.exit>=minExit&&s.maxWait<=25,JSON.stringify(s));
  assert.equal(s.red+s.busRed+s.lost+s.stall+s.insideSpawn,0)
 })
}

// A wider camera can track the feeder but only part of the upstream
// junction. Guard against improving one approach by starving the other.
test('wide tracking area clears both the flower market and Nanyuan feeder',{skip:!national},async()=>{
 const {run}=await import('./city2d-road-junction.mjs');
 for(const [i,j,sample,minExit] of [[8029,1497,6,90],[5884,8958,477+63,30]]){
  const s=run(i,j,15,180,1800000000000+sample*127,sample%4*45,false,
   {halfWidth:1200,halfHeight:850});
  assert.ok(s.exit>=minExit&&s.maxWait<=30,JSON.stringify(s));
  assert.equal(s.red+s.busRed+s.stall+s.insideSpawn+s.lost,0)
 }
});
