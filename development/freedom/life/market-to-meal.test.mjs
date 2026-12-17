import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {address} from '../../../site/city2d-jobs.js';
import {counters} from '../../../site/city2d-market.js';

test('select actual groceries, cook without minting or charging, and gift the meal once',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 let paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:paused?0:50,paused});
 const cook=await guest(env.db),friend=await guest(env.db);
 const place=env.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,seen=excluded.seen');
 const origin='http://127.0.0.1';
 const http=(who,body)=>worker.fetch(new Request(origin+'/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(who,body)=>{const res=await http(who,body);assert.equal(res.status,200,await res.clone().text());return res.json()};
 const start=await ok(cook),goods=start.bazaars[0].slice(0,3);
 for(const {index,item,price,available} of goods){
  assert.equal(available,true);
  const {x,y}=counters[index];
  place.run(cook.id,'chef',address(0,10).id+':1',x,y,0,Date.now());
  await ok(cook,{type:'produce',op:'buy',city:0,index,item,price,request:'purchase-ingredient-'+index});
 }
 const [saved,left,right]=goods.map(x=>x.item);
 const cmd={type:'produce',op:'cook',ingredients:[left,right],request:'cook-chosen-meal'};
 const pending=await ok(cook);
 assert.equal(pending.account.deposit,start.account.deposit-goods.reduce((n,q)=>n+q.price,0));
 for(const ingredients of [[left,left],[left,'未购食材'],[left],{},[left,6]]){
  assert.equal((await http(cook,{...cmd,ingredients})).status,409);
 }
 paused=true;
 assert.equal((await http(cook,cmd)).status,409);
 paused=false;
 env.db.exec(`CREATE TEMP TRIGGER fail_cook BEFORE INSERT ON society_receipts
  WHEN NEW.request_id='cook-chosen-meal' BEGIN SELECT RAISE(ABORT,'cook-save-failed'); END`);
 assert.equal((await http(cook,cmd)).status,503);
 assert.deepEqual((await ok(cook)).me.basket,pending.me.basket);
 assert.equal((await ok(cook)).me.bag[6],undefined);
 env.db.exec('DROP TRIGGER fail_cook');
 const cooked=await ok(cook,cmd);
 assert.equal(cooked.me.bag[6],1);
 assert.deepEqual(cooked.me.basket,{[saved]:1,[left]:0,[right]:0});
 assert.equal(cooked.account.deposit,pending.account.deposit);
 assert.equal((await ok(cook,cmd)).replay,true);
 assert.equal((await ok(cook)).me.bag[6],1);
 place.run(cook.id,'chef','street',160,200,0,Date.now());
 place.run(friend.id,'guest','street',170,200,0,Date.now());
 await ok(cook,{type:'social',op:'giftOffer',alias:'guest',item:6,request:'offer-cooked-food'});
 const result=await ok(friend,{type:'social',op:'giftAccept',alias:'chef',offer:'offer-cooked-food',request:'accept-cooked-food'});
 assert.equal(result.me.bag[6],1);
 assert.equal((await ok(cook)).me.bag[6],0);
 assert.equal((await ok(cook)).account.deposit,pending.account.deposit);
});

test('legacy cook defaults to the first two available units, including two of the same item',async()=>{
 const {produceTrade}=await import('../../society/market.mjs');
 const check=(condition,message)=>assert.ok(condition,message);
 const first={basket:{白菜:2,洋葱:1},bag:{}};
 assert.equal(produceTrade({},first,{op:'cook'},null,check)[0],0);
 assert.deepEqual(first,{basket:{白菜:0,洋葱:1},bag:{6:1}});
 const second={basket:{白菜:1,洋葱:2},bag:{6:1}};
 produceTrade({},second,{op:'cook',ingredients:['洋葱','洋葱']},null,check);
 assert.deepEqual(second,{basket:{白菜:1,洋葱:0},bag:{6:2}});
});
