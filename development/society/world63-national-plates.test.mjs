import assert from 'node:assert/strict';
import {test} from 'node:test';
import {territories} from '../../site/city2d-territories.js';
import {badges,fleetPlate,parseFleetPlate,quoteCar,secondHand,usedValue} from '../../site/city2d-fleet.js';
import {fleetAct} from './fleet.mjs';
import {communityView} from './community.mjs';
import {guest,sandbox} from './preview.mjs';
import {processWorld} from './worker.mjs';

const now=1810000000000;
const report=(ok,message)=>{if(!ok)throw Error(message||'rejected')};
const call=(s,id,action)=>fleetAct(s,s.people[id],action,report,()=>{});
const buy=(s,id,city,type='registerCar')=>{
 const price=quoteCar(0)[type==='rentCar'?'daily':'total'];
 return call(s,id,{type,city,model:0,price});
};
const sell=(s,id)=>{
 const c=s.people[id].caravan;
 return call(s,id,{type:'sellCar',plate:c.plate,minimum:usedValue(c,s.now)});
};
const used=(s,id,city,row)=>call(s,id,{type:'buyUsed',city,listing:row.listing,price:secondHand(row,s.now).total});
const build=()=>({
 now,treasury:0,people:{a:{},b:{},c:{}},districts:Array.from({length:63},()=>({dealer:500000,licenses:0})),
 firms:Array.from({length:63*12},()=>({open:true,sealed:false,cash:100000}))
});

test('all 63 approved cities use unique stable jurisdiction prefixes; first three keep their existing format',()=>{
 assert.equal(badges.length,63);
 const official=territories.filter(d=>d.tier==='city');
 assert.equal(official.length,63);
 assert.deepEqual(badges.slice(0,3),['杏','埠','泽']);
 assert.deepEqual(badges.slice(3),official.slice(3).map(d=>d.id));
 const issued=new Set();
 for(let city=0;city<63;city++){
  const s=build(),[delta]=buy(s,'a',city),p=s.people.a.caravan.plate;
  assert.equal(delta,-quoteCar(0).total);
  assert.deepEqual(parseFleetPlate(p),{city,number:1,format:city<3?'legacy-format':'city-id'});
  assert.equal(issued.has(p),false);
  issued.add(p);
 }
 assert.equal(issued.size,63);
 assert.equal(fleetPlate(63,1),null);
 assert.equal(fleetPlate(-1,1),null);
 for(const old of ['undefined·00001','YD-ZZZ-99·00001','杏·00000','杏·1','杏·000001'])assert.equal(parseFleetPlate(old),null);
 assert.equal(parseFleetPlate('杏·00001').city,0);
});

test('simultaneous owned and rental vehicles never share plates; returning a rental does not reuse its number',()=>{
 const s=build();
 buy(s,'a',4);
 const old=s.people.a.caravan.plate;
 assert.equal(old,'YD-XL-05·00001');
 buy(s,'b',5);
 assert.notEqual(s.people.b.caravan.plate,old);
 buy(s,'c',4,'rentCar');
 const car=s.people.c.caravan;
 assert.equal(car.plate,'YD-XL-05·00002');assert.equal(car.rentedUntil,now+86400000);
 assert.throws(()=>sell(s,'c'),/租赁/);
 assert.equal(call(s,'c',{type:'returnCar',plate:car.plate})[0],0);
 buy(s,'c',4,'rentCar');
 assert.equal(s.people.c.caravan.plate,'YD-XL-05·00003');
 assert.equal(s.people.a.caravan.plate,old);
});

test('a valid vehicle keeps its plate through repeat transfers; listings reveal no private number',()=>{
 const s=build();
 buy(s,'a',62);
 const first=s.people.a.caravan.plate,count=s.districts[62].licenses;
 sell(s,'a');
 const [title]=s.districts[62].preowned;
 assert.equal(title.plate,first);assert.equal(s.people.a.caravan,undefined);
 assert.equal(Object.hasOwn(communityView(s,'c',null).districts[62].preowned[0],'plate'),false);
 assert.equal(Object.hasOwn(secondHand(title,s.now),'plate'),false);
 assert.equal(used(s,'b',62,title)[0],-secondHand(title,s.now).total);
 assert.equal(s.people.b.caravan.plate,first);
 assert.equal(s.districts[62].licenses,count);
 assert.throws(()=>used(s,'c',62,title),/下架/);
 sell(s,'b');used(s,'c',62,s.districts[62].preowned[0]);
 assert.equal(s.people.c.caravan.plate,first);
 assert.equal(s.districts[62].licenses,count);
});

