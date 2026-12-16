import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';

// Always use a new database. No preview server, real accounts or service bindings.
function isolated(t){
 const folder=mkdtempSync(join(tmpdir(),'xile-save-')),path=join(folder,'trial.sqlite');
 const opened=new Set();
 t.after(()=>{for(const db of opened)if(db.isOpen)db.close();rmSync(folder,{recursive:true,force:true})});
 return ()=>{
  const env=sandbox(path);opened.add(env.db);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50,paused:false});
  return env;
 };
}
const buy={type:'shop',firm:6,price:18,request:'purchase-0001'};
function snapshot(db){
 return ['society_world','society_entities','society_receipts','bank_accounts'].map(
  name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all());
}

test('SHARK-05: racing sessions and a retry after reopening charge and save once',async t=>{
 const open=isolated(t),a=open(),b=open(),{id}=await guest(a.db);
 let races=0;
 for(const env of [a,b]){
  const batch=env.XILE_DB.batch;
  env.XILE_DB.batch=stmts=>{
   try{return batch(stmts)}
   catch(e){if(/society_conflict|UNIQUE constraint/.test(e.message))races++;throw e}
  };
 }
 const pair=await Promise.all([a,b].map(env=>processWorld(env,id,buy)));
 assert.equal(races,1);
 assert.deepEqual(pair.map(p=>p.replay).sort(),[false,true]);
 const before=snapshot(a.db);a.db.close();b.db.close();
 const c=open(),retry=await processWorld(c,id,buy);
 assert.equal(retry.replay,true);
 assert.equal(retry.me.bag[6],1);
 assert.equal(retry.account.deposit,1982);
 assert.equal((await readState(c.XILE_DB)).version,1);
 await assert.rejects(processWorld(c,id,{...buy,price:19}),/请求编号已被使用/);
 assert.deepEqual(snapshot(c.db),before);
});

test('SHARK-05: fail final save after bank posting and entity writes; reopen cleanly and retry',async t=>{
 const open=isolated(t),a=open(),{id}=await guest(a.db);
 await processWorld(a,id);
 const before=snapshot(a.db);
 // Only raise once the transaction has reached the intended intermediate state.
 a.db.exec(`CREATE TEMP TRIGGER shark_failure BEFORE INSERT ON society_world
  WHEN EXISTS (SELECT 1 FROM bank_accounts WHERE deposit=1982)
   AND EXISTS (SELECT 1 FROM society_entities WHERE revision=NEW.version)
   AND EXISTS (SELECT 1 FROM society_receipts WHERE request_id='purchase-0001')
  BEGIN SELECT RAISE(ABORT,'injected-save-failure'); END`);
 await assert.rejects(processWorld(a,id,buy),/injected-save-failure/);
 assert.deepEqual(snapshot(a.db),before);
 a.db.close();
 const b=open();
 assert.deepEqual(snapshot(b.db),before);
 const purchased=await processWorld(b,id,buy);
 assert.equal(purchased.replay,false);
 assert.equal(purchased.account.deposit,1982);
 assert.equal(purchased.me.bag[6],1);
 assert.equal((await readState(b.XILE_DB)).version,2);
});

test('SHARK-05: frozen payee rolls back payer, goods, receipts and world in one transaction',async t=>{
 const open=isolated(t),a=open(),{id:seller}=await guest(a.db),{id:buyer}=await guest(a.db);
 await processWorld(a,seller,buy);
 const listing=await processWorld(a,seller,{type:'sell',item:6,price:26,request:'list-00001'});
 const order={type:'purchase',sale:listing.me.offer.id,price:26,request:'order-0001'};
 const freeze=a.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?');
 freeze.run(1,seller);
 const frozen=snapshot(a.db);
 await assert.rejects(processWorld(a,buyer,order),/冻结/);
 assert.deepEqual(snapshot(a.db),frozen);
 freeze.run(0,seller);
 assert.equal((await processWorld(a,buyer,order)).account.deposit,1974);
 assert.equal((await processWorld(a,seller)).account.deposit,2008);
 const posted=snapshot(a.db);
 assert.equal((await processWorld(a,buyer,order)).replay,true);
 assert.deepEqual(snapshot(a.db),posted);
});

test('SHARK-05: five CAS conflicts leave no half-post and can be retried',async t=>{
 const env=isolated(t)(),{id}=await guest(env.db);
 const before=snapshot(env.db);
 const realBatch=env.XILE_DB.batch;
 let attempts=0;
 // Simulate only the retryable CAS outcome at the database boundary.
 env.XILE_DB.batch=()=>{attempts++;throw new Error('society_conflict')};
 await assert.rejects(processWorld(env,id,buy),/城市繁忙/);
 assert.equal(attempts,5);
 assert.deepEqual(snapshot(env.db),before);
 env.XILE_DB.batch=realBatch;
 const result=await processWorld(env,id,buy);
 assert.equal(result.account.deposit,1982);
 assert.equal(result.me.bag[6],1);
 assert.equal((await processWorld(env,id,buy)).replay,true);
});
