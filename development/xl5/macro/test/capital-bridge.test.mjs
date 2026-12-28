import test from 'node:test';
import assert from 'node:assert/strict';
import {bridge} from '../fixtures/capital-bridge.mjs';
import {cashOrder} from '../src/orders.mjs';
import audit from '../evidence/capital-bridge.json' with {type:'json'};

test('capital use is funded and the order decline reconciles to the cent across both controls',()=>{
 for(const {flows,link} of audit.scenarios){
  const [a,b]=flows;
  assert.deepEqual(bridge(a,b),link);
  assert.equal(link.impact.tax,1758043040405);
  for(const r of flows){
   assert.equal(r.credits,r.fixed+r.interest+r.transferred);
   assert.equal(r.publicCredits,r.tax+r.personalCharges-r.returned);
   assert.equal(r.orders,cashOrder(r.opening,r.previous,3));
   assert.equal(r.paid+r.unfilled,r.orders);
   assert.equal(r.opening-r.paid+r.credits,r.closing);
  }
  for(const k of ['previous','opening','orders','paid']){
    assert.throws(()=>bridge(a,{...b,[k]:b[k]+1}));
  }
 }
 const [a,b]=audit.scenarios;
 assert.equal(a.link.impact.deferred,5606203917620);
 assert.equal(b.link.impact.deferred,0);
 assert.equal(a.link.decline-b.link.decline,b.flows[1].paid-a.flows[1].paid);
 assert.throws(()=>cashOrder(100,100,4));
});
