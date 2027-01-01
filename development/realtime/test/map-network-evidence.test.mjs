import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metrics} from '../fixtures/instrument.mjs';

const cases=[
 ['initial',60,0,304.35,270.59],
 ['normal',60,0,265.97,236.53],
 ['150-1',150,.01,345.71,304.47],
 ['150-3',150,.03,366.89,341.89],
 ['300-1',300,.01,505.05,477.94],
 ['300-3',300,.03,501.38,481.18],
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
  const recorded={'150-3':[29,172,31],'300-1':[40,235,42],'300-3':[35,207,37]};
  if(recorded[name]){
   const h=q.originalPresence;
   assert.deepEqual([h.requests,h.rowsReturned,h.rowsChanged],recorded[name]);
   assert.deepEqual(h.statuses,[200]);
   assert.equal(q.build.length,2);
   assert.equal(q.build[0].online,q.build[1].online);
   assert.equal(q.build.find(b=>b.owner).sha256,'7ebf8440be28ed5bc3c786bc51710c40a9ed568427b8bfbdbbfac1aeb7ed80f8');
   assert.ok(q.counters.retransmit>0);
  }
  if(name==='normal'){
   assert.ok(fromKey+Math.max(...q.clocks.map(x=>x.error))<=300);
   assert.ok(fromIntent+q.clocks.reduce((sum,x)=>sum+x.error,0)<=300);
  }
 });
}
