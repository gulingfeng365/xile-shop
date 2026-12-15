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

test('Only matching vehicles can claim a public commission and funding is conserved',async()=>{
 const {rideBoard}=await import('./fleet.mjs');
 for(const [i,effect] of ['schoolUntil','mealsUntil','passUntil','housingUntil','passUntil','support','fairUntil'].entries()){
  const model=56+i*10+(i===2?4:0),kind=6+i,city=i%3;
  const s=create(0);
  act(s,'a',register(model,city));act(s,'b',register(model,city));act(s,'c',register(0,city));
  const p=s.people.a,d=s.districts[city];
  const [offer]=rideBoard(s,p);
  assert.equal(offer.effect,effect);
  const take={type:'acceptRide',tick:0,kind,pay:99999,model};
  assert.throws(()=>act(s,'c',take),/供需/);
  const start=s.treasury;
  s.treasury=0;
  assert.throws(()=>act(s,'a',take),/供需/);
  s.treasury=start;
  act(s,'a',take);
  assert.equal(s.treasury,start-offer.pay);
  assert.throws(()=>act(s,'b',take),/供需/);
  advance(s,p.ride.due);
  assert.equal(d[effect],effect==='support'?53:3);
  act(s,'a',{type:'claimRide'});
  assert.equal(p.caravan.income,offer.pay);
  assert.throws(()=>act(s,'a',{type:'claimRide'}),/没有待处理/)
 }
});
test('A road roller can restore a storm-closed freight route and release a stalled delivery',async()=>{
 const {access}=await import('./weather.mjs');
 const s=create(shiftMs*9);
 act(s,'a',register(80,2));act(s,'b',register(4,2));
 assert.equal(access(s,2),false);
 act(s,'b',{type:'acceptRide',tick:9,kind:2});
 act(s,'a',{type:'acceptRide',tick:9,kind:8});
 advance(s,s.people.b.ride.due);
 assert.ok(s.people.b.ride.delayed&&!s.people.b.ride.received);
 advance(s,s.people.a.ride.due);
 assert.equal(access(s,2),true);
 assert.ok(s.people.b.ride.received)
});
test('Disrupted trams create shared relief work with stale request and self-dealing protection',async()=>{
 const {view}=await import('./model.mjs');
 const s=create(0);
 for(const id of ['passenger','neighbor','other'])act(s,id,register(4));
 function interrupt(id){
  act(s,id,{type:'challengeRide',city:0,station:0,dir:1});
  const q=s.people[id].incident;
  act(s,id,{type:'rideDecision',choice:'continue',stage:q.stage,number:q.number});
  if(q.stage==='driving')act(s,id,{type:'rideDecision',choice:'stop',stage:q.stage,number:q.number})
 }
 interrupt('passenger');
 const active=id=>view(s,id).rideBoard.find(r=>r.effect==='shuttle');
 assert.ok(!active('passenger'));
 const offer=active('neighbor');
 assert.equal(offer.seats,7);
 const accept={type:'acceptRide',tick:0,kind:13,disruption:offer.disruption};
 assert.throws(()=>act(s,'neighbor',{...accept,disruption:0}));
 act(s,'neighbor',accept);
 assert.ok(!active('other'));
 const fork=structuredClone(s);
 advance(s,s.people.neighbor.ride.due);
 assert.equal(s.districts[0].delayUntil,0);
 assert.equal(s.districts[0].shuttleRiders,7);
 advance(s,s.people.passenger.incident.due);
 act(s,'passenger',{type:'rideDecision',stage:'custody',number:1,choice:'finish'});
 assert.ok(!active('passenger'));
 fork.districts[0].disruptions++;
 advance(fork,fork.people.neighbor.ride.due);
 assert.ok(fork.districts[0].delayUntil>fork.now)
});
