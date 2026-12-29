// Exact original packed queue code from #1602. Invoke the genuine queue handler in Node V8;
// step, message and queue bindings are isolated fixtures (not real Cloudflare broker or official acceptance).
import test from 'node:test';import assert from 'node:assert/strict';
import {oldAnchor,newAnchor,patchQueueOutcome} from './world63-national-life-queue-outcome.mjs';
const original="var y2=Object.freeze({kind:\"national-life-continue-v1\"}),L2=e=>e?.WORLD63_NATIONAL_LIFE_QUEUE===\"owner-approved-model-continuation-v1\"&&e.WORLD63_NATIONAL_LIFE_PROGRESS===\"owner-approved-model-day-v1\"&&e.WORLD63_NATIONAL_LIFE_SCHEDULED===\"owner-approved-model-batches-v1\"&&e.NATIONAL_LIFE_CONTINUATION_QUEUE?.send,T2=e=>e&&Object.keys(e).length===1&&e.kind===y2.kind,n1=e=>e?.ok===!0&&[\"district-settled\",\"national-day-closed\"].includes(e.code);async function Q(e,t){let r=await t(e);return n1(r)&&L2(e)&&await e.NATIONAL_LIFE_CONTINUATION_QUEUE.send(y2),r}async function I2(e,t,r){let i=Array.isArray(e?.messages)?e.messages:[],n=i.filter(a=>T2(a.body));for(let a of i.filter(s=>!T2(s.body)))a.ack();if(!L2(t)){for(let a of n)a.ack();return}if(n.length)try{let a=await Q(t,r);for(let s of n)!a?.ok&&[\"busy\",\"lease-unconfirmed\",\"clock-changed\"].includes(a?.code)&&s.attempts<3?s.retry({delaySeconds:60}):s.ack()}catch{for(let a of n)a.attempts<3?a.retry({delaySeconds:60}):a.ack()}}";
function make(cand,logs){return new Function('console',original.replace(oldAnchor,cand?newAnchor:oldAnchor)+';return I2')({warn(s){logs.push(JSON.parse(s))}})}
const env=sent=>({WORLD63_NATIONAL_LIFE_QUEUE:'owner-approved-model-continuation-v1',WORLD63_NATIONAL_LIFE_PROGRESS:'owner-approved-model-day-v1',WORLD63_NATIONAL_LIFE_SCHEDULED:'owner-approved-model-batches-v1',NATIONAL_LIFE_CONTINUATION_QUEUE:{async send(x){sent.push(x)}}});
const message=(events,attempts=1,body={kind:'national-life-continue-v1'})=>({attempts,body,ack(){events.push('ack')},retry(x){events.push(['retry',x.delaySeconds])}});
for(const [code,ok,attempts,expected,logged] of [
 ['district-settled',true,1,'ack',null],['national-day-closed',true,1,'ack',null],['current',true,1,'ack','current'],
 ['busy',false,1,'retry','busy'],['lease-unconfirmed',false,2,'retry','lease-unconfirmed'],['clock-changed',false,3,'ack','clock-changed'],
 ['unconfirmed-progress',false,1,'ack','unconfirmed-progress'],['unconfirmed-batch',false,1,'ack','unconfirmed-batch'],
 ['historical-model-scope-expired',false,1,'ack','historical-model-scope-expired'],['elapsed-cursor-invalid',false,1,'ack','elapsed-cursor-invalid'],
 ['historical-model-clock-unavailable',false,1,'ack','historical-model-clock-unavailable'],
 ['raw-private-detail-should-not-escape',false,1,'ack','other'],
])test(code,async()=>{const all=[];for(const cand of [false,true]){let sent=[],events=[],logs=[],runs=0;
 await make(cand,logs)({messages:[message(events,attempts)]},env(sent),async()=>{runs++;return{ok,code,private:'must-not-log'}});
 all.push({sent,events,runs});assert.deepEqual(events,expected==='retry'?[['retry',60]]:['ack']);
 assert.equal(sent.length,ok&&code!=='current'?1:0);assert.equal(runs,1);
 assert.deepEqual(logs,cand&&logged?[{event:'national-life-continuation-outcome-v1',code:logged,action:expected,attempt:attempts}]:[]);
 }assert.deepEqual(all[0],all[1])});
test('disabled invalid and multiple messages preserve one step',async()=>{for(const cand of [false,true]){let events=[],sent=[],logs=[],runs=0;
 let e=env(sent),handler=make(cand,logs);e.WORLD63_NATIONAL_LIFE_QUEUE='disabled';await handler({messages:[message(events),message(events,1,{kind:'national-life-continue-v1',day:99})]},e,async()=>{throw Error('must not run')});assert.deepEqual(events,['ack','ack']);assert.equal(sent.length,0);
 assert.deepEqual(logs,cand?[{event:'national-life-continuation-outcome-v1',code:'queue-not-approved',action:'ack',attempt:1}]:[]);
 e=env(sent);events=[];await handler({messages:[message(events),message(events)]},e,async()=>{runs++;return {ok:true,code:'district-settled'}});assert.equal(runs,1);assert.equal(sent.length,1);assert.deepEqual(events,['ack','ack']);}});
test('existing exception retries are bounded and sanitized',async()=>{for(const cand of [false,true]){let sent=[],logs=[],events=[];const e=env(sent);const h=make(cand,logs);for(let attempt of [1,2,3])await h({messages:[message(events,attempt)]},e,async()=>{throw Error('private-error')});assert.deepEqual(events,[['retry',60],['retry',60],'ack']);assert.equal(sent.length,0);assert.equal(logs.length,cand?3:0);assert.equal(JSON.stringify(logs).includes('private-error'),false);}});
test('log sink failure leaves ACK behavior intact',async()=>{let events=[],sent=[];const h=new Function('console',original.replace(oldAnchor,newAnchor)+';return I2')({warn(){throw Error('no sink')}});await h({messages:[message(events)]},env(sent),async()=>({ok:false,code:'unconfirmed-progress'}));assert.deepEqual(events,['ack']);assert.equal(sent.length,0)});
test('rejects unrelated packed source',()=>assert.throws(()=>patchQueueOutcome(original),/wrong original/));
