import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';
import {readParticipantEvents} from '../shark/world-events.mjs';
import {applyIsolatedMarketSignals} from '../shark/market-signal-consumer.mjs';

test('nearby gift requires real recipient consent and atomically moves one actual item',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let now=3600000,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:paused?0:50,paused});
 const giver=await guest(env.db),receiver=await guest(env.db),third=await guest(env.db);
 const place=env.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,seen=excluded.seen');
 const positions=(distance=12,room='street')=>{
  place.run(giver.id,'sender','street',160,200,0,Date.now());
  place.run(receiver.id,'recipient',room,160+distance,200,0,Date.now());
  place.run(third.id,'bystander','street',135,200,0,Date.now());
 };
 const http=(actor,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+actor.token}
 }),env);
 const ok=async(actor,body)=>{const res=await http(actor,body);assert.equal(res.status,200,JSON.stringify(await res.clone().json()));return res.json()};
 positions();
 const initial=await ok(giver);
 const bought=await ok(giver,{type:'shop',firm:6,price:initial.firms[6].price,request:'gift-buy-meal'});
 const offer={type:'social',op:'giftOffer',item:6,alias:'recipient',request:'gift-offer-meal'};
 assert.equal((await ok(giver,offer)).me.bag[6],1);
 const target=await ok(receiver),privateOffer=target.gifts.incoming;
 assert.equal(privateOffer.alias,'sender');
 assert.deepEqual(Object.keys(privateOffer).sort(),['alias','item','offer','until']);
 assert.equal(target.me.incomingGift,undefined);
 assert.deepEqual((await ok(third)).gifts,{incoming:null,outgoing:null});
 const accept={type:'social',op:'giftAccept',alias:'sender',offer:offer.request,request:'gift-accept-meal'};
 assert.equal((await http(third,accept)).status,409);
 assert.equal((await http(giver,{...accept,alias:'recipient'})).status,409);
 positions(12,'shop:1');
 assert.equal((await http(receiver,accept)).status,409);
 positions();
 paused=true;
 assert.equal((await http(receiver,accept)).status,409);
 paused=false;
 env.db.exec(`CREATE TEMP TRIGGER fail_gift_event BEFORE INSERT ON society_world
  WHEN json_extract(NEW.body,'$.worldEventRelay.events[1].kind')='gift.received'
  BEGIN SELECT RAISE(ABORT,'gift-save-failed'); END`);
 assert.equal((await http(receiver,accept)).status,503);
 assert.equal((await ok(giver)).me.bag[6],1);
 assert.equal((await ok(receiver)).me.bag[6],undefined);
 assert.equal((await ok(receiver)).gifts.incoming.offer,offer.request);
 assert.deepEqual(readParticipantEvents((await readState(env.XILE_DB)).state,receiver.id),[]);
 env.db.exec('DROP TRIGGER fail_gift_event');
 const received={...accept,item:2}; // Extra client item must not describe the actual parcel.
 const completed=await ok(receiver,received);
 assert.equal(completed.me.bag[6],1);
 assert.equal(completed.account.deposit,2000);
 assert.deepEqual(completed.gifts,{incoming:null,outgoing:null});
 assert.equal((await ok(receiver,received)).replay,true);
 assert.equal((await http(receiver,{...accept,request:'gift-accept-repeat'})).status,409);
 const sender=await ok(giver);
 assert.equal(sender.me.bag[6],0);
 assert.equal(sender.account.deposit,bought.account.deposit);
 assert.deepEqual(sender.gifts,{incoming:null,outgoing:null});
 const {state}=await readState(env.XILE_DB);
 assert.deepEqual(readParticipantEvents(state,receiver.id).map(({kind,data})=>({kind,data})),
  [{kind:'gift.received',data:{item:6}}]);
 assert.deepEqual(readParticipantEvents(state,third.id),[]);
 assert.deepEqual(readParticipantEvents(state,giver.id).map(e=>e.kind),['item.purchased']);
 assert.equal((await applyIsolatedMarketSignals(env)).processed,2);
 assert.equal((await readState(env.XILE_DB)).state.marketEventSignalV1.purchases,1);

 await ok(giver,{type:'shop',firm:6,price:sender.firms[6].price,request:'gift-buy-again'});
 const decline={...offer,request:'gift-offer-decline'};
 await ok(giver,decline);
 await ok(receiver,{...accept,op:'giftDecline',offer:decline.request,request:'gift-decline'});
 assert.equal((await ok(giver)).me.bag[6],1);
 const withdraw={...offer,request:'gift-offer-withdraw'};
 await ok(giver,withdraw);
 await ok(giver,{type:'social',op:'giftWithdraw',alias:'recipient',offer:withdraw.request,request:'gift-withdraw'});
 assert.equal((await ok(receiver)).gifts.incoming,null);
 assert.equal(readParticipantEvents((await readState(env.XILE_DB)).state,receiver.id).length,1);
 const second={...offer,request:'gift-offer-again'};
 await ok(giver,second);
 await ok(giver,{type:'sell',item:6,price:50,request:'gift-list-instead'});
 assert.equal((await http(receiver,{...accept,offer:second.request,request:'gift-after-sale'})).status,409);
 assert.equal((await ok(receiver)).me.bag[6],1);
 now+=45*50000;
 positions();
 assert.equal((await ok(receiver)).gifts.incoming,null);
 assert.equal((await http(receiver,{...accept,offer:second.request,request:'gift-after-expiry'})).status,409);
});
