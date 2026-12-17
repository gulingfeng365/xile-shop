import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';
import {endurance} from '../../site/city2d-body.js';

test('real Worker strobes persist early sprint, no background gain, and bounded post-stop recovery',async()=>{
 const env=sandbox(),sec=50000;
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const {id}=await guest(env.db);
 const set=run=>processWorld(env,id,{type:'stride',run,request:crypto.randomUUID()});
 const get=async()=>(await readState(env.XILE_DB)).state.people[id];
 try {
  await set(true);
  const actor=await get(),initial=endurance(actor,now).reserve;
  now=sec;
  assert.ok(endurance(actor,now).reserve<initial);
  await set(true);
  now=sec*7;const capped=endurance(await get(),now).reserve;
  now=sec*60;assert.equal(endurance(await get(),now).reserve,capped);
  await set(false);const stopped=await get();
  assert.equal(stopped.effort.reserve,capped);
  now+=sec*10;assert.ok(endurance(stopped,now).reserve>capped);
  assert.ok(endurance(stopped,now).reserve<initial);
 }finally{env.db.close()}
});
