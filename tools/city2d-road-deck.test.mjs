import test from 'node:test';
import assert from 'node:assert/strict';
import {streetReplay} from '../site/city2d-road-view.js';
import {national} from '../site/city2d-grid.js';

for(const [city,slot,i,j] of [[0,6,9404,11583],[0,8,9428,11583],[1,12,10577,10679]]){
 test('express surface stays open at '+i+' / '+j,{skip:!national},()=>{
  const sim=streetReplay(city,slot);
  let scene;
  for(let f=0;f<=25*60;f++)scene=sim.next().value;
  sim.return();
  const s=scene.stats;
  assert.deepEqual([s.i,s.j],[i,j]);
  assert.ok(s.entry>30&&s.exit>30&&s.maxWait<=20,JSON.stringify(s));
  assert.equal(s.red+s.busRed+s.stall+s.lost+s.insideSpawn,0)
 })
}
test('invalid ward cannot fall through to the adjacent city',{skip:!national},()=>{
 for(const slot of [-1,30,1.5,'0'])assert.throws(()=>streetReplay(0,slot).next(),/片区/)
});

for(const [city,slot,i,j] of [[27,20,17303,17044],[29,27,18595,15319]]){
 test('vertical arterial continues through adjacent boulevard at '+i+' / '+j,{skip:!national},()=>{
  const sim=streetReplay(city,slot);
  let scene;
  for(let f=0;f<=25*90;f++)scene=sim.next().value;
  sim.return();
  const s=scene.stats;
  assert.deepEqual([s.i,s.j],[i,j]);
  assert.ok(s.entry>20&&s.exit>20&&s.maxWait<=20,JSON.stringify(s));
  assert.equal(s.red+s.busRed+s.stall+s.lost+s.insideSpawn,0)
 })
}
