import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {applyWorld63WaterHazard,readWaterExposure,needsWaterRescue} from './world63-water-hazard.mjs';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
const min=60000,base=1700000000000,actorBase={cid:'synthetic-lake-life',generation:2,health:30,fitness:50,vitals:{natural:0},bag:{sealed:1},history:['unchanged']};
const clock=at=>({paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3,worldMs:at,motionMs:Math.round((at-base)/1.5)+1000});
const apply=(a,sequence,from,at)=>applyWorld63WaterHazard(a,{cid:a.cid,generation:a.generation,kind:'water',sequence,from,at,depth:'deep'},clock(at),world63LifePolicy);
function saved(t,value){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE saved(body TEXT NOT NULL CHECK(json_valid(body)))');db.prepare('INSERT INTO saved VALUES(?)').run(JSON.stringify(value));return JSON.parse(db.prepare('SELECT body FROM saved').get().body)
}
const copy=x=>JSON.parse(JSON.stringify(x));
test('a mixed same-life old persisted cursor cannot debit a previously settled deep-water interval again',t=>{
 const one=apply(actorBase,1,base,base+5*min);assert.equal(one.applied,true);
 const two=apply(one.actor,2,base+5*min,base+10*min);assert.equal(two.applied,true);
 assert.equal(two.actor.health,6);
 // Both copies are authentic-looking same-life records, but the nested
 // cursor is from one step earlier (e.g. a historical partial save).
 const mixed=saved(t,{...two.actor,sceneHazard:one.actor.sceneHazard});
 const before=copy(mixed),replay=apply(mixed,2,base+5*min,base+10*min);
 assert.equal(replay.applied,false,'already settled interval must not remove another 12 HP');
 assert.equal(replay.reason,'water-cursor-conflict');assert.equal(replay.actor,mixed);assert.deepEqual(mixed,before);
 assert.equal(readWaterExposure(mixed).conflict,true);
});
test('same-life competing time/exposure/training metadata fail closed without replacing health, persistent values or old rescue',t=>{
 const first=apply({...actorBase,health:6},1,base,base+5*min);assert.equal(first.actor.health,1);assert.ok(needsWaterRescue(first.actor));
 for(const edit of [d=>{d.at-=1},d=>{d.exposure+=1},d=>{d.trained=!d.trained},d=>{d.sequence=-1}]){
  const malformed=copy(first.actor);edit(malformed.lakeExposure);const a=saved(t,malformed),before=copy(a);
  assert.ok(needsWaterRescue(a));const r=apply(a,2,base+5*min,base+10*min);
  assert.equal(r.applied,false);assert.equal(r.reason,'water-cursor-conflict');assert.equal(r.actor,a);assert.deepEqual(a,before);
  assert.ok(readWaterExposure(a).rescue);assert.equal(a.health,1);
 }
});
test('a single valid old nested or dedicated cursor continues the exact untrained remainder; neither old-format role is rejected',t=>{
 const first=apply({...actorBase,health:80},1,base,base+4*min);assert.equal(first.applied,true);
 for(const kind of ['dedicated','nested']){
  const a=copy(first.actor);if(kind==='dedicated')delete a.sceneHazard.water;else delete a.lakeExposure;
  const restored=saved(t,a);assert.notEqual(readWaterExposure(restored).conflict,true);
  assert.equal(readWaterExposure(restored).sequence,1);assert.equal(readWaterExposure(restored).exposure,4*min);
  const two=apply(restored,2,base+4*min,base+5*min);assert.equal(two.applied,true);assert.equal(two.actor.health,68);
  assert.equal(two.actor.lakeExposure.exposure,0);assert.equal(two.actor.sceneHazard.water.sequence,2);
 }
});
test('a matching dual copy stays valid, older life records remain ignored, and exhausted role has existing non-permanent recovery',t=>{
 const first=apply({...actorBase,health:6},1,base,base+5*min);
 const current=saved(t,first.actor);assert.notEqual(readWaterExposure(current).conflict,true);
 const next=apply(current,2,base+5*min,base+10*min);assert.equal(next.applied,true);assert.equal(next.actor.health,1);
 const at=base+11*min,care=applyWorld63SceneVitals(next.actor,{kind:'care',care:'assisted-recovery',cid:current.cid,generation:2,sequence:1,at},clock(at),world63LifePolicy);
 assert.equal(care.applied,true);assert.ok(care.actor.health>1);assert.equal(needsWaterRescue(care.actor),false);
 const replacement=saved(t,{...first.actor,cid:'new-synthetic-life',generation:3,health:80});
 assert.notEqual(readWaterExposure(replacement).conflict,true);assert.equal(readWaterExposure(replacement).sequence,0);
 const fresh=apply(replacement,1,base+11*min,base+12*min);assert.equal(fresh.applied,true);assert.equal(fresh.actor.health,80);assert.equal(fresh.actor.lakeExposure.generation,3);
});
test('single legacy cursor with trusted sequence/time but no old training/exposure fields can proceed without carrying unverifiable exposure',t=>{
 const a=saved(t,{...actorBase,health:80,sceneHazard:{cid:actorBase.cid,generation:2,processedAt:base+4*min,water:{sequence:7,at:base+4*min}}});
 const r=apply(a,8,base+4*min,base+5*min);assert.equal(r.applied,true);assert.equal(r.actor.health,80);
 assert.equal(r.actor.lakeExposure.exposure,min);assert.equal(r.actor.sceneHazard.water.sequence,8);
});
