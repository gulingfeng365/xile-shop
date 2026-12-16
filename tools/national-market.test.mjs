import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {create,act} from '../development/society/model.mjs';
import {marketDay,bazaars,vendorEvent} from '../development/society/market.mjs';
import {streetSales} from '../development/society/stalls.mjs';
import {address,towns} from '../site/city2d-jobs.js';
import {counters} from '../site/city2d-market.js';
import {sandbox,guest} from '../development/society/preview.mjs';
import {presence} from '../development/society/presence.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';
const test=national?run:run.skip;
function cash(s){
 return [...s.npcs.map(n=>n.funds),...s.firms.map(f=>f.cash),...Object.values(s.people).map(p=>p.stall?.till||0)].reduce((x,y)=>x+y,0)
}
test('produce stalls in 63 cities conserve farm inventory, vendor and buyer funds',()=>{
 const s=create(0),start=cash(s);
 let delta=0;
 for(const [city,name] of towns.entries()){
  const id='buyer'+city,firm=s.firms[city*12+10];
  const stock=firm.stock;
  for(const q of bazaars(s,[city])[city]){
   const a={...q,type:'produce',op:'buy'};
   const spot={room:address(city,10).id+':1',...counters[q.index]};
   assert.throws(()=>act(s,id,a,null,{...spot,x:500}));
   assert.throws(()=>act(s,id,{...a,price:0},null,spot));
   delta+=act(s,id,a,null,spot);
   delta+=act(s,id,a,null,spot);
   act(s,id,{type:'produce',op:'cook'});
   assert.throws(()=>act(s,id,{type:'produce',op:'cook'}))
  }
  assert.equal(s.people[id].bag[6],4,name);
  assert.equal(firm.stock,stock-4,name)
 }
 for(let i=0;i<18;i++){s.tick++;marketDay(s)}
 assert.equal(cash(s)+delta,start)
});
test('conflict, mediation and a shared purchase change real sales and stock',()=>{
 const s=create(0),before=cash(s),id='stall';
 const {i,j}=address(0,10),street={room:'street',x:i*840+180,y:j*720+200};
 let delta=act(s,id,{type:'shop',firm:10,price:18});
 delta+=act(s,id,{type:'stall',op:'open',price:20,item:10,amount:1},null,street);
 const p=s.people[id],q=p.stall;
 for(let tick=1;tick<100;tick++){
  s.tick=tick;vendorEvent(s,p,q);if(q.event==='conflict')break
 }
 assert.equal(q.event,'conflict');
 streetSales(s);assert.equal(q.left,1);
 const index=q.vendor,row=bazaars(s,[0])[0][index];
 const spot={room:address(0,10).id+':1',...counters[index]};
 const go=op=>act(s,id,{...row,type:'produce',op},null,spot);
 assert.throws(()=>go('partner'));go('mediate');assert.equal(q.event,'peace');
 delta+=go('buy');delta+=go('buy');
 delta+=go('partner');assert.equal(q.left,2);assert.throws(()=>go('partner'));
 s.tick++;streetSales(s);assert.equal(q.till,40);
 assert.equal(cash(s)+delta,before)
});
test('one street seller per market rotates on duty, shares stock and respects closing time',async()=>{
 const {cartBay,cartAgent,cartIndex}=await import('../site/city2d-market.js');
 const {region,simulate}=await import('../site/city2d-region.js');
 const {expand}=await import('../site/city2d-roam.js');
 const {onRoad}=await import('../site/city2d-streets.js');
 const {blocker}=await import('../site/city2d-geometry.js');
 const world=expand(region(simulate(0)),0,()=>{});
 const s=create(0),before=cash(s),names=new Set();
 let delta=0;
 for(const [city,name] of towns.entries()){
  const bay=cartBay(city),tile=world.at(bay.x,bay.y);
  const [x,y]=tile.stops[bay.id];
  for(let tick=0;tick<6;tick++){
   s.tick=tick;
   const offers=bazaars(s,[city])[city];
   const index=cartIndex(city,tick);
   if(tick>=4){
    assert(!offers.some(q=>q.cart));
    assert.throws(()=>act(s,name,{...offers[0],type:'produce',op:'buy'},null,{room:'street',x,y}));
    continue
   }
   assert.equal(offers.filter(q=>q.cart).length,1);
   const row=offers[index],agent=cartAgent(row);
   names.add(agent.id);
   for(const point of [agent,bay,{x,y},{x:bay.x-30,y:bay.y},{x:bay.x+30,y:bay.y}]){
    assert.equal(blocker('street',point.x,point.y,world,true),undefined,name+' '+JSON.stringify(point));
    assert(!onRoad(tile,point.x,point.y),name)
   }
   const action={...row,type:'produce',op:'buy'};
   const street={room:'street',x,y};
   assert.throws(()=>act(s,name,{...action,index:(index+1)%4},null,street));
   assert.throws(()=>act(s,name,action,null,{...street,x:x-160}));
   delta+=act(s,name,action,null,street);
   const n=s.npcs[city*60+50+index];
   assert.equal(n.crate.left,4);
   delta+=act(s,name,action,null,{...counters[index],room:address(city,10).id+':1'});
   assert.equal(n.crate.left,3);
   assert.equal(s.people[name].marketBonds[city*4+index],2)
  }
 }
 assert.equal(names.size,252);assert.equal(cash(s)+delta,before)
});

test('a frozen bank rolls back market stock, basket, trust and receipt together',async()=>{
 const env=sandbox(),user=await guest(env.db),now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const at={room:address(0,10).id+':1',...counters[0]};
 await presence(env.XILE_DB,user.id,at,Date.now());
 const data=await processWorld(env,user.id,undefined,[0]);
 const offer=data.bazaars[0][0],firm=0*12+10,vendor=0*60+50;
 const buy={type:'produce',op:'buy',city:0,index:0,item:offer.item,price:offer.price};
 await processWorld(env,user.id,{...buy,request:crypto.randomUUID()});
 const receiptCount=()=>env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=? AND delta!=0').get(user.id).n;
 const receipts=receiptCount(),stateBefore=(await readState(env.XILE_DB)).state;
 const oldPerson=stateBefore.people[user.id];
 assert.equal(oldPerson.marketBonds[0],1);
 const oldVendor=stateBefore.npcs[vendor],oldFirm=stateBefore.firms[firm];
 const deposit=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit;
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(user.id);
 await assert.rejects(processWorld(env,user.id,{...buy,request:crypto.randomUUID()}),/银行开户、冻结状态和存款余额/);
 const stateAfter=(await readState(env.XILE_DB)).state;
 assert.deepEqual(stateAfter.npcs[vendor],oldVendor);
 assert.equal(stateAfter.firms[firm].stock,oldFirm.stock);
 assert.equal(stateAfter.firms[firm].cash,oldFirm.cash);
 assert.deepEqual(stateAfter.people[user.id].marketBonds,oldPerson.marketBonds);
 assert.deepEqual(stateAfter.people[user.id].basket,oldPerson.basket);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,deposit);
 assert.equal(receiptCount(),receipts)
});
