import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileFifo} from './enterprise-fifo-prototype.mjs';

const scope={enterprise:'fixture-kitchen',item:'meal'};
const event=(kind,version,quantity,money={})=>({kind,...scope,quantity,...money,
 receipt:{source:kind==='opening-unknown'?'inventory-snapshot':'society_receipts',
 actor:'synthetic-actor',requestId:'fixture-'+version,version}});
const inventory=(v,qty,costMinor)=>event('receipt',v,qty,{costMinor});
const sale=(v,qty,grossMinor=32,taxMinor=3)=>event('sale',v,qty,{grossMinor,taxMinor});

test('48 / 6 meal fixture costs 8 each, net of real tax once',()=>{
 const result=reconcileFifo(scope,[inventory(1,6,36+12),sale(2,1)]);
 assert.equal(result.sales[0].knownCostMinor,8);
 assert.equal(result.sales[0].grossMarginAfterSalesTaxMinor,21);
 assert.equal(result.grossMarginAfterSalesTaxMinor,21);
});
test('exact minor unit cumulative split across successive FIFO sales',()=>{
 const result=reconcileFifo(scope,[inventory(1,3,10),inventory(2,2,5),sale(3,1),sale(4,3),sale(5,1)]);
 assert.deepEqual(result.sales.map(s=>s.allocations.map(a=>a.costMinor)),[[3],[7,2],[3]]);
 assert.equal(result.sales.reduce((t,s)=>t+s.knownCostMinor,0),15);
});
test('identical out-of-order receipt replay has no effect; differing amount rejects',()=>{
 const lot=inventory(1,6,48), sold=sale(2,1);
 const baseline=reconcileFifo(scope,[lot,sold]);
 assert.deepEqual(reconcileFifo(scope,[lot,sold,lot,sold]),baseline);
 assert.throws(()=>reconcileFifo(scope,[lot,sold,{...sold,grossMinor:35}]),/conflicting replay/);
});
test('unknown opening stock blocks period margin without hiding known later cost',()=>{
 const result=reconcileFifo(scope,[event('opening-unknown',1,2),inventory(2,6,48),sale(3,3),sale(4,1)]);
 assert.deepEqual(result.sales.map(x=>[x.unknownCostUnits,x.knownCostMinor,x.grossMarginAfterSalesTaxMinor]),[[2,8,null],[0,8,21]]);
 assert.equal(result.grossMarginAfterSalesTaxMinor,null);
 assert.equal(reconcileFifo(scope,[event('opening-unknown',1,2),inventory(2,6,48)]).grossMarginAfterSalesTaxMinor,0);
});
test('refuses blank names, missing or unsupported receipt sources, ambiguous opening and short stock',()=>{
 const lot=inventory(1,1,48);
 assert.throws(()=>reconcileFifo({...scope,enterprise:''},[]),/scope/);
 assert.throws(()=>reconcileFifo(scope,[{...lot,receipt:{...lot.receipt,actor:' '}}]),/source/);
 assert.throws(()=>reconcileFifo(scope,[{...lot,receipt:{...lot.receipt,source:'display label'}}]),/source/);
 assert.throws(()=>reconcileFifo(scope,[{...lot,receipt:undefined}]),/source/);
 assert.throws(()=>reconcileFifo(scope,[lot,event('opening-unknown',2,1)]),/opening stock/);
 assert.throws(()=>reconcileFifo(scope,[lot,sale(2,2)]),/exceeds/);
});
