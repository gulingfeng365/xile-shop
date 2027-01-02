import test from 'node:test';
import assert from 'node:assert/strict';
import {combine,pools} from '../fixtures/pool.mjs';
import {bankPreview} from '../fixtures/payroll-bank.mjs';

function area(district,charge,refund){
 const firms=[200,100,100,100].map(gross=>({opening:500,gross}));
 return {district,period:'2026-02',worldMs:123,records:Uint32Array.of(500*64+1),flags:Uint8Array.of(4),
  opening:Uint32Array.of(1000),charges:Uint32Array.of(charge),spend:Uint32Array.of(400),
  returned:Uint32Array.of(refund),firms};
}
test('national allocation merges deficits only into funded groups, with no new opening cash or duplicate workers',async()=>{
 const all=[area('a',200,20),area('b',20,80),area('c',50,150),area('d',100,90)];
 const {lists,shortDistricts,shared}=pools(all);
 assert.equal(shortDistricts,2);assert.equal(shared,160);
 assert.equal(lists.length,2);assert.deepEqual(lists.flat().sort(),[0,1,2,3]);
 for(const list of lists){
  const input=combine(list.map(i=>all[i]));
  await bankPreview(input,({run,balance,staff,withheld})=>{
   const r=run();assert.equal(r.replay,false);assert.deepEqual(run(),{...r,replay:true});
   assert.equal(r.opening,list.length*1000);assert.equal(r.employers,4*list.length);
   assert.equal(balance(withheld),r.charges-r.transfers);
   for(const [i,k] of list.entries())assert.equal(balance(staff(i)),1100-all[k].charges[0]+all[k].returned[0]);
  });
 }
 assert.throws(()=>pools(all.slice(1)),/unfunded/);
 assert.throws(()=>combine([all[0],all[0]]),/scope/);
 assert.throws(()=>combine([all[0],{...all[1],worldMs:222}]),/scope/);
});
test('one failed debit rolls back every district, partial retries never seed a transfer',async()=>{
 const a=area('a',100,20),b=area('b',40,120),input=combine([a,b]);
 await bankPreview(input,({run,db,balance,staff,employer})=>{
  db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(employer(7));
  assert.throws(run,/society_bank/);
  assert.equal(balance(staff(0)),1000);assert.equal(balance(staff(1)),1000);
  assert.equal(balance(employer(0)),500);assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0);
  db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(employer(7));
  assert.equal(run().closing,2200);assert.equal(run().replay,true);
 });
});
