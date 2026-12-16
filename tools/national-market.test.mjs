import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {create,act} from '../development/society/model.mjs';
import {marketDay,bazaars,vendorEvent} from '../development/society/market.mjs';
import {streetSales} from '../development/society/stalls.mjs';
import {address,towns} from '../site/city2d-jobs.js';
import {counters} from '../site/city2d-market.js';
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
