import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metrics} from '../fixtures/instrument.mjs';

const cases=[
 ['initial',60,0,304.35,270.59],
 ['normal',60,0,265.97,236.53],
 ['150-1',150,.01,345.71,304.47],
];
for(const [name,rtt,loss,fromKey,fromIntent] of cases){
 test('actual first-draw trace and reauthentication remain separate from protocol latency '+name,()=>{
  const q=JSON.parse(readFileSync(new URL('../evidence/s5-map-'+name+'.json',import.meta.url)));
  assert.deepEqual(q.network,{rtt,loss,jitter:10});
  assert.equal(q.routeMaxDifference.count,301);assert.equal(q.routeMaxDifference.max,0);
  assert.deepEqual(q.poseErrorAfterStop,[0,0]);assert.deepEqual(q.pending,[0,0]);
  assert.deepEqual(q.faults,[]);assert.equal(q.reconnect.opens,1);assert.equal(q.reconnect.pending,0);
  assert.equal(q.pulses.length,6);
  for(const [key,stat] of [['keyboardToPeer','keyboardToPeerMs'],['inputToPeer','inputToPeerMs'],['keyboardToLocal','localMs']]){
   assert.deepEqual(metrics(q.pulses.map(r=>r[key])),q[stat]);
  }
  for(const p of q.pulses){
   assert.ok(p.samples>0&&p.stopToServer>=0&&p.inputToPeer>0);
   assert.ok(Math.abs(p.keyboardToPeer-p.keyboardToSample+q.clocks[p.actor].offset-p.inputToPeer)<.03);
  }
  assert.equal(q.keyboardToPeerMs.p95,fromKey);
  assert.equal(q.inputToPeerMs.p95,fromIntent);
  if(name==='normal'){
   assert.ok(fromKey+Math.max(...q.clocks.map(x=>x.error))<=300);
   assert.ok(fromIntent+q.clocks.reduce((sum,x)=>sum+x.error,0)<=300);
  }
 });
}
