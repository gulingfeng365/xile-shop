import assert from 'node:assert/strict';
import test from 'node:test';
import {createStreetLightResume,createWorldSceneClock,nightLighting} from '../site/city2d-world-calendar.js';
const before=Date.UTC(1995,0,1,9,50),at=1000,returned=at+70*60*1000;
const clock=(paused=false)=>({worldMs:before,paused,rate:paused?0:1.5,protocol:'world63-dual-phase-v1',motionMs:600000,revision:1});
test('official 1.5 clock keeps running during a hidden evening; only the street tint blends',()=>{
 const engine=createWorldSceneClock(),tint=createStreetLightResume();
 assert.equal(engine.observe(clock(),null,at),true);
 assert.equal(tint.sample(nightLighting(engine.preciseHour(at)),at,'same-scope'),0);
 tint.hide();
 const samples=[0,180,360,540,720].map(offset=>{
  const t=returned+offset, night=nightLighting(engine.preciseHour(t));
  assert.equal(night,1);
  assert.equal(engine.worldMs(t),before+(t-at)*1.5);
  return tint.sample(night,t,'same-scope');
 });
 assert.deepEqual(samples,[0,.15625,.5,.84375,1]);
});
test('normal frames, rejected samples and a different admission do not reuse the previous tint',()=>{
 const engine=createWorldSceneClock(),tint=createStreetLightResume();
 assert.equal(engine.observe(clock(true),null,at),true);
 assert.equal(engine.observe({protocol:'malformed'},null,returned),false);
 assert.equal(engine.worldMs(returned),before);
 assert.equal(tint.sample(.1,at,'same-scope'),.1);
 assert.equal(tint.sample(.9,at+1,'same-scope'),.9);
 tint.hide();
 assert.equal(tint.sample(0,returned,'new-scope'),0);
 tint.hide();
 assert.equal(tint.sample(0,returned+1,null),0);
 assert.equal(tint.sample(1,returned+2,'new-scope'),1);
});
