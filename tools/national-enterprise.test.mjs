import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national,streetTop,streetInset} from '../site/city2d-grid.js';
import {districtSites} from '../site/city2d-development.js';
import {licences} from '../site/city2d-enterprise.js';
import {create,act} from '../development/society/model.mjs';
import {enterpriseView,processDeliveries,commerceTick} from '../development/society/enterprise.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {presence} from '../development/society/presence.mjs';
import {processWorld} from '../development/society/worker.mjs';

const test=national?run:run.skip;
const desk=id=>({room:id+':1',x:420,y:250});
test('every city can register, dispatch, receive and redeem each service',()=>{
 for(const {id} of districtSites.filter(q=>q.slot===2))for(const [kind,l] of licences.entries()){
  const s=create(0);
  s.development={[id]:{kind,phase:'open'}};
  const op=(user,op,price)=>act(s,user,{type:'enterprise',id,op,price},null,desk(id));
  assert.equal(op('owner','register'),-120);
  assert.throws(()=>op('other','order'),/经营者/);
  assert.throws(()=>op('other','register'),/已登记/);
  const q=s.enterprises[id],cash=s.firms.reduce((n,f)=>n+f.cash,0);
  op('owner','order');op('owner','open');
  assert.equal(q.cash,72);
  assert.equal(s.firms.reduce((n,f)=>n+f.cash,0),cash+48);
  assert.equal(processDeliveries(s,q.delivery.due-1),false);
  assert.equal(processDeliveries(s,q.delivery.due),true);
  assert.equal(processDeliveries(s,Infinity),false);
  assert.equal(q.stock,6);
  assert.equal(enterpriseView(s,'other')[id].cash,undefined);
  assert.throws(()=>op('other','buy',l.price-1),/报价/);
  s.people.other.health=55;
  const treasury=s.treasury;
  assert.equal(op('other','buy',l.price),-l.price);
  assert.equal(q.stock,5);
  assert.equal(q.cash-72+s.treasury-treasury,l.price);
  if(kind===3)assert.throws(()=>op('other','buy',l.price),/今天/);
  if(kind===2)assert.equal(s.people.other.health,67);
  if(kind===1){
   const funds=s.npcs.reduce((n,p)=>n+p.funds,0);
   commerceTick(s);
   assert.equal(q.stock,4);
   assert.equal(s.npcs.reduce((n,p)=>n+p.funds,0),funds-l.price)
  }
 }
});
test('a closed carrier rejects an order before supplier stock or shop funds move',()=>{
 const s=create(0),{id}=districtSites[0];
 s.development={[id]:{kind:0,phase:'open'}};
 const go=op=>act(s,'owner',{type:'enterprise',id,op},null,desk(id));
 go('register');
 for(const f of s.firms.filter(f=>f.sector===licences[0].input))s.firms[f.city*12+8].open=false;
 const firms=structuredClone(s.firms),shop=structuredClone(s.enterprises[id]);
 assert.throws(()=>go('order'),/承运站暂停营业/);
 assert.deepEqual(s.firms,firms);
 assert.deepEqual(s.enterprises[id],shop)
});
test('desk presence, frozen account rollback, replay and competing registrations',async()=>{
 const env=sandbox(),a=await guest(env.db),b=await guest(env.db);
 let now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const {id,i,j}=districtSites[0];
 const go=(u,op)=>processWorld(env,u.id,{type:'enterprise',id,op,request:crypto.randomUUID()});
 const at=(u,spot)=>presence(env.XILE_DB,u.id,spot,Date.now());
 await at(a,{room:'street',x:i*840+180,y:streetTop(j)+streetInset(j)+520});
 await processWorld(env,a.id,{type:'develop',id,kind:1,request:crypto.randomUUID()});
 now+=1800000;
 await assert.rejects(go(a,'register'),/服务台/);
 await at(a,desk(id));await at(b,desk(id));
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(a.id);
 await assert.rejects(go(a,'register'),/冻结/);
 assert.ok(!(await processWorld(env,a.id)).enterprises?.[id]);
 env.db.exec('UPDATE bank_accounts SET frozen=0');
 const outcome=await Promise.allSettled([a,b].map(u=>go(u,'register')));
 assert.equal(outcome.filter(r=>r.status==='fulfilled').length,1);
 const owner=[a,b][outcome.findIndex(r=>r.status==='fulfilled')];
 const command={type:'enterprise',op:'order',id,request:crypto.randomUUID()};
 await processWorld(env,owner.id,command);
 const replay=await processWorld(env,owner.id,command);
 assert.ok(replay.replay);
 assert.equal(replay.enterprises[id].cash,72);
 now=replay.enterprises[id].delivery.due;
 assert.equal((await processWorld(env,owner.id)).enterprises[id].stock,6)
});
test('local counters cannot debit other cities, remote bookings are bounded and accounted for',()=>{
 const {id,city}=districtSites.at(-1);
 for(const kind of [0,1,2,3]){
  const s=create(0),price=licences[kind].price;
  const shop={open:true,kind,price,stock:6,cash:0,sales:0,journal:[]};
  s.enterprises={[id]:shop};
  const local=s.npcs.filter((_,i)=>s.firms[Math.floor(i/5)].city===city);
  for(const p of s.npcs){p.health=60;p.energy=50}
  for(const p of local)p.funds=0;
  const sum=()=>s.npcs.reduce((n,p)=>n+p.funds,0)+shop.cash+s.treasury;
  const before=sum();
  commerceTick(s);
  const expected=Number(kind===0||kind===3);
  assert.equal(shop.sales,expected);
  assert.equal(shop.remoteBookings||0,expected);
  assert.equal(sum(),before);
  s.tick++;
  for(const p of local)p.funds=200;
  const after=sum();
  commerceTick(s);
  commerceTick(s);
  assert.equal(sum(),after);
  assert.equal(shop.localBookings,1);
  assert.equal(shop.sales,expected+1);
  assert.equal(local.filter(p=>p.funds===200-price).length,1);
  assert.equal(shop.stock,6-shop.sales)
 }
});
