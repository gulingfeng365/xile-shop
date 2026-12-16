// CITY_NATIONAL=1 node development/society/market-soak.mjs 10800
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {create,advance,act} from './model.mjs';
import {bazaars} from './market.mjs';
import {address,towns} from '../../site/city2d-jobs.js';
import {counters} from '../../site/city2d-market.js';
assert.equal(towns.length,63);
const s=create(0),start=Date.now(),duration=Number(process.argv[2]||10800)*1000;
const shoppers=towns.map((_,city)=>({id:'buyer'+city,city,balance:2000,meals:0}));
const sum=(rows,f)=>rows.reduce((n,p)=>n+f(p),0);
const funds=()=>s.treasury+s.reserve+sum(shoppers,q=>q.balance)+sum(s.npcs,p=>p.funds)+sum(s.firms,f=>f.cash);
const initial=funds();
let last=-1,checks=0,purchases=0,shortages=0;
function sample(){
 const elapsed=Date.now()-start;
 advance(s,elapsed*50);
 checks++;
 if(s.tick!==last){
  last=s.tick;
  const stands=bazaars(s);
  for(const q of shoppers){
   const {id,city}=q;
   const row=stands[city][(s.tick+city)%4];
   if(!row.available){shortages++;continue}
   const spot={...counters[row.index],room:address(city,10).id+':1'};
   q.balance+=act(s,id,{...row,type:'produce',op:'buy'},null,spot);
   purchases++;
   const p=s.people[id];
   if(sum(Object.values(p.basket),n=>n)>=2){
    q.balance+=act(s,id,{type:'produce',op:'cook'});
    assert.equal(p.bag[6],++q.meals)
   }
   assert(q.balance>=0)
  }
  console.log(JSON.stringify({elapsed:elapsed/1000,checks,tick:s.tick,purchases,shortages,meals:sum(shoppers,p=>p.meals),cash:funds()}))
 }
 assert.equal(funds(),initial);
 assert(s.firms.every(f=>f.stock>=0&&f.cash>=0));
 assert(s.npcs.every(n=>n.funds>=0&&(!n.crate||n.crate.left>=0&&n.crate.left<=5)))
}
sample();
while(Date.now()-start<duration){
 await wait(Math.min(15000,duration-Date.now()+start));sample()
}
console.log('Completed',checks,'checks',purchases,'purchases',shortages,'stockouts')
