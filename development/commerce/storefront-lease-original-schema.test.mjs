import test from 'node:test';
import assert from 'node:assert/strict';
import {openIsolatedShopLease} from './storefront-lease-original-schema.mjs';
const d='YD-XL-XLC-YX',space={id:'door-4',use:'retail',kind:'building',district:d,usableM2:88,door:{id:'door-4',point:[120,240]}};
const listing={id:'O1',unitId:'U1',revision:'q12',rightId:'isolated-owner-right',lessorFirmId:'9',buildingId:space.id,district:d,city:0,
  use:'commercial',canLet:true,occupancy:'vacant',existingOperator:null,tenant:null,currency:'联邦币',rent:31,deposit:0,periodMs:100,startsAt:300,endsAt:500,letM2:46};
const alice={principal:'A',role:'["role-a",1]'},bob={principal:'B',role:'["role-b",1]'};
const req={listingId:'O1',revision:'q12',unitId:'U1',firmId:'42',requestId:'test-only-request'};
function make(t,changes={},listingPatch={}){
 const bench=openIsolatedShopLease({elapsed:400,tick:12,
   rooms:[space],listings:[{...listing,...listingPatch}],
   people:{A:{cid:'role-a',generation:1},B:{cid:'role-b',generation:1}},
   operators:{42:{owner:'A',privateOwner:true,city:0,open:true,cash:100,...changes},
     43:{owner:'B',privateOwner:true,city:0,open:true,cash:200},9:{owner:'agent-landlord',open:true,cash:10}}});
 t.after(()=>bench.close());return bench;
}
test('original schema and enterprise P&L: single occupied unit/two contenders, no draw on personal bank',async t=>{
 const q=make(t);assert.equal(q.page(d).length,1);
 const [a,b]=await Promise.all([q.apply(alice,req),q.apply(bob,{...req,firmId:'43'})]);
 assert.equal(a.ok,true);assert.deepEqual([a.start,a.until],[400,500]);assert.equal(b.ok,false);
 assert.equal(q.firm('42').pnl.costs,31);assert.equal(q.firm('42').pnl.current.netProfit,-31);
 assert.equal(q.firm('9').pnl.revenue,31);assert.equal(q.firm('9').pnl.current.netProfit,31);
 assert.deepEqual([q.firm('42').cash,q.firm('43').cash,q.firm('9').cash],[69,200,41]);
 assert.deepEqual(q.firm('42').commercialLeaseUnits,['U1']);assert.deepEqual(q.page(d),[]);
 assert.deepEqual(await q.apply(alice,req),a);assert.equal((await q.apply(alice,{...req,revision:'changed'})).reason,'request-id-reused');
 assert.equal((await q.apply({...alice,role:'["role-a",2]'},req)).ok,false);
 assert.equal(q.head(),2);assert.equal(q.receipts(),1);assert.equal(q.bank('A'),0);assert.equal(q.bank('B'),0);
});
test('insufficient company funds, nonzero security deposit, stale quote and foreign enterprise make no postings',async t=>{
 for(const [opts,lp,actor,command] of [[{cash:5},{},alice,req],[{},{deposit:8},alice,req],[{},{},alice,{...req,revision:'old'}],[{},{},bob,req]]){
   const q=make(t,opts,lp);assert.equal((await q.apply(actor,command)).ok,false);
   assert.equal(q.head(),1);assert.equal(q.receipts(),0);assert.equal(q.page(d).length,1);assert.equal(q.firm('9').cash,10);
 }
});
test('late operator row failure rolls back unit claim, original receipt, funds and world version',async t=>{
 const q=make(t,{commercialLeaseUnits:42});await assert.rejects(q.apply(alice,req));assert.equal(q.receipts(),0);assert.equal(q.head(),1);
 assert.equal(q.page(d).length,1);assert.equal(q.firm('42').cash,100);assert.equal(q.firm('9').cash,10);
});