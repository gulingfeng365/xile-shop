// The 2 s freshness bound applies to the real motion head, not the invoice.
// Exercise real wall time in a disposable database. Never relax the DB fence.
import assert from 'node:assert/strict';
import test from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {national} from '../../site/city2d-grid.js';
import {loansFixture} from './world63-family-mobility-loans-fixture.mjs';
import {origin} from './world63-family-mobility-gateway-fixture.mjs';
import {createFamilyFinance,familyFinanceAuthority,familyFinancePath} from './world63-family-mobility-loans.mjs';

async function visit(t){
 const s=await loansFixture();
 t.after(s.close);
 await s.atDealer();
 const head=()=>s.db.prepare("SELECT seq,x,y,real_ms FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").get(s.uid);
 const start=head(),initial=await s.read();
 const {offer}=await(await s.call()).json();
 const submitWithBank=beforeRead=>{
  const bank={async fetch(...args){await beforeRead();return s.bank.fetch(...args)}};
  const handle=createFamilyFinance({bank,manifestId:'test',readPeers:async()=>[]},familyFinanceAuthority);
  return handle(new Request(origin+familyFinancePath,{method:'POST',body:JSON.stringify({actionRef:offer.actionRef}),
   headers:{cookie:s.cookie,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',origin}}),s.env);
 };
 return {...s,start,head,initial,offer,submitWithBank};
}

if(national)test('a long read never expires the order or makes an old position current. A slow bank can recheck the unchanged head',async t=>{
 const s=await visit(t),ref=s.offer.actionRef;
 await delay(2100);
 assert.equal((await s.call(ref)).status,409);
 assert.deepEqual(s.head(),s.start);
 assert.deepEqual(await s.read(),s.initial);
 // Original map records the next stationary sample before confirmation.
 await s.atDealer();
 const fresh=s.head();
 assert.equal(fresh.seq,s.start.seq+1);
 const result=await s.submitWithBank(()=>delay(2100));
 assert.equal(result.status,200);
 const held=s.head();
 assert.ok(held.real_ms-fresh.real_ms>=2000);
 assert.deepEqual([held.seq,held.x,held.y],[fresh.seq+1,s.start.x,s.start.y]);
 const paid=await s.read();
 assert.deepEqual([paid.loans,paid.liens,paid.stock,paid.deposit],[1,1,1,5000]);
 assert.deepEqual(await(await s.call(ref)).json(),{ok:true,replayed:true});
 assert.deepEqual(await s.read(),paid);assert.deepEqual(s.head(),held);
 const {bill}=await(await s.call()).json();
 await delay(2100);
 assert.equal((await s.call(bill.options.find(v=>v.kind==='advance').actionRef)).status,200);
 assert.equal((await s.read()).paid,51);
 assert.deepEqual(s.head(),held);
});

if(national)test('a different map sequence during the payment check invalidates confirmation even at the same coordinates',async t=>{
 const s=await visit(t);
 const result=await s.submitWithBank(async()=>{await delay(30);await s.atDealer()});
 assert.equal(result.status,409);
 assert.equal(s.head().seq,s.start.seq+1);
 assert.deepEqual(await s.read(),s.initial);
 assert.equal((await s.call(s.offer.actionRef)).status,200);
 assert.equal((await s.read()).loans,1);
});
