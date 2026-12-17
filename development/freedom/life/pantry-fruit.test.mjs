import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {produceTrade} from '../../society/market.mjs';
import {address} from '../../../site/city2d-jobs.js';
import {counters,isMarketFruit} from '../../../site/city2d-market.js';

test('fruit comes from the existing fruit catalogue, uses the actual cap, and cannot consume vegetables',()=>{
 const check=(x,m)=>assert.ok(x,m);
 const p={basket:{苹果:2,青椒:1},energy:98,bag:{}};
 assert.equal(isMarketFruit(['苹果']),false);
 assert.throws(()=>produceTrade({},p,{op:'eatFruit',item:'青椒'},null,check));
 const [debit,message]=produceTrade({},p,{op:'eatFruit',item:'苹果'},null,check);
 assert.equal(debit,0);assert.match(message,/体力 \+2/);
 assert.deepEqual(p,{basket:{苹果:1,青椒:1},energy:100,bag:{}});
 assert.throws(()=>produceTrade({},p,{op:'eatFruit',item:'苹果'},null,check),/体力已满/);
 assert.equal(p.basket.苹果,1);
});

test('buy existing fruit, eat once, reopen inventory and balance unchanged except original purchase',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'pantry-fruit-')),dbFile=join(folder,'pantry.sqlite');
 let env,paused=false;
 const open=()=>{const next=sandbox(dbFile);next.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:paused?0:50,paused});return next};
 env=open();
 t.after(()=>{if(env.db.isOpen)env.db.close();rmSync(folder,{recursive:true,force:true})});
 const a=await guest(env.db),other=await guest(env.db),origin='http://127.0.0.1';
 const req=(who,cmd)=>worker.fetch(new Request(origin+'/api/world/society',{
  ...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await req(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const initial=await ok(a),fruit=initial.bazaars[0].find(q=>isMarketFruit(q.item));
 assert(fruit?.available);
 const {x,y}=counters[fruit.index];
 const consume={type:'produce',op:'eatFruit',item:fruit.item,request:'eat-pantry-fruit'};
 assert.equal((await req(a,consume)).status,409);
 env.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(a.id,'taster',address(0,10).id+':1',x,y,0,Date.now());
 const bought=await ok(a,{type:'produce',op:'buy',city:fruit.city,index:fruit.index,item:fruit.item,price:fruit.price,request:'buy-pantry-fruit'});
 assert.equal(bought.me.basket[fruit.item],1);
 assert.equal(bought.account.deposit,initial.account.deposit-fruit.price);
 assert.equal((await req(other,consume)).status,409);
 env.db.prepare('DELETE FROM society_presence WHERE actor=?').run(a.id);
 paused=true;
 assert.equal((await req(a,consume)).status,409);
 paused=false;
 env.db.exec("CREATE TEMP TRIGGER fail_fruit BEFORE INSERT ON society_receipts WHEN NEW.request_id='eat-pantry-fruit' BEGIN SELECT RAISE(ABORT,'fruit-save-failed'); END");
 assert.equal((await req(a,consume)).status,503);
 const failed=await ok(a);
 assert.equal(failed.me.basket[fruit.item],1);
 assert.equal(failed.me.energy,bought.me.energy);
 env.db.exec('DROP TRIGGER fail_fruit');
 const done=await ok(a,consume);
 assert.equal(done.me.basket[fruit.item],0);
 assert.equal(done.me.energy,Math.min(100,bought.me.energy+5));
 assert.deepEqual(done.me.bag,bought.me.bag);
 assert.equal(done.account.deposit,bought.account.deposit);
 env.db.close();env=open();
 const repeated=await ok(a,consume);
 assert.equal(repeated.replay,true);
 assert.equal(repeated.me.basket[fruit.item],0);
 assert.equal(repeated.me.energy,done.me.energy);
 assert.equal(repeated.account.deposit,bought.account.deposit);
 assert.equal((await req(a,{...consume,request:'eat-pantry-fruit-again'})).status,409);
});
