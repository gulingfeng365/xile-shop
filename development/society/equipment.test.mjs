import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,create} from './model.mjs';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {presence} from './presence.mjs';

test('All three cities retain 12 types of cabinet tickets when packing, retrieving and returning',()=>{
 for(let firm=0;firm<36;firm++){
  const s=create(0),id='resident';
  const send=(type,attrs={})=>act(s,id,{type,firm,...attrs});
  send('counter',{choice:'borrow'});
  const p=s.people[id],ticket=p.carried.ticket;
  assert.throws(()=>send('packObject',{ticket:ticket+1,packed:true}));
  send('packObject',{ticket,packed:true});
  assert.throws(()=>send('counter',{choice:'borrow'}));
  assert.throws(()=>send('packObject',{ticket,packed:true}));
  assert.equal(s.firms[firm].onShelf,3);
  send('packObject',{ticket,packed:false});
  assert.equal(p.carried.ticket,ticket);
  send('counter',{choice:'return',ticket});
  assert.equal(s.firms[firm].onShelf,4);
  assert.equal(p.carried,undefined);
 }
});
test('A purchased meal supplies two servings and no additional cash or total energy, even on retry',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const {id}=await guest(env.db);
 const send=(type,fields={})=>processWorld(env,id,{type,request:crypto.randomUUID(),...fields});
 await assert.rejects(send('divideMeal'),/营养餐/);
 const v=await send('shop',{firm:6,price:18});
 await send('apply',{firm:0,role:0});
 await send('start');
 const before=await send('duty');
 const request=crypto.randomUUID();
 await send('divideMeal',{request});
 const replay=await send('divideMeal',{request});
 assert.equal(replay.replay,true);
 assert.equal(replay.me.servings,2);
 assert.equal(replay.me.bag[6],0);
 assert.equal(replay.account.deposit,v.account.deposit);
 await assert.rejects(send('eat'),/营养餐/);
 await send('eatServing');
 const done=await send('eatServing');
 assert.equal(done.me.energy,before.me.energy+35);
 assert.equal(done.me.servings,0);
 await assert.rejects(send('eatServing'),/餐点/);
});
test('Putting a library book away preserves the loan and hides the held parcel from passersby',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const reader=await guest(env.db),peer=await guest(env.db);
 const desk={room:'district-0-5:1',x:166,y:236};
 const ping=user=>presence(env.XILE_DB,user.id,desk,Date.now(),3600000);
 await ping(reader);
 const send=(type,attrs)=>processWorld(env,reader.id,{type,firm:5,request:crypto.randomUUID(),...attrs});
 const v=await send('counter',{choice:'borrow'});
 const {ticket}=v.me.carried;
 assert.equal((await ping(peer)).nearby[0].bundle,5);
 await send('packObject',{ticket,packed:true});
 assert.equal((await ping(peer)).nearby[0].bundle,undefined);
 await send('packObject',{ticket,packed:false});
 assert.equal((await ping(peer)).nearby[0].bundle,5);
});
