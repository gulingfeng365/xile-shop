// Exact extracted packed handlers from sha 68df3641fc9c1fa4d8485cfd4555467b629c44619b4e944c422607aaa8411f1a. Model step is a fixture;
// this is a handler-level V8 test, not a full Workerd replay.
import test from 'node:test';import assert from 'node:assert/strict';
import {oldAnchor,newAnchor} from './world63-national-life-late-cron-guard.mjs';
const queueChunk="var y2=Object.freeze({kind:\"national-life-continue-v1\"}),L2=e=>e?.WORLD63_NATIONAL_LIFE_QUEUE===\"owner-approved-model-continuation-v1\"&&e.WORLD63_NATIONAL_LIFE_PROGRESS===\"owner-approved-model-day-v1\"&&e.WORLD63_NATIONAL_LIFE_SCHEDULED===\"owner-approved-model-batches-v1\"&&e.NATIONAL_LIFE_CONTINUATION_QUEUE?.send,T2=e=>e&&Object.keys(e).length===1&&e.kind===y2.kind,n1=e=>e?.ok===!0&&[\"district-settled\",\"national-day-closed\"].includes(e.code);async function Q(e,t){let r=await t(e);return n1(r)&&L2(e)&&await e.NATIONAL_LIFE_CONTINUATION_QUEUE.send(y2),r}async function I2(e,t,r){let i=Array.isArray(e?.messages)?e.messages:[],n=i.filter(a=>T2(a.body));for(let a of i.filter(s=>!T2(s.body)))a.ack();if(!L2(t)){for(let a of n)a.ack();return}if(n.length)try{let a=await Q(t,r);for(let s of n)!a?.ok&&[\"busy\",\"lease-unconfirmed\",\"clock-changed\"].includes(a?.code)&&s.attempts<3?s.retry({delaySeconds:60}):s.ack()}catch{for(let a of n)a.attempts<3?a.retry({delaySeconds:60}):a.ack()}}";
const handler="async scheduled(e,t){let r=await Q(t,__g10ImmutableScheduledStep);if(!r.ok&&![\"disabled\",\"clock-unavailable\",\"clock-changed\",\"busy\",\"historical-model-scope-expired\",\"historical-model-clock-unavailable\"].includes(r.code))throw Error(\"national life: \"+r.code)},async queue(e,t){await I2(e,t,f2)}}";
function build(candidate){return new Function("f2","__g10ImmutableScheduledStep",queueChunk+";return {"+(candidate?handler.replace(oldAnchor,newAnchor):handler).slice(0,-1)+"}")}
for(const cand of [false,true])test(cand?'new late cron guard':'old multi-chain reproduction',async()=>{
 let a=0,b=0,sent=[],result={ok:true,code:"district-settled"},throwStep=false;
 let h=build(cand)(async()=>{a++;if(throwStep)throw Error("fixture failure");return result},async()=>{b++;return result});
 const env={WORLD63_NATIONAL_LIFE_QUEUE:"owner-approved-model-continuation-v1",WORLD63_NATIONAL_LIFE_PROGRESS:"owner-approved-model-day-v1",WORLD63_NATIONAL_LIFE_SCHEDULED:"owner-approved-model-batches-v1",NATIONAL_LIFE_CONTINUATION_QUEUE:{send:async v=>sent.push(v)}};
 await h.scheduled({},env);assert.deepEqual([a,b,sent.length],cand?[0,0,0]:[0,1,1]);
 a=b=0;sent=[];let ev=[];const msg=(body={kind:"national-life-continue-v1"},attempts=1)=>({body,attempts,ack(){ev.push("ack")},retry(x){ev.push(["retry",x.delaySeconds])}});
 await h.queue({messages:[msg()]},env);assert.deepEqual([a,b,sent,ev],[1,0,[{kind:"national-life-continue-v1"}],["ack"]]);
 result={ok:false,code:"historical-model-scope-expired"};ev=[];sent=[];await h.queue({messages:[msg()]},env);assert.deepEqual([sent,ev],[[],["ack"]]);
 result={ok:false,code:"busy"};ev=[];await h.queue({messages:[msg()]},env);assert.deepEqual(ev,[["retry",60]]);
 ev=[];await h.queue({messages:[msg(undefined,3)]},env);assert.deepEqual(ev,["ack"]);
 throwStep=true;ev=[];await h.queue({messages:[msg()]},env);assert.deepEqual(ev,[["retry",60]]);
 throwStep=false;ev=[];await h.queue({messages:[msg({kind:"bad"})]},env);assert.deepEqual(ev,["ack"]);
 result={ok:true,code:"district-settled"};a=b=0;sent=[];await h.scheduled({}, {...env,WORLD63_NATIONAL_LIFE_QUEUE:"disabled"});assert.deepEqual([a,b,sent],[0,1,[]]);
});
