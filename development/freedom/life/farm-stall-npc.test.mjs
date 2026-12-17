import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState,writeState} from '../../society/storage.mjs';
import {farmTrialConfig as plot} from '../../society/farm-trial.mjs';
import {streetSales} from '../../society/stalls.mjs';
import {capitals} from '../../../site/city2d-cities.js';
import {national,streetTop} from '../../../site/city2d-grid.js';

(national?test:test.skip)('one outdoor NPC purchase of harvested wheat survives save/reopen and pays the grower exactly once',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'farm-stall-npc-')),path=join(dir,'scope.sqlite');
 let now=3600000,env;
 function open(){
  const e=sandbox(path);e.SOCIETY_FARM='isolated';
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
  return e;
 }
 env=open();
 t.after(()=>{if(env.db.isOpen)env.db.close();rmSync(dir,{recursive:true,force:true})});
 const grower=await guest(env.db),observer=await guest(env.db),origin='http://127.0.0.1';
 const request=(who,body,path='')=>worker.fetch(new Request(origin+'/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await request(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const field={room:plot.room,x:plot.x,y:plot.y};
 const {i,j,city}=capitals[plot.city],outdoor={room:'street',x:i*840+300,y:streetTop(j)+200};
 const firm=plot.city*12+plot.item;
 const before=await ok(grower),observerBefore=(await ok(observer)).account.deposit;
 const price=before.firms[firm].price;
 const seed=await ok(grower,{type:'shop',firm,price,request:'npc-farm-seed'});
 assert.equal(seed.me.bag[plot.item],plot.seedUnits);
 assert.equal(seed.account.deposit,before.account.deposit-price);
 await ok(grower,field,'/presence');
 const planted=await ok(grower,{type:'farmTrial',op:'sow',request:'npc-farm-sow'});
 assert.equal(planted.me.bag[plot.item],0);
 assert.equal(planted.account.deposit,seed.account.deposit);
 now=planted.farmTrial.plot.readyAt;
 await ok(grower,field,'/presence');
 const harvest={type:'farmTrial',op:'harvest',request:'npc-farm-harvest'};
 const reaped=await ok(grower,harvest);
 assert.equal(reaped.me.bag[plot.item],plot.harvestUnits);
 assert.equal(reaped.account.deposit,seed.account.deposit);
 assert.equal((await ok(grower,harvest)).replay,true);
 await ok(grower,outdoor,'/presence');
 // The player chooses to match the observed farm shop price; no market price
 // or NPC decision function in the application is overridden.
 const listing=await ok(grower,{type:'stall',op:'open',item:plot.item,price,amount:plot.harvestUnits,request:'npc-farm-stall'});
 assert.equal(listing.me.bag[plot.item],0);
 assert.equal(listing.me.stall.city,city);
 assert.equal(listing.me.stall.left,plot.harvestUnits);
 assert.equal(listing.me.stall.till,0);
 assert.equal(listing.account.deposit,seed.account.deposit);

 const snap=await readState(env.XILE_DB),s=snap.state,stall=s.people[grower.id].stall;
 const cohort=s.npcs.slice(city*60,city*60+60);
 // Controlled affordability scenario: unchanged real NPCs and real shop
 // conditions, only their sandbox purse balances are set for this fixture.
 for(const npc of cohort)npc.funds=price-1;
 streetSales(s);
 assert.equal(stall.left,plot.harvestUnits);
 assert.equal(stall.till,0);
 assert(cohort.every(npc=>npc.funds===price-1));

 const actualBuyer=(stall.number+s.tick*11+1)%60;
 cohort[actualBuyer].funds=price;
 const budgetBefore=cohort.map(npc=>npc.funds);
 const grainBefore=cohort.map(npc=>npc.purchases?.[plot.item]??0);
 streetSales(s);
 assert.deepEqual(cohort.map((npc,k)=>budgetBefore[k]-npc.funds),budgetBefore.map((_,k)=>k===actualBuyer?price:0));
 assert.deepEqual(cohort.map((npc,k)=>(npc.purchases?.[plot.item]??0)-grainBefore[k]),grainBefore.map((_,k)=>k===actualBuyer?1:0));
 assert.equal(stall.left,plot.harvestUnits-1);
 assert.equal(stall.till,price);
 assert.equal(stall.sold,1);
 assert.equal(s.people[grower.id].bag[plot.item]+stall.left+1,plot.harvestUnits);
 streetSales(s);
 assert.equal(stall.till,price);
 assert.equal(stall.left,plot.harvestUnits-1);
 const version=snap.version+1;
 await env.XILE_DB.batch([
  env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','farm-stall-npc-checkpoint','fixture',0,version,now),
  ...writeState(env.XILE_DB,s,version,snap.previous)
 ]);

 env.db.close();env=open();
 const persisted=(await readState(env.XILE_DB)).state;
 const buyer=persisted.npcs[city*60+actualBuyer];
 assert.equal(buyer.funds,0);
 assert.equal(buyer.purchases[plot.item],grainBefore[actualBuyer]+1);
 const outstanding=await ok(grower);
 assert.equal(outstanding.account.deposit,seed.account.deposit); // till, not account
 assert.equal(outstanding.me.stall.till,price);
 const collect={type:'stall',op:'collect',number:stall.number,request:'npc-farm-collect'};
 await ok(observer,outdoor,'/presence');
 assert.equal((await request(observer,collect)).status,409);
 await ok(grower,outdoor,'/presence');
 const paid=await ok(grower,collect);
 assert.equal(paid.account.deposit,seed.account.deposit+price);
 assert.equal(paid.me.stall.till,0);
 assert.equal((await ok(grower,collect)).replay,true);
 assert.equal((await ok(grower,{...collect,request:'npc-farm-collect-again'})).account.deposit,paid.account.deposit);
 const closed=await ok(grower,{type:'stall',op:'close',number:stall.number,request:'npc-farm-close'});
 assert.equal(closed.me.bag[plot.item],plot.harvestUnits-1);
 assert.equal(closed.account.deposit,paid.account.deposit);
 assert.equal(closed.me.stall,undefined);
 assert.equal((await ok(observer)).account.deposit,observerBefore);
});
