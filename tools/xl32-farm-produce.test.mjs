import test from 'node:test';
import assert from 'node:assert/strict';
import {crops,farmTime} from '../site/city2d-farm-crops.js';
import {counters} from '../site/city2d-market.js';
import {farmTrade} from '../development/society/world63-farm-trade.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import worker from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';

const spot=city=>({room:'district-'+city+'-10:1',x:420,y:250});
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
test('market keys, 63 cities, 16 crops, 4 beds, seed and bank conservation',()=>{
 assert.deepEqual(crops.map(c=>c.name),counters.flatMap(c=>c.goods));
 for(let city=0;city<63;city++){
  const s={now:0,firms:[]},p={},f=s.firms[city*12+10]={city,sector:10,open:true,stock:16,cash:6000};
  let deposit=1000;
  const run=a=>{const [delta]=farmTrade(s,p,{type:'produce',city,revision:p.farmRevision??0,...a},spot(city),check);
   deposit+=delta;assert.equal(f.cash+deposit,7000)};
  for(const [i,c] of crops.entries()){
   const item=c.name,slot=i%4;
   run({op:'plant',slot,item,source:'farm',price:c.cost});
   const plot=p.farmBeds[slot],take={op:'reap',slot,item,batch:plot.batch};
   s.now=plot.readyAt-1;
   assert.equal(farmTime(plot,s.now).left,1);assert.throws(()=>run(take));
   s.now++;run(take);assert.throws(()=>run(take));
   run({op:'deliver',item,price:c.bid,quantity:c.yieldUnits,expected:c.yieldUnits});
   assert.equal(p.basket[item],0);
   run({op:'plant',slot,item,source:'farm',price:c.cost});
   assert.equal(f.farmProduce[item],c.yieldUnits-1);
   s.now=p.farmBeds[slot].readyAt;assert.throws(()=>run(take));
   run({...take,batch:p.farmBeds[slot].batch});
   run({op:'plant',slot,item,price:0,source:'basket',expected:c.yieldUnits});
   assert.equal(p.basket[item],c.yieldUnits-1);
   s.now=p.farmBeds[slot].readyAt;run({...take,batch:p.farmBeds[slot].batch});
  }
 }
});
test('invalid requests leave the basket, firm and batch untouched',()=>{
 const s={now:0,firms:[]},p={basket:{苹果:2}},f=s.firms[10]={city:0,sector:10,open:true,stock:2,cash:2};
 const reject=(a,at=spot(0))=>{
  const before=structuredClone({s,p});
  assert.throws(()=>farmTrade(s,p,{type:'produce',city:0,item:'苹果',op:'plant',revision:0,slot:0,price:9,source:'farm',...a},at,check));
  assert.deepEqual({s,p},before);
 };
 for(const a of [{slot:4},{item:'__proto__'},{price:0},{revision:2},{source:'bad'},{op:'deliver',quantity:1,price:3,expected:2},
  {op:'deliver',quantity:-1,price:3,expected:2},{op:'deliver',quantity:0.5,price:3,expected:2}])reject(a);
 for(const at of [spot(1),{...spot(0),x:483},{...spot(0),vehicle:1},null])reject({},at);
 f.stock=0;reject({});f.stock=1;f.sealed=true;reject({});
});
test('HTTP Worker, SQLite receipts and bank rollback on new, duplicate and stale orders',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const user=await guest(env.db,100),other=await guest(env.db,1);
 let now=3600000,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:paused?0:50,paused});
 const call=async(who,body,status=200,presence=false)=>{
  const r=await worker.fetch(new Request('http://localhost/api/world/society'+(presence?'/presence':''),{
   headers:{origin:'http://localhost','content-type':'application/json',cookie:'trial_id='+who.token},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const d=await r.json();assert.equal(r.status,status,JSON.stringify(d.error));return d;
 };
 const stand=who=>call(who,spot(0),200,true);
 const cmd=a=>({request:crypto.randomUUID(),type:'produce',city:0,item:'番茄',slot:0,...a});
 const plant=cmd({op:'plant',price:5,source:'farm',revision:0});
 await call(user);await call(other);await stand(user);await call(user,plant,409);
 env.SOCIETY_FARM='isolated';await stand(other);await call(other,plant,409);
 assert.equal((await call(other)).me.farmBeds,undefined);
 await stand(user);
 const first=await call(user,plant);
 assert.equal(first.account.deposit,95);assert.equal(first.me.farmBeds[0].item,'番茄');
 assert.equal((await call(user,plant)).replay,true);
 const take=cmd({op:'reap',batch:1,revision:1});
 await call(user,take,409);now=first.me.farmBeds[0].readyAt;paused=true;await call(user,take,409);paused=false;
 await stand(user);const ripe=await call(user,take);
 assert.equal(ripe.me.basket.番茄,4);
 const sell=cmd({op:'deliver',price:2,quantity:3,expected:4,revision:2});
 await call(user,{...sell,price:200},409);
 const [x,y]=await Promise.all([call(user,sell),call(user,sell)]);
 assert.equal([x,y].filter(r=>r.replay).length,1);
 await call(user,{...sell,request:crypto.randomUUID()},409);
 const done=await call(user);assert.equal(done.account.deposit,101);assert.equal(done.me.basket.番茄,1);
 assert.equal((await readState(env.XILE_DB)).state.firms[10].farmProduce.番茄,3);
 assert.deepEqual(env.db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(user.id).map(r=>r.delta),[-5,0,6]);
});
test('one wholesale unit yields exactly five seeds, retained seeds work without stock',()=>{
 const s={now:0,firms:[]},f=s.firms[10]={city:0,sector:10,open:true,stock:1,cash:0};
 const a={city:0,type:'produce',slot:0,op:'plant',source:'farm',revision:0};
 for(const c of crops.slice(0,5))farmTrade(s,{}, {...a,item:c.name,price:c.cost},spot(0),check);
 assert.equal(f.stock,0);assert.equal(f.farmSeeds,0);
 const cmd={...a,item:'番茄',price:5};
 assert.throws(()=>farmTrade(s,{},cmd,spot(0),check),/缺少种苗/);
 const p={basket:{番茄:1}};
 assert.equal(farmTrade(s,p,{...cmd,source:'basket',price:0,expected:1},spot(0),check)[0],0);
 assert.equal(p.basket.番茄,0);assert.equal(p.farmBeds[0].item,'番茄');
});
