import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker,{hash} from '../../society/worker.mjs';
import {readState,writeState} from '../../society/storage.mjs';

test('an outstanding loan survives both explicit successions and fresh sessions without changing ownership',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const lender=await guest(env.db),borrower=await guest(env.db),other=await guest(env.db);
 const origin='http://127.0.0.1';
 const http=(who,body,path='')=>worker.fetch(new Request(origin+'/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await http(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const present=(who,x)=>ok(who,{room:'street',x,y:200},'/presence');
 const lenderAlias=(await present(lender,160)).alias,borrowerAlias=(await present(borrower,170)).alias;
 const price=(await ok(lender)).firms[8].price;
 await ok(lender,{type:'shop',firm:8,price,request:'loan-succession-stock'});
 const offer={type:'social',op:'loanOffer',alias:borrowerAlias,item:8,request:'loan-succession-offer'};
 await ok(lender,offer);
 await ok(borrower,{type:'social',op:'loanAccept',alias:lenderAlias,key:offer.request,request:'loan-succession-accept'});
 const versioned=await readState(env.XILE_DB);
 // Same test-only death precondition as growth-lineage.test; no asset fixture.
 for(const [id,number] of [[lender.id,111],[borrower.id,112]]){
  const p=versioned.state.people[id];
  p.incident={number,stage:'dead'};p.health=0;
 }
 const version=versioned.version+1;
 await env.XILE_DB.batch([
  env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','loan-succession-fixture','fixture',0,version,now),
  ...writeState(env.XILE_DB,versioned.state,version,versioned.previous)
 ]);
 now+=1000;
 const returning={type:'social',op:'loanReturn',alias:lenderAlias,key:offer.request,request:'loan-succession-return'};
 assert.equal((await http(borrower,returning)).status,409);
 assert.equal((await ok(lender)).itemLoans.lent.item,8);
 assert.equal((await ok(borrower)).itemLoans.borrowed.item,8);
 const a={type:'continueLife',stage:'dead',heir:'new',name:'沐川',number:111,request:'loan-lender-continue'};
 const b={...a,heir:0,number:112,request:'loan-borrower-continue'};
 assert.equal((await ok(lender,a)).life.generation,2);
 assert.equal((await http(borrower,returning)).status,409);
 assert.equal((await ok(borrower,b)).life.generation,2);
 for(const who of [lender,borrower]){
  const token=crypto.randomUUID();
  env.db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token),who.id);
  env.db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').run(who.id);
  who.token=token;
 }
 assert.equal((await present(lender,160)).alias,lenderAlias);
 assert.equal((await present(borrower,170)).alias,borrowerAlias);
 await present(other,165);
 assert.equal((await http(other,returning)).status,409);
 assert.equal((await ok(borrower,returning)).itemLoans.borrowed,null);
 assert.equal((await ok(borrower,returning)).replay,true);
 const owner=await ok(lender);
 assert.equal(owner.me.bag[8],1);
 assert.equal(owner.itemLoans.lent,null);
 assert.equal(owner.account.deposit,2000-price);
 assert.equal((await ok(borrower)).account.deposit,2000);
});
