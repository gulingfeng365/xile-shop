import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wave,Times} from '../fixtures/load/scenarios.mjs';

test('all pairs meet and disperse in order even across a skipped clock tick',()=>{
 for(const duration of [6000,48000,300000,1800000]){
  let prior=0,departed=0;
  for(let t=0;t<duration;t+=19){
   const {inbound:a,outbound:d}=wave(t,duration);
   assert.ok(a>=prior&&a<=650&&a%2===0);
   assert.ok(d>=departed&&d<=a&&d%2===0);
   if(t>=duration*.18&&t<duration*.8)assert.equal(a-d,650);
   if(t>=duration*.9)assert.equal(d,650);
   prior=a;departed=d;
  }
  assert.deepEqual(wave(duration*.1,duration,true),{inbound:650,outbound:0});
  assert.deepEqual(wave(duration*.8,duration,true),{inbound:650,outbound:650});
 }
});
test('latency samples over six seconds cannot be clipped to six seconds',()=>{
 const x=new Times();
 for(let i=0;i<94;i++)x.add(99.1);
 for(let i=0;i<4;i++)x.add(6604);
 x.add(195100);x.add(195100);
 const y=x.toJSON();
 assert.equal(y.p50,100);assert.equal(y.p95,6700);assert.equal(y.p99,195100);
});

test('ordered WS latency keeps head-of-line stalls, never leaks cancelled sends into a reconnect',async()=>{
 const {transport}=await import('../fixtures/load/transport.mjs');
 const counters={attempts:0,retransmit:0},seen=[],timers=[];
 const plan=[.9,0,.1,.8,.2,.5,.3,.9];
 const enqueue=transport({rtt:300,loss:.03,jitter:10},()=>plan.shift(),counters,{
  schedule(fn,dt){const item={fn,dt};timers.push(item);return item},
  cancel(item){item.cancelled=true}
 });
 for(let i=0;i<4;i++)enqueue(10+i,()=>seen.push(i));
 assert.deepEqual(timers.map((t,i)=>10+i+t.dt),[464,464,464,464]);
 timers[2].fn();timers[1].fn();assert.deepEqual(seen,[]);
 timers[0].fn();assert.deepEqual(seen,[0,1,2]);
 assert.deepEqual(counters,{attempts:4,retransmit:1});
 enqueue.close();assert.equal(timers[3].cancelled,true);
 timers[3].fn();assert.deepEqual(seen,[0,1,2]);
 assert.throws(()=>transport({rtt:300,loss:.31,jitter:10},Math.random,counters),/configuration/);
});
