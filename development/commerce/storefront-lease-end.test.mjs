import test from 'node:test';
import assert from 'node:assert/strict';
import {openIsolatedShopLease} from './storefront-lease-original-schema.mjs';
import {leaseEnding} from './storefront-lease-end.mjs';
const d='YD-XL-XLC-YX',space={id:'door-4',use:'retail',kind:'building',district:d,usableM2:88,door:{id:'door-4',point:[120,240]}};
const offer={id:'O1',unitId:'U1',revision:'q12',rightId:'synthetic-owner-right',lessorFirmId:'9',buildingId:space.id,district:d,city:0,
 use:'commercial',canLet:true,occupancy:'vacant',existingOperator:null,tenant:null,currency:'联邦币',
 rent:31,deposit:0,periodMs:100,startsAt:300,endsAt:500,letM2:46,allowEarlySurrender:true,earlyRefund:'none'};
const next={...offer,id:'O2',revision:'q13',rent:40,startsAt:450,endsAt:700};
const alice={principal:'A',role:'["role-a",1]'},bob={principal:'B',role:'["role-b",1]'};
const req={listingId:offer.id,revision:offer.revision,unitId:'U1',firmId:'42',requestId:'start-1'};
function make(t,{reoffers=[],patch={}}={}){
 const bench=openIsolatedShopLease({elapsed:400,tick:12,reoffers,rooms:[space],listings:[{...offer,...patch}],
 people:{A:{cid:'role-a',generation:1},B:{cid:'role-b',generation:1}},
 operators:{42:{owner:'A',privateOwner:true,city:0,open:true,cash:100,history:['original business']},
 43:{owner:'B',privateOwner:true,city:0,open:true,cash:200},9:{owner:'landlord',open:true,cash:10}}});
 t.after(()=>bench.close());return bench;
}
const endReq=r=>({unitId:'U1',leaseId:r.leaseId,requestId:'end-1'});
test('early surrender only with original no-refund terms; original company persists, wrong role cannot end',async t=>{
 const q=make(t),a=await q.apply(alice,req),end=endReq(a);
 assert.equal(a.ok,true);assert.equal((await q.surrender(bob,end)).reason,'not-managed');
 assert.equal((await q.surrender({...alice,role:'["role-a",2]'},end)).reason,'wrong-role');
 assert.equal((await q.expire('U1',a.leaseId)).reason,'not-due');
 const r=await q.surrender(alice,end);
 assert.deepEqual([r.ok,r.reason,r.refund,r.advertised],[true,'surrendered',0,false]);
 assert.deepEqual(await q.surrender(alice,end),r);assert.equal((await q.surrender(alice,{...end,leaseId:'other'})).reason,'request-id-reused');
 assert.deepEqual(q.firm('42').history,['original business']);assert.deepEqual(q.firm('42').commercialLeaseUnits,[]);
 assert.equal(q.firm('42').pnl.costs,31);assert.equal(q.firm('9').pnl.revenue,31);
 assert.deepEqual([q.firm('42').cash,q.firm('9').cash,q.bank('A')],[69,41,0]);assert.equal(q.receipts(),2);assert.deepEqual(q.page(d),[]);
 assert.equal((await q.apply(bob,{...req,firmId:'43'})).ok,false);
});
test('elapsed expiry, fresh authorized advertisement and new enterprise binding; old close cannot remove new tenant',async t=>{
 const q=make(t,{reoffers:[next]}),a=await q.apply(alice,req),end=endReq(a);
 await q.advanceElapsed(499);assert.equal((await q.expire('U1',a.leaseId)).reason,'not-due');
 await q.advanceElapsed(500);const result=await q.expire('U1',a.leaseId);assert.equal(result.reason,'expired');
 assert.equal(result.advertised,true);assert.equal(q.page(d)[0].id,next.id);
 assert.equal((await q.apply(bob,{...req,firmId:'43'})).ok,false);
 const b=await q.apply(bob,{...req,listingId:next.id,revision:next.revision,firmId:'43'});
 assert.equal(b.ok,true);assert.notEqual(a.leaseId,b.leaseId);
 assert.deepEqual(await q.expire('U1',a.leaseId),result);
 assert.equal((await q.surrender(alice,end)).reason,'lease-not-current');
 assert.deepEqual(q.firm('43').commercialLeaseUnits,['U1']);assert.deepEqual(q.page(d),[]);
 assert.deepEqual([q.firm('42').cash,q.firm('43').cash,q.firm('9').cash],[69,160,81]);
 assert.equal(q.firm('9').pnl.revenue,71);assert.equal(q.receipts(),3);
});
test('unknown deposit resolution, old quote, wrong source or timing never becomes refund or unauthorized new offer',async t=>{
 assert.equal(leaseEnding({lease:{id:'L',unitId:'U',firmId:'F',start:10,until:20,deposit:25},now:20,mode:'expiry'}).reason,'escrow-resolution-required');
 for(const newOffer of [offer,{...next,rightId:'wrong'},{...next,endsAt:499},{...next,letM2:999},{...next,letM2:47},{...next,letM2:45},{...next,tenant:'another'}]){
   const q=make(t,{reoffers:[newOffer],patch:{allowEarlySurrender:false,earlyRefund:null}});
   const a=await q.apply(alice,req);assert.equal((await q.surrender(alice,endReq(a))).reason,'early-surrender-terms-unverified');
   await q.advanceElapsed(500);assert.equal((await q.expire('U1',a.leaseId)).advertised,false);
   assert.deepEqual(q.page(d),[]);assert.equal(q.firm('42').cash,69);assert.equal(q.receipts(),2);
 }
});
test('expiry and manual surrender at same elapsed boundary contend; only one final receipt and release',async t=>{
 const q=make(t,{reoffers:[next]}),a=await q.apply(alice,req);
 await q.advanceElapsed(500);
 const r=await Promise.all([q.expire('U1',a.leaseId),q.surrender(alice,endReq(a))]);
 assert.equal(r.filter(x=>x.ok).length,1);assert.equal(q.receipts(),2);assert.equal(q.head(),3);
 assert.equal(q.page(d)[0].id,next.id);assert.equal(q.firm('9').cash,41);
});

test('reoffer unique-key conflict rolls back closing receipt and original active binding',async t=>{
 const second={...offer,id:'COLLIDE',unitId:'U9',letM2:42};
 const q=openIsolatedShopLease({elapsed:400,tick:12,reoffers:[{...next,id:'COLLIDE'}],
   rooms:[space],listings:[offer,second],
   people:{A:{cid:'role-a',generation:1}},
   operators:{42:{owner:'A',privateOwner:true,city:0,open:true,cash:100},9:{open:true,cash:10}}});
 t.after(()=>q.close());const a=await q.apply(alice,req);assert.equal(a.ok,true);
 await q.advanceElapsed(500);await assert.rejects(q.expire('U1',a.leaseId));
 assert.deepEqual(q.firm('42').commercialLeaseUnits,['U1']);assert.equal(q.receipts(),1);assert.equal(q.head(),2);
 assert.equal(q.firm('42').cash,69);assert.equal(q.firm('9').cash,41);
});

test('surrender captures the identity and lease before queueing',async t=>{
 const q=make(t),s={...alice},a=await q.apply(alice,req),end=endReq(a),work=q.surrender(s,end);
 Object.assign(s,bob);end.leaseId='another';
 const result=await work;assert.equal(result.ok,true);
 assert.deepEqual(await q.surrender(alice,endReq(a)),result);assert.equal(q.receipts(),2);
});
