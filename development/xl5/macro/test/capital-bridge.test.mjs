import test from 'node:test';
import assert from 'node:assert/strict';
import {bridge} from '../fixtures/capital-bridge.mjs';
import {cashOrder} from '../src/orders.mjs';
import net from '../evidence/industry-operating.json' with {type:'json'};
import audit from '../evidence/capital-bridge.json' with {type:'json'};

test('capital use is funded and the order decline reconciles to the cent across control and operating periods',()=>{
 assert.deepEqual(audit.scenarios.map(q=>q.policy),['staged','continuing','operating']);
 for(const {policy,flows,link,later} of audit.scenarios){
  const [a,b]=flows;
  assert.deepEqual(bridge(a,b),link);
  if(policy!=='operating')assert.equal(link.impact.tax,1758043040405);
  assert.equal(later.length,flows.length-2);
  for(const [i,r] of later.entries()){
   assert.deepEqual(r,bridge(flows[i+1],flows[i+2],flows[i]));
   assert.equal(r.orderDecline,flows[i+1].orders-flows[i+2].orders);
   assert.equal(r.decline,r.orderDecline+r.impact.unfilled);
  }
  for(const key of ['decline','orderDecline']){
   const source=key==='decline'?'paid':'orders';
   assert.equal(later.reduce((s,q)=>s+q[key],link[key]),a[source]-flows.at(-1)[source]);
  }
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

test('tax is already budgeted at opening and all later receipts match the industry run',()=>{
 const {flows,link}=audit.scenarios[2];
 assert.equal(flows.length,12);
 assert.equal(flows[0].taxBudget,net.trial.months[0].estimatedTaxBudget);
 assert.ok(flows[0].tax<flows[0].taxBudget&&link.impact.tax<0);
 assert.ok(link.impact.production>0);
 assert.equal(link.impact.deferred,0);
 assert.ok(link.orderDecline>0&&link.orderDecline/flows[0].orders<.02);
 assert.throws(()=>bridge(flows[1],flows[2],flows[3]),/prior/);
 for(const [i,q] of flows.entries()){
  const r=net.trial.months[i];
  assert.equal(q.orders,r.ordersBySource[3]);
  assert.equal(q.paid,r.capital);
  assert.equal(q.closing,r.balances[3]);
  assert.equal(q.tax,r.paidCorporateTax);
  assert.equal(q.taxBudget,i?undefined:r.estimatedTaxBudget);
 }
});
