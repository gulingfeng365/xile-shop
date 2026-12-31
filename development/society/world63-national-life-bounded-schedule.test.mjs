import test from 'node:test';
import assert from 'node:assert/strict';
import {runBoundedNationalLifeSchedule as run} from './world63-national-life-bounded-schedule.mjs';
const env=()=>({WORLD63_NATIONAL_LIFE_QUEUE:'disabled',SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1'});
const response=n=>({ok:true,formal:false,code:'district-settled',recovered:false,day:1,completed:0,offset:n*12,steps:12,residents:1000000});
test('bounded serial original steps, stops on wall/resident limits, closure, current and first uncertain status',async()=>{
 let n=0,t=0;
 const a=await run(env(),async()=>{t+=1000;return response(++n)},{wallNow:()=>t});
 assert.deepEqual([a.batches,a.offset,a.stop],[3,36,'bounded']);
 n=0;t=0;const b=await run(env(),async()=>{t+=12000;return response(++n)},{wallNow:()=>t});assert.deepEqual([b.batches,b.stop],[1,'budget']);
 n=0;t=0;const c=await run(env(),async()=>{t+=1000;return {...response(++n),residents:2300000}},{wallNow:()=>t});assert.deepEqual([c.batches,c.stop],[2,'budget']);
 for(const code of ['national-day-closed','current','busy','unconfirmed-batch','lease-unconfirmed','clock-changed']){
  n=0;t=0;const r=await run(env(),async()=>{t+=1000;if(++n===1)return response(n);return {formal:false,day:1,completed:1,offset:0,recovered:false,steps:0,residents:0,ok:['national-day-closed','current'].includes(code),code}},{wallNow:()=>t});assert.equal(r.batches,2);assert.equal(r.stop,code)
 }
 n=0;t=0;const duplicate=await run(env(),async()=>{t+=1000;n++;return response(1)},{wallNow:()=>t});assert.equal(duplicate.code,'nonmonotone-receipt');assert.equal(n,2);
 n=0;t=0;const recovered=await run(env(),async()=>{t+=1000;n++;return {...response(n),recovered:true}},{wallNow:()=>t});assert.equal(recovered.batches,1);
 const e=env();e.WORLD63_NATIONAL_LIFE_QUEUE='owner-approved-model-continuation-v1';assert.equal((await run(e,()=>{throw Error('not called')})).code,'disabled')
});
test('same-isolate mutual exclusion and gate withdrawal do not call another original step',async()=>{
 let release;const e=env(),first=run(e,async()=>{await new Promise(r=>release=r);e.WORLD63_NATIONAL_LIFE_PROGRESS='disabled';return response(1)});
 assert.equal((await run(e,()=>{throw Error('not called')})).code,'busy');release();assert.equal((await first).batches,1)
});

test('timer failure cannot poison a later tick or admit work after rollback',async()=>{
 for(const times of [[NaN],[Infinity],[-1],[],[0,0,1], [1,2,1],[1,1,5,4]]){
  let calls=0;
  const r=await run(env(),()=>response(++calls),{wallNow:()=>{
   if(!times.length)throw Error('clock unavailable');
   return times.shift();
  }});
  assert.equal(r.code,'wall-clock-invalid');
  assert.ok(Number.isFinite(r.elapsedWallMs));
  assert.equal(calls,r.batches);
  assert.ok(calls<=1);
  let next=0;
  const fresh=await run(env(),()=>response(++next),{wallNow:()=>0});
  assert.deepEqual([fresh.ok,fresh.batches,fresh.stop],[true,3,'bounded']);
 }
});
test('reject uncertain, malformed and cross-day progress before another step',async()=>{
 for(const change of [{formal:true},{recovered:undefined},{recovered:'no'},{offset:1},{offset:297},{steps:13},{residents:11},{residents:25000001},{code:'unknown'}]){
  const r=await run(env(),()=>({...response(1),...change}));
  assert.deepEqual([r.ok,r.batches,r.residents,r.code],[false,1,0,'unconfirmed-batch']);
 }
 const r=await run(env(),()=>null);
 assert.equal(r.ok,false);
 let n=0;
 const moved=await run(env(),()=>({...response(++n),day:n,completed:n-1}));
 assert.deepEqual([moved.code,moved.batches,moved.residents],['nonmonotone-receipt',2,1000000]);
});

test('overlapping districts and incomplete terminal receipts are never confirmed',async()=>{
 let n=0;
 const r=await run(env(),()=>({...response(++n),offset:11+n}));
 assert.deepEqual([r.ok,r.code,r.residents],[false,'nonmonotone-receipt',1000000]);
 const terminal={ok:true,formal:false,code:'national-day-closed',completed:1,day:1,offset:0,recovered:false,steps:0,residents:0};
 for(const change of [{offset:296},{day:2},{recovered:null},{code:'current',steps:1},{code:'current',completed:-1}]){
  const failed=await run(env(),()=>({...terminal,...change}));
  assert.deepEqual([failed.ok,failed.batches,failed.code],[false,1,'unconfirmed-batch']);
 }
 const current=await run(env(),()=>({ok:true,formal:false,code:'current',completed:0,steps:0,residents:0}));
 assert.deepEqual([current.ok,current.stop],[true,'current']);
});
