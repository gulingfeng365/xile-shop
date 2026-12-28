import test from 'node:test';
import assert from 'node:assert/strict';
import {streetReplay} from '../site/city2d-road-view.js';
import {national} from '../site/city2d-grid.js';

for(const [city,slot,i,j,limit,minExit] of [
 [54,3,15931,2720,15,300]
]){
 test('full vehicle clears both boundaries at '+i+' / '+j,{skip:!national},()=>{
  const sim=streetReplay(city,slot);
  let scene;
  try{
   for(let f=0;f<=25*120;f++)scene=sim.next().value
  }finally{sim.return()}
  const s=scene.stats;
  assert.deepEqual([s.i,s.j],[i,j]);
  assert.ok(s.entry>=minExit&&s.exit>=minExit,JSON.stringify(s));
  assert.ok(s.maxWait<=limit,JSON.stringify(s));
  assert.equal(s.red+s.busRed+s.stall+s.lost+s.insideSpawn,0,JSON.stringify(s))
 })
}
