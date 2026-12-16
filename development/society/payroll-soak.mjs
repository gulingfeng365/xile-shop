import {qualify} from './test-applicant.mjs';
// CITY_NATIONAL=1 node development/society/payroll-soak.mjs 7200
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {create,advance,act} from './model.mjs';
import {address,towns,shiftMs} from '../../site/city2d-jobs.js';
import {wards} from '../../site/city2d-atlas.js';
import {totals} from '../../site/city2d-employment.js';
assert.equal(towns.length,63);
const s=create(0),start=Date.now(),duration=Number(process.argv[2]||7200)*1000;
const people=towns.map((name,city)=>{
 const sector=city%12;
 return {id:'worker-'+city,firm:city*12+sector,spot:{room:address(city,sector).id+':1',x:420,y:250},paid:0,balance:2000}
});
const sum=(rows,f)=>rows.reduce((n,p)=>n+f(p),0);
const funds=()=>s.treasury+s.reserve+sum(people,q=>q.balance+(s.people[q.id]?.work?.escrow||0))+
 sum(s.npcs,p=>p.funds)+sum(s.firms,f=>f.cash);
const initial=funds();
function command(q,type,firm=q.firm,extra={}){
 q.balance+=act(s,q.id,{type,firm,role:0,...extra},null,q.spot);
 assert(q.balance>=0)
}
for(const q of people){
 const run=(type,args)=>{
  act(s,q.id,{type,...args});
  return {me:s.people[q.id]}
 };
 await qualify({firms:s.firms,me:{}},run,q.firm,0);
 command(q,'apply')
}
let last=-1,checks=0,rests=0;
function sample(){
 const elapsed=Date.now()-start;
 advance(s,elapsed*50);
 for(const q of people){
  const p=s.people[q.id];
  if(p.work)command(q,'pulse');
  if(p.work?.done&&p.work.elapsed===shiftMs){command(q,'pay');q.paid++}
  if(!p.work&&p.energy<10){
   const city=Math.floor(q.firm/12),clinic=city*12+4;
   if(s.firms[clinic].stock>0)command(q,'clinic',clinic);
   else{
    if(!(p.lease?.until>s.tick))command(q,'lease',q.firm,{unit:wards.findIndex(w=>w.city===city)});
    command(q,'rest');rests++
   }
  }
  if(!p.work&&s.firms[q.firm].cash>=65)command(q,'start');
  if(p.work&&!p.work.done){
   const f=s.firms[q.firm];
   const before=f.cash;
   try{command(q,'duty')}catch(e){
    assert.equal(f.cash,before);
    command(q,'backup')
   }
  }
 }
 assert.equal(funds(),initial);
 assert(s.firms.every(f=>f.stock>=0&&f.cash>=0));
 const occupied=sum(towns.map((_,i)=>totals(i,s.labour)),q=>q.workers);
 const seeking=sum(Object.values(s.seeking||{}),n=>n);
 assert.equal(occupied+seeking,11791445);
 checks++;
 if(last!==s.tick||elapsed>=duration){
  last=s.tick;
  console.log(JSON.stringify({elapsed:elapsed/1000,checks,rests,tick:s.tick,units:s.firms.length,agents:s.npcs.length,occupied,seeking,paid:sum(people,q=>q.paid),cash:initial}))
 }
}
sample();
while(Date.now()-start<duration){
 await wait(Math.min(7000,duration-(Date.now()-start)));sample()
}
