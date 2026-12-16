// CITY_NATIONAL=1 node development/society/enterprise-soak.mjs 18000
// Separate fixture for each city. Only the initial buildings and upstream
// supplies are seeded. All subsequent purchases and restocks use model.act.
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {create,act,advance} from './model.mjs';
import {districtSites} from '../../site/city2d-development.js';
const start=Date.now(),duration=Number(process.argv[2]||3600)*1000;
const s=create(0),bank=new Map(),shops=districtSites.filter((_,i)=>i%4===0);
assert.equal(shops.length,63);
s.development={};
for(const f of s.firms)f.stock=64;
for(const {city,id} of shops){
 s.development[id]={kind:city%4,phase:'open'};
 bank.set(id,2000)
}
function issue(id,op,price){
 const delta=act(s,id,{type:'enterprise',op,price,id},null,{room:id+':1',x:420,y:250});
 bank.set(id,bank.get(id)+delta);
 assert.ok(bank.get(id)>=0)
}
function total(){
 return (s.reserve||0)+s.treasury+s.npcs.reduce((n,p)=>n+p.funds,0)+s.firms.reduce((n,f)=>n+f.cash,0)
 +Object.values(s.enterprises||{}).reduce((n,q)=>n+q.cash,0)+[...bank.values()].reduce((n,x)=>n+x,0)
}
const initial=total();
for(const {id} of shops){
 issue(id,'register');issue(id,'order');issue(id,'open')
}
let checks=0,orders=63,shortages=0;
function audit(){
 const elapsed=Date.now()-start;
 advance(s,elapsed*50);
 const all=Object.values(s.enterprises);
 for(const {id} of shops){
  const q=s.enterprises[id];
  assert.ok(q.cash>=0&&q.stock>=0&&q.stock<=24);
  if(!q.delivery&&q.stock<=2&&q.cash>=48){
   try{issue(id,'order');orders++}catch(e){
    if(!/上游暂无|承运站暂停/.test(e.message))throw e;
    shortages++
   }
  }
 }
 assert.equal(total(),initial);
 assert.ok(s.firms.every(f=>f.stock>=0&&f.cash>=0));
 const sales=all.reduce((n,q)=>n+q.sales,0),inTransit=all.filter(q=>q.delivery).length;
 const local=all.reduce((n,q)=>n+(q.localBookings||0),0),remote=all.reduce((n,q)=>n+(q.remoteBookings||0),0);
 assert.equal(local+remote,sales);
 assert(all.every(q=>!(q.kind===1||q.kind===2)||!q.remoteBookings));
 assert.equal((orders-inTransit)*6,all.reduce((n,q)=>n+q.stock,0)+sales);
 console.log(JSON.stringify({elapsed:elapsed/1000,tick:s.tick,checks:++checks,total:initial,orders,inTransit,shortages,sales,local,remote}))
}
audit();
while(Date.now()-start<duration){
 await wait(Math.min(60000,duration-(Date.now()-start)));
 audit()
}
