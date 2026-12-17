import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {capitals} from '../../../site/city2d-cities.js';
import {national} from '../../../site/city2d-grid.js';
import {industries,isMarketStock} from '../../../site/city2d-jobs.js';

test('only explicitly classified commodity stock qualifies for market sale',()=>{
 for(const index of [6,7,8,10])assert.equal(isMarketStock(index),true);
 for(const index of [0,1,2,3,4,5,9,11,'8',-1,1.5,12])assert.equal(isMarketStock(index),false);
 assert.equal(industries[8].product,'到站麦粮');
});

(national?test:test.skip)('authenticated shops supply freight grain; stalls transfer one owned unit and settle once',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50});
 const seller=await guest(env.db),buyer=await guest(env.db);
 const {i,j,city}=capitals[0],firm=city*12+8,paperFirm=city*12+4;
 const at={room:'street',x:i*840+300,y:j*720+200};
 const origin='http://127.0.0.1';
 const send=(person,body,path='')=>worker.fetch(new Request(origin+'/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+person.token}
 }),env);
 const ok=async(...args)=>{
  const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json();
 };
 const initial=await ok(seller);
 await ok(seller,at,'/presence');await ok(buyer,at,'/presence');
 const open={type:'stall',op:'open',item:8,amount:1,price:125,request:'catalog-grain-open'};
 assert.equal((await send(seller,open)).status,409);
 assert.equal((await send(seller,{...open,item:4,request:'catalog-paper-open'})).status,409);
 assert.equal((await send(seller,{type:'shop',firm:paperFirm,price:initial.firms[paperFirm].price,request:'catalog-paper-buy'})).status,409);
 const price=initial.firms[firm].price;
 const stocked=await ok(seller,{type:'shop',firm,price,request:'catalog-grain-stock'});
 assert.equal(stocked.account.deposit,initial.account.deposit-price);
 assert.equal(stocked.me.bag[8],1);
 const laid=await ok(seller,open),number=laid.me.stall.number;
 assert.equal(laid.me.bag[8],0);
 assert.equal(laid.me.stall.left,1);
 const buy={type:'stall',op:'buy',number,price:125,request:'catalog-grain-buy'};
 const sold=await ok(buyer,buy);
 assert.equal(sold.account.deposit,1875);
 assert.equal(sold.me.bag[8],1);
 const retry=await ok(buyer,buy);
 assert.equal(retry.replay,true);
 assert.equal(retry.me.bag[8],1);
 assert.equal(retry.account.deposit,1875);
 const settle={type:'stall',op:'collect',number,request:'catalog-grain-collect'};
 const paid=await ok(seller,settle);
 assert.equal(paid.account.deposit,stocked.account.deposit+125);
 assert.equal(paid.me.stall.left,0);
 assert.equal((await ok(seller,settle)).account.deposit,paid.account.deposit);
});
