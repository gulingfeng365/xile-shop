import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {auditPurchase} from './bank-reconcile.mjs';

test('SHARK-04: both freeze paths roll back; retry has one debit, one credit and one inventory transfer',async t=>{
  const e=sandbox(),db=e.db;
  t.after(()=>db.close());
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50});
  const seller=(await guest(db)).id,buyer=(await guest(db)).id;
  await processWorld(e,seller,{request:'shop0001',type:'shop',firm:6,price:18});
  const listing=await processWorld(e,seller,{request:'sell0001',type:'sell',item:6,price:26});
  const cmd={request:'purchase1',type:'purchase',sale:listing.me.offer.id,price:26};
  const audit=()=>auditPurchase(e.XILE_DB,buyer,cmd.request);
  const state=()=>['society_world','society_entities','society_receipts','bank_accounts','users']
    .map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all());
  for(const id of [buyer,seller]) {
    db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(id);
    const before=state();
    await assert.rejects(processWorld(e,buyer,cmd),/冻结/);
    assert.equal((await audit()).reason,'missing');
    assert.deepEqual(state(),before);
    db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(id);
  }
  const settled=await processWorld(e,buyer,cmd);
  const before=state();
  assert.equal(settled.account.deposit,1974);
  assert.equal(settled.me.bag[6],1);
  assert.equal((await processWorld(e,seller)).account.deposit,2008);
  assert.equal((await processWorld(e,buyer,cmd)).replay,true);
  await assert.rejects(processWorld(e,buyer,{...cmd,price:27}),/请求编号/);
  assert.deepEqual(await audit(),{ok:true,revision:3,amount:26});
  assert.deepEqual(state(),before);
  // Corruption injection in the isolated in-memory test database only.
  db.exec("UPDATE society_receipts SET delta=25 WHERE command='sale'");
  assert.equal((await audit()).reason,'unbalanced');
});
