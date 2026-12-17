import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {readClock,processWorld,sample} from './worker.mjs';
import {trafficClockProjection,dualPhaseV1} from './world-clock-contract.mjs';

const raw=1700000000000;
const legacy={worldMs:raw,rate:50,paused:false,revision:1};
const dual={protocol:dualPhaseV1,worldMs:raw+1500,motionMs:raw/50+1000,paused:false,rate:1.5,revision:2};
const mocked=(value,SOCIETY='sandbox',WORLD63_DUAL_PHASE='isolated-v1')=>
 ({SOCIETY,WORLD63_DUAL_PHASE,WORLD_CLOCK:{fetch:()=>Response.json(value)}});

test('legacy phase stays byte-compatible; 1.5 needs an explicit deployment admission gate',async()=>{
 assert.deepEqual(trafficClockProjection(await readClock(mocked(legacy,'enabled'))),{worldMs:raw,paused:false});
 await assert.rejects(()=>readClock(mocked(dual,'enabled')));
 assert.deepEqual(trafficClockProjection(await readClock(mocked(dual,'enabled','cutover-v1'))),dual);
 await assert.rejects(()=>readClock(mocked(dual,'sandbox','unset')));
 assert.deepEqual(trafficClockProjection(await readClock(mocked(dual))),dual);
 assert.deepEqual(await sample(mocked(dual)),{now:raw+1500,paused:false});
});

test('alternate world rate cannot omit physical phase, send unknown protocol, or run on a paused sample',async()=>{
 for(const bad of [
  {...dual,protocol:undefined},{...dual,motionMs:undefined},{...dual,motionMs:1.25},
  {...dual,motionMs:-1},{...dual,revision:undefined},{...dual,paused:true},
  {...dual,protocol:'unregistered'},
  {worldMs:dual.worldMs,rate:1.5,paused:false,revision:2}
 ])await assert.rejects(()=>readClock(mocked(bad)));
 const pause={...dual,rate:0,paused:true};
 assert.deepEqual(trafficClockProjection(await readClock(mocked(pause))),pause);
});

test('isolated rate cutover does not rewrite game deadlines or bank while reading clock',async()=>{
 const env=sandbox();try{
  const actor=await guest(env.db);
  env.WORLD63_DUAL_PHASE='isolated-v1';
  env.WORLD_CLOCK=mocked(legacy).WORLD_CLOCK;
  await processWorld(env);
  const db=env.db;
  const before=db.prepare('SELECT body FROM society_world').get();
  const money=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id);
  const receipts=db.prepare('SELECT count(*) n FROM society_receipts').get();
  env.WORLD_CLOCK=mocked(dual).WORLD_CLOCK;
  assert.equal((await readClock(env)).worldMs,raw+1500);
  assert.deepEqual(db.prepare('SELECT body FROM society_world').get(),before);
  assert.deepEqual(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id),money);
  assert.deepEqual(db.prepare('SELECT count(*) n FROM society_receipts').get(),receipts);
 }finally{env.db.close()}
});
