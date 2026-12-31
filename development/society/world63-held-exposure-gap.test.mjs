import test from 'node:test';
import assert from 'node:assert/strict';
import {applyWorld63WaterHazard,preserveHeldWaterExposure} from './world63-water-hazard.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
const base=1700000000000;
const clock=(worldMs,motionMs=200000)=>({protocol:'world63-dual-phase-v1',worldMs,motionMs,revision:3,rate:1.5,paused:false});
const life={cid:'isolated-life',generation:1,health:100,vitals:{natural:30}};
test('verified hold gap moves only the continuity watermark; missing time gives no damage or exposure credit',()=>{
 const before=base+299850,first=applyWorld63WaterHazard(life,{kind:'water',cid:life.cid,generation:1,sequence:1,from:base,at:before,depth:'deep'},clock(before),world63LifePolicy);
 assert.ok(first.applied);assert.equal(first.actor.lakeExposure.exposure,299850);
 const at=before+627,proof={kind:'exclusive-held-gap',cid:life.cid,generation:1,from:before,at,motionGapMs:418};
 const bridged=preserveHeldWaterExposure(first.actor,proof,clock(at),world63LifePolicy);
 assert.ok(bridged.applied);assert.equal(bridged.actor.lakeExposure.exposure,299850);
 assert.equal(bridged.actor.lakeExposure.at,at);assert.equal(bridged.actor.lakeExposure.sequence,1);
 assert.equal(bridged.actor.vitals.natural,30);assert.equal(bridged.actor.health,100);
 const then=at+150,applied=applyWorld63WaterHazard(bridged.actor,{kind:'water',cid:life.cid,generation:1,sequence:2,from:at,at:then,depth:'deep'},clock(then),world63LifePolicy);
 assert.ok(applied.applied);assert.equal(applied.actor.vitals.natural,18);assert.equal(applied.actor.lakeExposure.exposure,0);
 for(const bad of [{...proof,cid:'different'},{...proof,generation:2},{...proof,motionGapMs:1001},{...proof,from:before-1},{...proof,at:at+1}]){
  assert.equal(preserveHeldWaterExposure(first.actor,bad,clock(at),world63LifePolicy).applied,false)
 }
 assert.equal(preserveHeldWaterExposure(first.actor,proof,clock(at),{}).applied,false);
 assert.equal(preserveHeldWaterExposure(bridged.actor,proof,clock(at),world63LifePolicy).applied,false);
 assert.equal(preserveHeldWaterExposure({...first.actor,lakeExposure:{...first.actor.lakeExposure,zone:'shore'}},proof,clock(at),world63LifePolicy).applied,false);
});
