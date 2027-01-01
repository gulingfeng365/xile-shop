import test from 'node:test';
import assert from 'node:assert/strict';
import {shopTrial} from '../fixtures/load/commerce.mjs';
import {slots,buyer} from '../fixtures/load/scenarios.mjs';

test('one registered shopper per slot, independent cross-city sales, no second debit after missing reply',
 {timeout:60000},async t=>{
 for(const name of ['daily','gathering']){
  const roles=slots(name,1000);
  const indices=roles.flatMap((role,i)=>buyer(role,i)?[i]:[]);
  assert.equal(indices.length,150);
  const w=await shopTrial(name,1000,300000);
  try{
   for(const slot of [indices[0],indices.at(-1)]){
    const q={kind:'order',slot,request:'basket-'+slot+'-1'};
    assert.equal((await w.perform({...q,kind:'check'})).state,'pending');
    assert.deepEqual(await w.perform(q),{state:'received',replay:false});
    assert.deepEqual(await w.perform(q),{state:'received',replay:true});
    assert.equal((await w.perform({...q,kind:'check'})).state,'settled');
    assert.equal((await w.perform({...q,slot:slot+1,kind:'check'})).state,'denied');
   }
   const a=await w.report();
   assert.equal(a.bought,2);assert.equal(a.replayed,2);assert.equal(a.verified,2);
   assert.ok(a.db.reads>0&&a.db.writes>0);
   assert.equal(a.shops.length,name==='daily'?1:2);
   assert.ok(a.shops.every(q=>q.sold>0&&q.credited===q.debited));
   t.diagnostic(JSON.stringify([name,a.shops,a.db]));
  }finally{w.close()}
 }
});
