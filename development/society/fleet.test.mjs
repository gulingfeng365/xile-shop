import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {create,act,advance} from './model.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {fleet,quoteCar,usedValue,secondHand} from '../../site/city2d-fleet.js';

const send=(env,id,a)=>processWorld(env,id,{request:crypto.randomUUID(),...a});
const register=(model=4,city=0)=>({type:'registerCar',model,city,price:quoteCar(model).total});
test('Vehicle title, concurrent dispatch, offline signature and replay survive bank rollbacks',async()=>{
 const e=sandbox(),users=await Promise.all([guest(e.db,500000),guest(e.db,500000)]);
 let now=0;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const freeze=(id,n)=>e.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(n,id);
 freeze(users[0].id,1);
 await assert.rejects(send(e,users[0].id,register()),/冻结/);
 freeze(users[0].id,0);
 for(const [i,{id}] of users.entries()){
  const v=await send(e,id,register());
  assert.equal(v.me.caravan.plate,'杏·0000'+(i+1));
  assert.equal(v.account.deposit,410388);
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
  assert.equal(v.account.deposit,410424)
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
  const sector=[null,null,9,0,1,4,null][i];
  if(sector!=null)for(const [role,id] of ['a','b'].entries())act(s,id,{type:'apply',firm:city*12+sector,role});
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
 act(s,'a',{type:'apply',firm:33,role:0});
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

test('All price quotes reconcile and old garage saves cannot be turned into new-car refunds',()=>{
 for(const [model,v] of fleet.entries()){
  const q=quoteCar(model);
  assert.ok(Number.isInteger(v[7])&&v[7]>=30000&&v[7]<=4000000);
  assert.equal(q.retail+q.tax+q.insurance+q.registration,q.total);
  const car={model,deliveries:0,purchased:0,condition:100,invoice:q};
  assert.ok(usedValue(car,0)<q.retail);
  assert.ok(usedValue(car,365*86400000)<usedValue(car,0));
  delete car.invoice;
  assert.ok(usedValue(car,0)>0&&usedValue(car,0)<1000)
 }
});
test('Ordinary funds cover rental only. Paid-in-full purchase, renewal, sale and replay are atomic',async()=>{
 const e=sandbox(),{id}=await guest(e.db);
 let now=0;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const q=quoteCar(0);
 await assert.rejects(send(e,id,register(0)),/余额/);
 await assert.rejects(send(e,id,{...register(0),price:140}),/报价/);
 const rented=await send(e,id,{...register(0),type:'rentCar',price:q.daily});
 assert.equal(rented.account.deposit,2000-q.daily);
 const plate=rented.me.caravan.plate;
 await assert.rejects(send(e,id,{type:'sellCar',plate,minimum:0}),/租赁/);
 now=86400000;
 const end=await processWorld(e,id);
 assert.equal(end.rideBoard.length,0);
 await assert.rejects(send(e,id,{type:'acceptRide',tick:end.tick,kind:0}),/租期/);
 const returned=await send(e,id,{type:'returnCar',plate});
 assert.equal(returned.account.deposit,rented.account.deposit);
 e.db.prepare('UPDATE bank_accounts SET deposit=200000 WHERE user_id=?').run(id);
 const buy={...register(0),request:'buy-car-once'};
 const paid=await processWorld(e,id,buy);
 assert.equal((await processWorld(e,id,buy)).account.deposit,200000-q.total);
 assert.equal(paid.me.caravan.invoice.total,q.total);
 const current=paid.me.caravan.plate,minimum=usedValue(paid.me.caravan,now);
 await assert.rejects(send(e,id,{type:'sellCar',plate:current,minimum:minimum+1}),/估价/);
 const sell={type:'sellCar',plate:current,minimum,request:'resale-once'};
 for(let i=0;i<2;i++)assert.equal((await processWorld(e,id,sell)).account.deposit,200000-q.total+minimum);
 const s=create(0);act(s,'owner',register(0));
 s.now=s.people.owner.caravan.insuredUntil;
 const renew={type:'insureCar',plate:s.people.owner.caravan.plate};
 assert.equal(act(s,'owner',renew),-q.insurance);
 assert.throws(()=>act(s,'owner',renew))
});

test('Second-hand title goes to one buyer, retaining age and wear without publishing owner details',async()=>{
 const {secondHand}=await import('../../site/city2d-fleet.js');
 const e=sandbox(),accounts=await Promise.all([0,1,2].map(()=>guest(e.db,500000)));
 let now=0;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const id=accounts[0].id;
 const v=await send(e,id,register(0));
 const plate=v.me.caravan.plate;
 await send(e,id,{type:'acceptRide',kind:0,tick:0});
 now=86400000;
 await send(e,id,{type:'claimRide'});
 const sold=await send(e,id,{type:'sellCar',plate,minimum:0});
 const [item]=sold.districts[0].preowned,quote=secondHand(item,now);
 assert.equal(quote.age,1);
 assert.equal(item.priorTrips,1);
 assert.ok(!JSON.stringify(item).includes(id)&&!JSON.stringify(item).includes(plate));
 const buy={type:'buyUsed',city:0,listing:item.listing,price:quote.total};
 await assert.rejects(send(e,accounts[1].id,{...buy,price:1}),/报价/);
 const res=await Promise.allSettled(accounts.slice(1).map(({id})=>send(e,id,buy)));
 assert.equal(res.filter(r=>r.status==='fulfilled').length,1);
 const owner=res.find(r=>r.status==='fulfilled').value;
 assert.equal(owner.account.deposit,500000-quote.total);
 assert.equal(owner.me.caravan.condition,99);
 assert.equal(owner.me.caravan.plate,plate,'passing title preserves the assigned plate');
 assert.equal(owner.districts[0].preowned.length,0);
 assert.ok(usedValue(owner.me.caravan,now)<quote.asking)
});
test('Restricted cars require active credentials at purchase, rental, transfer, dispatch and public display',async()=>{
 const {specialPermit,permitted}=await import('../../site/city2d-fleet.js');
 const {presence}=await import('./presence.mjs');
 const s=create(0);
 for(const [i] of fleet.entries()){
  if(!specialPermit(i))continue;
  assert.throws(()=>act(s,'civilian',register(i)),/特种/);
  assert.throws(()=>act(s,'civilian',{...register(i),type:'rentCar',price:quoteCar(i).daily}),/特种/);
  assert.ok(!permitted(i,{suspended:true,unit:{branch:0}},null))
 }
 const patrol=96;
 act(s,'officer',{type:'enlist',city:0,branch:0,role:1});
 assert.throws(()=>act(s,'officer',register(103)),/特种/);
 act(s,'officer',register(patrol));
 act(s,'officer',{type:'resign'});
 assert.throws(()=>act(s,'officer',{type:'acceptRide',kind:10,tick:0}),/特种/);
 act(s,'officer',{type:'sellCar',plate:s.people.officer.caravan.plate,minimum:0});
 const item=s.districts[0].preowned[0],q=secondHand(item,s.now);
 assert.throws(()=>act(s,'civilian',{type:'buyUsed',city:0,listing:item.listing,price:q.total}),/特种/);
 const e=sandbox(),{id}=await guest(e.db);
 const msg={vehicle:true,room:'street',x:80,y:220,style:'v-patrol'};
 await assert.rejects(presence(e.XILE_DB,id,msg),/资格/);
 await send(e,id,{type:'apply',firm:1,role:0});
 await presence(e.XILE_DB,id,msg);
 await send(e,id,{type:'quit'});
 await assert.rejects(presence(e.XILE_DB,id,msg),/资格/)
});
