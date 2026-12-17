import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';
test('Private counteroffer requires a buyer confirmation and settles the actual agreed stock and amount exactly once',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50});
 const seller=await guest(env.db),buyer=await guest(env.db),third=await guest(env.db);
 const send=(who,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const stock=await ok(seller,{type:'shop',firm:6,price:(await ok(seller)).firms[6].price,request:'bargain-stock-1'});
 const posted=await ok(seller,{type:'sell',item:6,price:125,request:'bargain-sell-1'});
 const {id:sale}=posted.me.offer;
 const propose={type:'offerBargain',sale,price:82,previousPrice:125,request:'bargain-buyer-offer'};
 const buyerSide=await ok(buyer,propose);
 const id=buyerSide.offers[0].myBid.id;
 assert.equal(buyerSide.account.deposit,2000);
 assert.equal(buyerSide.offers[0].myBid.accepted,false);
 assert.equal((await ok(third)).offers[0].myBid,undefined);
 assert.equal((await ok(third)).offers[0].bids,undefined);
 const sellerSide=await ok(seller);
 assert.deepEqual(sellerSide.offers[0].bids,[{id,price:82,accepted:false}]);
 assert.equal(sellerSide.me.offer.bids,undefined);
 const accept={type:'acceptBargain',sale,price:82,previousPrice:125,bid:id,request:'bargain-accepted'};
 const buy={type:'purchase',sale,price:82,bid:id,request:'bargain-buy-actual'};
 assert.equal((await send(buyer,buy)).status,409);
 await ok(seller,accept);
 assert.equal((await ok(buyer)).account.deposit,2000);
 assert.equal((await ok(buyer)).offers[0].myBid.accepted,true);
 assert.equal((await ok(third)).offers[0].price,125);
 assert.equal((await send(third,buy)).status,409);
 // Editing the public quote resets outstanding terms without moving stock.
 await ok(seller,{type:'repriceOffer',sale,price:127,previousPrice:125,request:'bargain-reprice'});
 assert.equal((await send(buyer,buy)).status,409);
 const after=await ok(buyer,{...propose,price:83,previousPrice:127,request:'bargain-new-offer'});
 const newId=after.offers[0].myBid.id;
 assert.notEqual(newId,id);
 await ok(seller,{...accept,price:83,previousPrice:127,bid:newId,request:'bargain-new-accept'});
 const purchase={...buy,price:83,bid:newId};
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(seller.id);
 assert.equal((await send(buyer,purchase)).status,409);
 assert.equal((await ok(buyer)).account.deposit,2000);
 assert.equal((await ok(buyer)).offers[0].myBid.accepted,true);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(seller.id);
 const bought=await ok(buyer,purchase);
 assert.equal(bought.account.deposit,1917);
 assert.equal(bought.me.bag[6],1);
 assert.equal((await ok(buyer,purchase)).replay,true);
 assert.equal((await ok(seller)).account.deposit,stock.account.deposit+83);
 assert.equal((await ok(third)).offers.length,0);
 const {state}=await readState(env.XILE_DB);
 assert.deepEqual(readParticipantEvents(state,buyer.id).map(e=>e.data),[{sale,item:6,amountMinor:83}]);
});
