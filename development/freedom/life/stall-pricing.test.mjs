import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,quote} from '../../society/model.mjs';
import {streetSales} from '../../society/stalls.mjs';
import {sandbox,guest} from '../../society/preview.mjs';
import {presence} from '../../society/presence.mjs';
import {processWorld} from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {capitals} from '../../../site/city2d-cities.js';
import {readParticipantEvents} from '../shark/world-events.mjs';
import {national} from '../../../site/city2d-grid.js';
import {applyIsolatedMarketSignals} from '../shark/market-signal-consumer.mjs';

const {i,j,city}=capitals[0],firm=city*12+6,spot={room:'street',x:i*840+300,y:j*720+200};
const go=(s,id,op,args)=>act(s,id,{type:'stall',op,...args},null,spot);
const run=national?test:test.skip;
run('flexible stall price keeps NPC willingness and integer-accounting bounds',()=>{
 const s=create(0);
 act(s,'seller',{type:'shop',firm,price:quote(s.firms[firm])});
 for(const price of [0,1.25,NaN,Number.MAX_SAFE_INTEGER+1]){
  assert.throws(()=>go(s,'seller','open',{item:6,amount:1,price}),/精确记账/);
  assert.equal(s.people.seller.bag[6],1);
 }
 assert.throws(()=>act(s,'seller',{type:'sell',item:6,price:1.25}),/精确记账/);
 go(s,'seller','open',{item:6,amount:1,price:125});
 const q=s.people.seller.stall;
 streetSales(s);
 assert.equal(q.left,1);
 assert.equal(q.till,0);
 q.till=Number.MAX_SAFE_INTEGER-124;
 const before=structuredClone(q);
 assert.throws(()=>go(s,'buyer','buy',{number:q.number,price:125}),/结算营业款/);
 assert.deepEqual(q,before);
 assert.equal(s.people.buyer.bag[6],undefined);
});

run('premium sale transfers stock once and settles original quoted value exactly',async t=>{
 const env=sandbox(),seller=await guest(env.db),buyer=await guest(env.db),worldMs=3600000;
 env.SOCIETY_WORLD_EVENTS='isolated';
 t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
 const request=(id,fields,key)=>processWorld(env,id,{...fields,request:key});
 const before=await processWorld(env,seller.id);
 const stocked=await request(seller.id,{type:'shop',firm,price:before.firms[firm].price},'stall-stock-125');
 await presence(env.XILE_DB,seller.id,spot,Date.now());
 await presence(env.XILE_DB,buyer.id,spot,Date.now());
 await request(seller.id,{type:'stall',op:'open',item:6,amount:1,price:125},'stall-open-125');
 const q=(await readState(env.XILE_DB)).state.people[seller.id].stall;
 const buy={type:'stall',op:'buy',number:q.number,price:125};
 await assert.rejects(request(buyer.id,{...buy,price:124},'stall-stale-125'),/报价/);
 const purchased=await request(buyer.id,buy,'stall-buy-125');
 assert.equal(purchased.account.deposit,1875);
 assert.equal(purchased.me.bag[6],1);
 const replay=await request(buyer.id,buy,'stall-buy-125');
 assert.equal(replay.replay,true);
 assert.equal(replay.account.deposit,1875);
 assert.equal(replay.me.bag[6],1);
 const paid=await request(seller.id,{type:'stall',op:'collect',number:q.number},'stall-pay-125');
 assert.equal(paid.account.deposit,stocked.account.deposit+125);
 const state=(await readState(env.XILE_DB)).state;
 const event=readParticipantEvents(state,buyer.id);
 assert.deepEqual(event.map(({kind,data})=>({kind,data})),[{kind:'stall.purchased',data:{stallNo:q.number,sector:6,amountMinor:125}}]);
 assert(!readParticipantEvents(state,seller.id).some(e=>e.kind==='stall.purchased'));
 const final=state.people[seller.id].stall;
 assert.equal(final.till,0);
 assert.equal(final.left,0);
 assert.equal(final.sold,1);
});

test('direct resale above 100 uses existing stock and posts both bank sides once',async t=>{
 const env=sandbox(),seller=await guest(env.db),buyer=await guest(env.db);
 env.SOCIETY_WORLD_EVENTS='isolated';
 t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50});
 const exec=(id,command,request)=>processWorld(env,id,{...command,request});
 const snapshot=await processWorld(env,seller.id);
 const stock=await exec(seller.id,{type:'shop',firm,price:snapshot.firms[firm].price},'resale-stock');
 const sell={type:'sell',item:6,price:125};
 const offered=await exec(seller.id,sell,'resale-list');
 assert.equal(offered.me.bag[6],0);
 const {id}=offered.offers.find(o=>o.mine);
 const buy={type:'purchase',sale:id,price:125};
 await assert.rejects(exec(buyer.id,{...buy,price:124},'resale-stale'),/报价/);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(seller.id);
 await assert.rejects(exec(buyer.id,buy,'resale-frozen'));
 assert.equal((await processWorld(env,buyer.id)).account.deposit,2000);
 assert.equal((await processWorld(env,seller.id)).offers.find(o=>o.mine).id,id);
 assert.deepEqual(readParticipantEvents((await readState(env.XILE_DB)).state,buyer.id),[]);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(seller.id);
 for(let i=0;i<2;i++){
  const bought=await exec(buyer.id,buy,'resale-buy');
  assert.equal(bought.replay,i===1);
  assert.equal(bought.account.deposit,1875);
  assert.equal(bought.me.bag[6],1);
 }
 const completed=await processWorld(env,seller.id);
 assert.equal(completed.account.deposit,stock.account.deposit+125);
 assert.equal(completed.offers.some(o=>o.mine),false);
 const {state}=await readState(env.XILE_DB);
 const buyerEvents=readParticipantEvents(state,buyer.id);
 assert.deepEqual(buyerEvents.map(({kind,data})=>({kind,data})),[
  {kind:'resale.purchased',data:{sale:id,item:6,amountMinor:125}}
 ]);
 assert(!readParticipantEvents(state,seller.id).some(e=>e.kind==='resale.purchased'));
 const market=await applyIsolatedMarketSignals(env);
 assert.equal(market.processed,2);
 const aggregate=(await readState(env.XILE_DB)).state.marketEventSignalV1;
 assert.equal(aggregate.purchases,1);
 assert.equal(aggregate.amountMinor,2000-stock.account.deposit);

});
