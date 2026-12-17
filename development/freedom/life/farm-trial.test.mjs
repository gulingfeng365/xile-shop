import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';

test('isolated sow and harvest use real grain, and one harvested unit can be sold exactly once',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'freedom-farm-trial-')),path=join(folder,'trial.sqlite');
 let env,now=3600000,paused=false;
 function open(enabled=true){
  const e=sandbox(path);
  if(enabled)e.SOCIETY_FARM='isolated';
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:paused?0:50,paused});
  return e;
 }
 env=open(false);
 t.after(()=>{if(env.db.isOpen)env.db.close();rmSync(folder,{recursive:true,force:true})});
 const farmer=await guest(env.db),buyer=await guest(env.db),origin='http://127.0.0.1';
 const request=(who,body,path='')=>worker.fetch(new Request(origin+'/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{
  const r=await request(...args);assert.equal(r.status,200,await r.clone().text());return r.json();
 };
 const denied=async(who,body)=>assert.equal((await request(who,body)).status,409);
 const place=(who,room='district-0-10:1',x=420,y=250)=>ok(who,{room,x,y},'/presence');
 const sow={type:'farmTrial',op:'sow',request:'farm-trial-sow'};
 const pick={type:'farmTrial',op:'harvest',request:'farm-trial-harvest'};
 const wheat=10;
 const initial=await ok(farmer);
 assert.equal(Object.hasOwn(initial,'farmTrial'),false);
 // One genuine existing farm stock sale establishes seed provenance.
 const quote=initial.firms[wheat].price;
 const seed=await ok(farmer,{type:'shop',firm:wheat,price:quote,request:'farm-trial-seed'});
 assert.equal(seed.me.bag[wheat],1);
 assert.equal(seed.account.deposit,initial.account.deposit-quote);
 await place(farmer);
 await denied(farmer,sow);
 assert.equal((await ok(farmer)).me.bag[wheat],1);
 env.SOCIETY_FARM='isolated';

 await place(farmer,'street',420,250);
 await denied(farmer,sow);
 await place(farmer,'district-0-10:1',80,80);
 await denied(farmer,sow);
 await place(farmer);await place(buyer);
 await denied(buyer,{...sow,request:'farm-no-seed'});
 paused=true;
 await denied(farmer,sow);
 assert.equal((await ok(farmer)).me.bag[wheat],1);
 paused=false;
 assert.equal((await ok(farmer)).farmTrial.plot,null);
 const planted=await ok(farmer,sow);
 const readyAt=now+720000;
 assert.deepEqual(planted.farmTrial.plot,{startedAt:now,readyAt});
 assert.equal(planted.me.bag[wheat],0);
 assert.equal(planted.account.deposit,seed.account.deposit);
 assert.equal((await ok(farmer,sow)).replay,true);
 await denied(farmer,{...sow,request:'farm-trial-sow-again'});
 assert.equal((await ok(buyer)).farmTrial.plot,null);
 await denied(buyer,{...pick,request:'farm-other-harvest'});
 now=readyAt-1;
 await place(farmer);
 await denied(farmer,pick);
 assert.equal((await ok(farmer)).me.bag[wheat],0);

 env.db.close();env=open();
 assert.deepEqual((await ok(farmer)).farmTrial.plot,planted.farmTrial.plot);
 assert.equal((await ok(buyer)).farmTrial.plot,null);
 now=readyAt;
 await place(farmer,'street',420,250);
 await denied(farmer,pick);
 await place(farmer);
 paused=true;
 await denied(farmer,pick);
 assert.deepEqual((await ok(farmer)).farmTrial.plot,planted.farmTrial.plot);
 paused=false;
 env.db.exec("CREATE TEMP TRIGGER fail_farm_trial BEFORE INSERT ON society_receipts WHEN NEW.request_id='farm-trial-harvest' BEGIN SELECT RAISE(ABORT,'farm-save-failed'); END");
 assert.equal((await request(farmer,pick)).status,503);
 const failed=await ok(farmer);
 assert.deepEqual(failed.farmTrial.plot,planted.farmTrial.plot);
 assert.equal(failed.me.bag[wheat],0);
 assert.equal(failed.account.deposit,seed.account.deposit);
 env.db.exec('DROP TRIGGER fail_farm_trial');
 await place(farmer);
 const harvested=await ok(farmer,pick);
 assert.equal(harvested.farmTrial.plot,null);
 assert.equal(harvested.me.bag[wheat],2);
 assert.equal(harvested.account.deposit,seed.account.deposit);
 assert.equal((await ok(farmer,pick)).replay,true);
 await denied(farmer,{...pick,request:'farm-trial-harvest-again'});

 const buyerBefore=await ok(buyer),salePrice=37;
 const listed=await ok(farmer,{type:'sell',item:wheat,price:salePrice,request:'farm-trial-sell'});
 assert.equal(listed.me.bag[wheat],1);
 const listing=listed.offers.find(q=>q.mine);
 assert.equal(listing.item,wheat);
 const quoteCurrent=(await ok(buyer)).offers.find(q=>q.id===listing.id);
 assert.equal(quoteCurrent.price,salePrice);
 const buy={type:'purchase',sale:listing.id,price:quoteCurrent.price,request:'farm-trial-purchase'};
 const sold=await ok(buyer,buy);
 assert.equal(sold.me.bag[wheat],1);
 assert.equal(sold.account.deposit,buyerBefore.account.deposit-quoteCurrent.price);
 assert.equal((await ok(buyer,buy)).replay,true);
 await denied(buyer,{...buy,request:'farm-trial-purchase-again'});
 env.db.close();env=open();
 const after=await ok(farmer),finalBuyer=await ok(buyer);
 assert.equal(after.farmTrial.plot,null);
 assert.equal(after.me.bag[wheat],1);
 assert.equal(after.account.deposit,seed.account.deposit+quoteCurrent.price);
 assert.equal(finalBuyer.me.bag[wheat],1);
 assert.equal(finalBuyer.account.deposit,sold.account.deposit);
 assert.equal(finalBuyer.offers.some(q=>q.id===listing.id),false);
});