test('old inventory without saved plates is newly numbered once; unknown active plates stay unchanged until an explicit transaction',()=>{
 const s=build();
 buy(s,'a',3);sell(s,'a');
 const title=s.districts[3].preowned[0];delete title.plate; // legacy dealer snapshot
 used(s,'b',3,title);
 const number=s.people.b.caravan.plate;
 assert.equal(number,'YD-XL-04·00002');
 assert.throws(()=>used(s,'c',3,title),/下架/);
 const value='undefined·00033';
 s.people.b.caravan.plate=value;
 s.people.b.caravan.condition=90;
 s.firms[3*12+7].stock=1;
 call(s,'b',{type:'serviceCar',plate:value,price:quoteCar(0).service}); // checked below with real workshop inventory
 assert.equal(s.people.b.caravan.plate,value);
});

test('recovered saved counters skip active titles; duplicate or invalid transfer tickets abort before writes',()=>{
 const s=build();const area=s.districts[0];
 buy(s,'a',0);
 area.licenses=0; // isolated stale counter
 buy(s,'b',0);
 assert.equal(s.people.a.caravan.plate,'杏·00001');
 assert.equal(s.people.b.caravan.plate,'杏·00002');
 sell(s,'a');const title=area.preowned[0];
 area.preowned.push({...title});
 const dup=JSON.stringify(s);
 assert.throws(()=>used(s,'c',0,title),/库存须核验/);assert.equal(JSON.stringify(s),dup);
 area.preowned.pop();
 title.plate=s.people.b.caravan.plate;
 const clean=JSON.stringify(s);
 assert.throws(()=>used(s,'c',0,title),/原牌须核验/);assert.equal(JSON.stringify(s),clean);
 const [slot]=s.districts;
 slot.licenses=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>buy(s,'c',0),/已满/);
 assert.equal(s.people.c.caravan,undefined);
 slot.licenses=-5;
 assert.throws(()=>buy(s,'c',0),/号段不可用/);
});

test('actual SQLite world CAS commits two in-city issues and exactly one used-title transfer with one debit',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox();t.after(()=>env.db.close());
 const city=62,accounts=await Promise.all([0,1,2,3].map(()=>guest(env.db,500000)));
 env.WORLD63_DUAL_PHASE='isolated-v1';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,paused:false,rate:1.5,revision:1,motionMs:now,protocol:'world63-dual-phase-v1'});
 const send=(i,command)=>processWorld(env,accounts[i].id,{request:crypto.randomUUID(),...command});
 const registration={type:'registerCar',model:0,city,price:quoteCar(0).total};
 const first=await Promise.all([send(0,registration),send(1,registration)]);
 const plate=first[0].me.caravan.plate,other=first[1].me.caravan.plate;
 assert.notEqual(plate,other);assert.equal(parseFleetPlate(plate).city,city);
 assert.deepEqual(new Set([parseFleetPlate(plate).number,parseFleetPlate(other).number]),new Set([1,2]));
 const sold=await send(0,{type:'sellCar',plate,minimum:0});
 const item=sold.districts[city].preowned[0],price=secondHand(item,now).total;
 assert.equal(Object.hasOwn(item,'plate'),false);
 const request='national-plate-purchase-once';
 const sale={type:'buyUsed',city,listing:item.listing,price,request};
 const buyers=await Promise.allSettled([send(2,sale),send(3,sale)]);
 assert.equal(buyers.filter(q=>q.status==='fulfilled').length,1);
 const winner=buyers.findIndex(q=>q.status==='fulfilled')+2, loser=winner===2?3:2;
 const replay=await send(winner,sale);
 assert.equal(replay.me.caravan.plate,plate);
 assert.equal(replay.districts[city].licenses,2);
 assert.equal(replay.districts[city].preowned.length,0);
 assert.equal(replay.account.deposit,500000-price);
 const balance=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
 assert.equal(balance.get(accounts[loser].id).deposit,500000);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE request_id=?").get(request).n,1);
});
