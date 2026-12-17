import test from 'node:test';
import assert from 'node:assert/strict';
import {frontage} from '../../../site/city2d-jobs.js';
import {guest,sandbox} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {view} from '../../society/model.mjs';

test('actual authenticated supply and receipt commit together; only each current owner sees their side', async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 const worldMs=3600000;
 let paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,paused,rate:paused?0:50});
 const origin='http://127.0.0.1';
 const call=async(actor,body,path='')=>{
  const r=await worker.fetch(new Request(origin+'/api/world/society'+path,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);
  return {status:r.status,data:await r.json()};
 };
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
 const save=async()=>(await readState(env.XILE_DB)).state;
 const supplier=await guest(env.db),purchaser=await guest(env.db),clerk=await guest(env.db),visitor=await guest(env.db);
 const sellerFirm=(await ok(supplier)).firms.length,buyerFirm=sellerFirm+1;
 await ok(supplier,{type:'found',city:0,sector:6,name:'晨曦面包社',request:'dispatch-seller-fund'});
 await ok(purchaser,{type:'found',city:0,sector:4,name:'桂香卫生站',request:'dispatch-buyer-fund'});
 await ok(purchaser,{type:'contract',firm:buyerFirm,source:sellerFirm,request:'dispatch-contract'});
 await ok(clerk,{type:'apply',firm:sellerFirm,role:0,request:'dispatch-worker-joins'});
 const retail=await ok(visitor);
 await ok(visitor,{type:'shop',firm:6,price:retail.firms[6].price,request:'legacy-retail-is-not-dispatch'});
 for(const [actor,firm] of [[supplier,sellerFirm],[purchaser,buyerFirm],[visitor,6]])
  assert.equal(Object.hasOwn((await ok(actor)).firms[firm],'dispatchReceipts'),false);
 const where=frontage(0,(await save()).firms[sellerFirm].sites[0]);
 await ok(clerk,{room:where.id+':1',x:166,y:236},'/presence');
 await ok(clerk,{type:'start',request:'dispatch-start'});
 const ship={type:'deliver',firm:buyerFirm,request:'dispatch-real-order'};
 assert.equal((await call(clerk,ship)).status,409);
 await ok(clerk,{type:'duty',request:'dispatch-completed-duty'});
 const before=await save(),balances=await Promise.all([supplier,purchaser,clerk].map(async a=>(await ok(a)).account.deposit));
 assert.equal((await call(visitor,ship)).status,409);
 paused=true;assert.equal((await call(clerk,ship)).status,409);paused=false;
 env.db.exec(`CREATE TEMP TRIGGER dispatch_save_fail BEFORE INSERT ON society_world
  BEGIN SELECT RAISE(ABORT,'fixture-dispatch-failed'); END`);
 assert.equal((await call(clerk,ship)).status,503);
 env.db.exec('DROP TRIGGER dispatch_save_fail');
 const failed=await save();
 assert.equal(failed.firms[sellerFirm].cash,before.firms[sellerFirm].cash);
 assert.equal(failed.firms[buyerFirm].cash,before.firms[buyerFirm].cash);
 assert.equal(failed.firms[sellerFirm].stock,before.firms[sellerFirm].stock);
 assert.equal(failed.firms[buyerFirm].stock,before.firms[buyerFirm].stock);
 assert.equal(failed.firms[sellerFirm].dispatchReceipts,undefined);
 assert.equal(failed.firms[buyerFirm].dispatchReceipts,undefined);

 const first=await ok(clerk,ship);
 assert.equal(first.me.work.delivered,true);
 assert.equal((await ok(clerk,ship)).replay,true);
 assert.equal((await call(clerk,{...ship,request:'dispatch-second-attempt'})).status,409);
 const after=await save();
 const cashIn=after.firms[sellerFirm].cash-before.firms[sellerFirm].cash,cashOut=before.firms[buyerFirm].cash-after.firms[buyerFirm].cash;
 assert.deepEqual([cashIn,cashOut,after.treasury-before.treasury],[30,32,2]);
 assert.equal(cashIn+(after.treasury-before.treasury),cashOut);
 assert.equal(after.firms[sellerFirm].stock,before.firms[sellerFirm].stock-1);
 assert.equal(after.firms[buyerFirm].stock,before.firms[buyerFirm].stock+2);
 const sellerView=(await ok(supplier)).firms,buyerView=(await ok(purchaser)).firms;
 assert.deepEqual(sellerView[sellerFirm].dispatchReceipts,[{at:worldMs,product:6,units:1,direction:'sent',partner:'桂香卫生站',amount:cashIn}]);
 assert.deepEqual(buyerView[buyerFirm].dispatchReceipts,[{at:worldMs,product:6,units:1,direction:'received',partner:'晨曦面包社',amount:cashOut,output:2}]);
 for(const [list,idx] of [[sellerView,buyerFirm],[buyerView,sellerFirm],[(await ok(clerk)).firms,sellerFirm],[(await ok(visitor)).firms,buyerFirm]])
  assert.equal(Object.hasOwn(list[idx],'dispatchReceipts'),false);
 assert.deepEqual(await Promise.all([supplier,purchaser,clerk].map(async a=>(await ok(a)).account.deposit)),balances);
 // Simulate an ownership transition for the projection only. Do not grant
 // sale/transfer powers through the gameplay API or alter the stored fixture.
 after.firms[sellerFirm].owner=visitor.id;
 assert.equal(view(after,supplier.id).firms[sellerFirm].dispatchReceipts,undefined);
 assert.equal(view(after,visitor.id).firms[sellerFirm].dispatchReceipts,undefined);
 assert.equal(after.firms[sellerFirm].dispatchReceipts.length,1);
});
