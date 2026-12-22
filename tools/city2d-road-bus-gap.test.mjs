import test from 'node:test';
import assert from 'node:assert/strict';
import {streetReplay} from '../site/city2d-road-view.js';
import {national} from '../site/city2d-grid.js';

// Recreate the first minute of the public replay without players or dispatch.
for(const [city,limit] of [[55,25],[6,25],[43,25],[26,20],[52,20],[62,20]]){
 test('turning traffic preserves main road and side street progress in city '+city,()=>{
  if(!national)return;
  const sim=streetReplay(city);
  let r;
  for(let frame=0;frame<=25*60;frame++)r=sim.next().value;
  assert.equal(r.elapsed,60);
  const s=r.stats;
  assert.ok(s.entry>4&&s.exit>4,JSON.stringify(s));
  assert.ok(s.maxWait<=limit,JSON.stringify(s));
  assert.equal(s.stall,0);assert.equal(s.red+s.busRed,0);
  assert.equal(s.lost+s.insideSpawn,0);
  sim.return()
 })
}
