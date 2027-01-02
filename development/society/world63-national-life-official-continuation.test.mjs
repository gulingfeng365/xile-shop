import test from 'node:test';import assert from 'node:assert/strict';
import {consumeNationalLifeContinuation,continueNationalLife} from './world63-national-life-official-continuation.mjs';
function mock(){
 const sent=[],env={WORLD63_NATIONAL_LIFE_QUEUE:'owner-approved-model-continuation-v1',WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1',NATIONAL_LIFE_CONTINUATION_QUEUE:{async send(x){sent.push(x)}}};
 return {env,sent}
}
const msg=(body,attempts=1)=>({body,attempts,acks:0,retries:0,ack(){this.acks++},retry(){this.retries++}});
test('event continuation executes one bounded calculation per queue batch, stops current, rejects caller date',async()=>{
 const {env,sent}=mock(),a=msg({kind:'national-life-continue-v1'}),b=msg({kind:'national-life-continue-v1'}),forged=msg({kind:'national-life-continue-v1',day:800});
 let runs=0;
 await consumeNationalLifeContinuation({messages:[a,b,forged]},env,async()=>{runs++;return {ok:true,code:'district-settled'}});
 assert.equal(runs,1);assert.equal(sent.length,1);assert.deepEqual(sent[0],{kind:'national-life-continue-v1'});assert.equal(a.acks,1);assert.equal(b.acks,1);assert.equal(forged.acks,1);
 await consumeNationalLifeContinuation({messages:[msg(sent[0])]},env,async()=>{runs++;return {ok:true,code:'current'}});
 assert.equal(runs,2);assert.equal(sent.length,1);
});
test('queue disabled/contended/retry cap never infinite',async()=>{
 const {env,sent}=mock(),a=msg({kind:'national-life-continue-v1'}),b=msg({kind:'national-life-continue-v1'},3);
 await consumeNationalLifeContinuation({messages:[a,b]},env,async()=>({ok:false,code:'busy'}));assert.equal(a.retries,1);assert.equal(b.acks,1);
 const pause=msg({kind:'national-life-continue-v1'});
 await consumeNationalLifeContinuation({messages:[pause]},env,async()=>({ok:false,code:'clock-unavailable'}));assert.equal(pause.acks,1);assert.equal(sent.length,0);
 env.WORLD63_NATIONAL_LIFE_QUEUE='disabled';const disabled=msg({kind:'national-life-continue-v1'});
 await consumeNationalLifeContinuation({messages:[disabled]},env,async()=>{throw Error('must not run')});assert.equal(disabled.acks,1);
 await continueNationalLife(env,async()=>({ok:true,code:'district-settled'}));assert.equal(sent.length,0);
});

