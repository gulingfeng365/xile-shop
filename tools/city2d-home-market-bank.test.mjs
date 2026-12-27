import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';

async function setup(t,amount=100000){
 const env=sandbox();
 t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50});
 const {id}=await guest(env.db,amount);
 const visit=command=>processWorld(env,id,command);
 const off=await visit();
 assert.equal(off.homeMarket,undefined);
 env.SOCIETY_HOME_MARKET='isolated';
 const initial=await visit();
 const [unit,rent,price]=initial.homeMarket.quotes[0];
 const buy={type:'homeMarket',op:'buy',unit,price,request:crypto.randomUUID(),revision:initial.homeMarket.revision};
 const snapshot=async()=>{
  const {state,version}=await readState(env.XILE_DB);
  const cash=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
  const receipts=env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta!=0').get(id).n;
  return {cash,receipts,version,vendor:state.firms[9].cash,title:state.people[id]?.homeTitle,lease:state.people[id]?.lease}
 };
 return {env,id,visit,buy,rent,snapshot}
}
test('receipt, bank, vendor and ownership agree after buy, replay and sale',async t=>{
 const {visit,buy,snapshot}=await setup(t);
 const before=await snapshot(),bought=await visit(buy),after=await snapshot();
 assert.equal(after.cash,before.cash-buy.price);
 assert.equal(after.vendor,before.vendor+buy.price);
 assert.equal(after.title.unit,buy.unit);
 assert.equal((await visit(buy)).replay,true);
 assert.deepEqual(await snapshot(),after);
 const sell={type:'homeMarket',op:'sell',request:crypto.randomUUID(),revision:bought.homeMarket.revision,...bought.homeMarket.sale};
 await visit(sell);const end=await snapshot();
 assert.equal(end.receipts,2);assert.equal(end.title,undefined);
 assert.equal(end.cash,after.cash+sell.price);
 assert.equal(end.vendor+end.cash,before.vendor+before.cash)
});
test('rejected debit and late entity failures leave no receipt or title',async t=>{
 const {env,visit,buy,snapshot}=await setup(t,1);
 let before=await snapshot();
 await assert.rejects(visit(buy),/银行/);assert.deepEqual(await snapshot(),before);
 env.db.exec('UPDATE bank_accounts SET deposit=100000,frozen=1');
 before=await snapshot();
 await assert.rejects(visit(buy),/银行/);assert.deepEqual(await snapshot(),before);
 env.db.exec("UPDATE bank_accounts SET frozen=0; CREATE TRIGGER interrupt_save BEFORE INSERT ON society_entities BEGIN SELECT RAISE(ABORT,'save_failed'); END");
 await assert.rejects(visit(buy),/save_failed/);assert.deepEqual(await snapshot(),before)
});
test('two applicants for one apartment settle once, including a lease versus purchase',async t=>{
 const {env,visit,buy,rent}=await setup(t);
 const {id}=await guest(env.db,100000);
 await processWorld(env,id);
 const lease={...buy,price:rent,op:'rent',request:crypto.randomUUID()};
 const results=await Promise.allSettled([visit(buy),processWorld(env,id,lease)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.match(results.find(r=>r.status==='rejected').reason.message,/售出|租用/);
 const {state}=await readState(env.XILE_DB);
 const owners=Object.values(state.people).filter(p=>p.lease?.unit===buy.unit||p.homeTitle?.unit===buy.unit);
 assert.equal(owners.length,1);
 const total=env.db.prepare('SELECT sum(deposit) amount FROM bank_accounts').get().amount;
 assert.equal(total,200000-(owners[0].lease?rent:buy.price));
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta!=0').get().n,1)
});
