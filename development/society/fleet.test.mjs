import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {create,act,advance} from './model.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {fleet} from '../../site/city2d-fleet.js';

const send=(env,id,a)=>processWorld(env,id,{request:crypto.randomUUID(),...a});
const register=(model=4,city=0)=>({type:'registerCar',model,city,price:fleet[model][7]});
test('Vehicle title, concurrent dispatch, offline signature and replay survive bank rollbacks',async()=>{
 const e=sandbox(),users=await Promise.all([guest(e.db),guest(e.db)]);
 let now=0;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const freeze=(id,n)=>e.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(n,id);
 freeze(users[0].id,1);
 await assert.rejects(send(e,users[0].id,register()),/冻结/);
 freeze(users[0].id,0);
 for(const [i,{id}] of users.entries()){
  const v=await send(e,id,register());
  assert.equal(v.me.caravan.plate,'杏·0000'+(i+1));
  assert.equal(v.account.deposit,1735);
 }
 const results=await Promise.allSettled(users.map(({id})=>send(e,id,{type:'acceptRide',tick:0,kind:4})));
 assert.equal(results.filter(v=>v.status==='fulfilled').length,1);
 const win=results.findIndex(v=>v.status==='fulfilled');
 const {id}=users[win];
 await assert.rejects(send(e,id,{type:'claimRide'}),/未签收/);
 await assert.rejects(send(e,id,{type:'sellCar',plate:results[win].value.me.caravan.plate}),/未结订单/);
 now=results[win].value.me.ride.due;
 await processWorld(e);
 const other=await processWorld(e,users[1-win].id);
 assert.equal(other.firms[6].delivered,5);
 freeze(id,1);
 const a={type:'claimRide',request:'delivery-01'};
 await assert.rejects(processWorld(e,id,a),/冻结/);
 freeze(id,0);
 for(let i=0;i<2;i++){
  const v=await processWorld(e,id,a);
  assert.equal(v.me.caravan.deliveries,1);
  assert.equal(v.me.caravan.income,36);
  assert.equal(v.firms[6].delivered,5);
  assert.equal(v.account.deposit,1771)
 }
 await assert.rejects(send(e,id,{type:'claimRide'}),/没有待处理/);
 assert.equal(e.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=? AND delta=36').get(id).n,1)
});
test('Vehicle capacities and delegated passenger contracts settle once',()=>{
 const s=create(0);
 act(s,'a',register(1));
 assert.throws(()=>act(s,'a',{type:'acceptRide',tick:0,kind:1}),/座位/);
 act(s,'a',{type:'acceptRide',tick:0,kind:0});
 const {npc,due}=s.people.a.ride;
 const cash=s.firms[8].cash,paid=s.npcs[npc].funds;
 act(s,'a',{type:'abandonRide'});
 assert.equal(s.firms[8].cash,cash+12);
 advance(s,due);advance(s,due+50);
 assert.equal(s.npcs[npc].funds,paid);
 assert.equal(s.shipments,1);
 assert.equal(s.districts[0].subcontracts.length,0)
});
test('Catch-up over a storm delivers pre-storm cargo at the same time as a running server',()=>{
 const t=9*shiftMs-4000000,s=create(t);
 act(s,'driver',register(4,2));
 act(s,'driver',{type:'acceptRide',tick:8,kind:2});
 const live=structuredClone(s);
 advance(live,live.people.driver.ride.due);
 advance(live,9*shiftMs+1);
 advance(s,9*shiftMs+1);
 assert.ok(s.people.driver.ride.received);
 assert.equal(s.firms[28].material,live.firms[28].material)
});
