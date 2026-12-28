import test from 'node:test';
import assert from 'node:assert/strict';
import {runBoundedNationalLifeSchedule as run} from './world63-national-life-bounded-schedule.mjs';
const env=()=>({WORLD63_NATIONAL_LIFE_QUEUE:'disabled',SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1'});
const response=n=>({ok:true,formal:false,code:'district-settled',day:1,offset:n*12,steps:12,residents:1000000});
test('bounded serial original steps, stops on wall/resident limits, closure, current and first uncertain status',async()=>{
 let n=0,t=0;
 const a=await run(env(),async()=>{t+=1000;return response(++n)},{wallNow:()=>t});
 assert.deepEqual([a.batches,a.offset,a.stop],[3,36,'bounded']);
 n=0;t=0;const b=await run(env(),async()=>{t+=12000;return response(++n)},{wallNow:()=>t});assert.deepEqual([b.batches,b.stop],[1,'budget']);
 n=0;t=0;const c=await run(env(),async()=>{t+=1000;return {...response(++n),residents:2300000}},{wallNow:()=>t});assert.deepEqual([c.batches,c.stop],[2,'budget']);
 for(const code of ['national-day-closed','current','busy','unconfirmed-batch','lease-unconfirmed','clock-changed']){
  n=0;t=0;const r=await run(env(),async()=>{t+=1000;if(++n===1)return response(n);return {ok:['national-day-closed','current'].includes(code),code}},{wallNow:()=>t});assert.equal(r.batches,2);assert.equal(r.stop,code)
 }
 n=0;t=0;const duplicate=await run(env(),async()=>{t+=1000;n++;return response(1)},{wallNow:()=>t});assert.equal(duplicate.code,'nonmonotone-receipt');assert.equal(n,2);
 n=0;t=0;const recovered=await run(env(),async()=>{t+=1000;n++;return {...response(n),recovered:true}},{wallNow:()=>t});assert.equal(recovered.batches,1);
 const e=env();e.WORLD63_NATIONAL_LIFE_QUEUE='owner-approved-model-continuation-v1';assert.equal((await run(e,()=>{throw Error('not called')})).code,'disabled')
});
test('same-isolate mutual exclusion and gate withdrawal do not call another original step',async()=>{
 let release;const e=env(),first=run(e,async()=>{await new Promise(r=>release=r);e.WORLD63_NATIONAL_LIFE_PROGRESS='disabled';return response(1)});
 assert.equal((await run(e,()=>{throw Error('not called')})).code,'busy');release();assert.equal((await first).batches,1)
});
