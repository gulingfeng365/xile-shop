import {address,fixedWorkers} from '../../site/city2d-jobs.js';
import {indulge,recover,dependent,round} from './habits.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {locate} from '../../site/city2d-routine.js';
let dailyMap;
import {exchange} from './social.mjs';
import {favorite} from '../../site/city2d-leisure.js';
// Decisions made before leaving work remain fixed for the walk. Each sale
// replaces one unit of background demand, including across long offline gaps.
import {decide} from './life.mjs';
import {identity,nextOfKin,routinePhase,delayAt,day,second} from '../../site/city2d-routine.js';
import {inCustody} from '../../site/city2d-law.js';
import {forecast} from './weather.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
const people=Array.from({length:fixedWorkers},(_,i)=>identity('civic-'+i));
const open=f=>f.open&&!f.sealed;
function aims(s,p,n,at){
 const storm=forecast(Math.floor(at/shiftMs),p.city).active;
 const visit=(n.health??100)<85||dependent(n)?'clinic':(n.energy??75)<30||storm?'home':'visit';
 return {visit,rain:storm};
}
export function planDay(s,at){
 for(const p of people){
  if(!p)continue;
  const n=s.npcs[p.index],phase=routinePhase(p,at);
  if(!n.plan||phase.index===7||phase.index===1&&phase.remaining<=shiftMs/second){
   n.plan=aims(s,p,n,at);
  }
 }
}
function eligible(s,n,p,f,at){
 return open(f)&&f.stock>0&&f.lastCustomer!==s.tick&&f.city===p.city&&
  !inCustody(n.armory?.case)&&!(n.knockedOutUntil>at)&&!(n.coverUntil>s.tick);
}
// Dinner uses the location that the shared roster actually reached, not a
// citywide price search. A new retailer can be visited once its place is in
// the resident's itinerary; it must not receive this store's sales remotely.
function dinnerStore(s,p,n,at){
 const seller=s.firms[p.city*12+6];
 if(!seller||seller.sector!==6||!eligible(s,n,p,seller,at))return null;
 dailyMap??=expand(region(simulate(0)),0,()=>{});
 const venue=address(p.city,6).id,room=venue+':1';
 const firms=[],employer=s.firms[p.firm];
 if(!employer)return null;
 const crew=[];crew[p.slot]={...n,id:p.id,index:p.index};
 firms[p.firm]={...employer,crew};
 const changes=s.routines||{};
 const visit=locate(dailyMap,p,at,firms,changes,true);
 const shop=dailyMap.venues.get(venue);
 if(visit?.room!==room||visit.entrance!==room||!visit.speech?.publicShop||
    shop?.use!=='retail'||shop.sector!==6)return null;
 // Sampling an indoor phase alone could hide an obstructed walk that
 // never reached its door. Accept the earlier on-site worker as well.
 const came=locate(dailyMap,p,at-1,firms,changes,true);
 const atDoor=came?.room==='street'&&came.speech?.actuallyWalking&&!came.speech.delayed&&
  Math.hypot(came.x-visit.door[0],came.y-visit.door[1])<=8;
 return came?.room===room||atDoor?seller:null;
}
function shop(s,p,n,at,sector,quote){
 const date=Math.floor((at+28800000)/day);
 if(sector===6&&n.treated===date)return false;
 let f;
 if(sector===6)f=dinnerStore(s,p,n,at);
 else{
  const candidates=s.firms.filter(f=>f.sector===sector&&eligible(s,n,p,f,at));
  candidates.sort((a,b)=>quote(a)-quote(b)||b.stock-a.stock);
  f=candidates[0]
 }
 if(!f)return false;
 const price=sector===4?12:quote(f);
 if(n.funds<price)return false;
 n.funds-=price;f.cash+=price;f.stock--;
 f.lastCustomer=s.tick;
 f.lastReceipt={at,price,name:p.name};
 n.receipt={at,price,place:f.name,sector};
 if(sector===6){
  n.energy=Math.min(100,(n.energy??75)+20);
  n.meal=f.name;n.treated=date;
  n.memory='在'+f.name+'花了 '+price+' 元买晚餐。';
  if(p.index%7===2&&n.plan?.visit!=='clinic')n.memory+=indulge(n,'coffee');
  if(p.index%5===3&&n.plan?.visit!=='clinic')n.memory+=round(n,(date+p.index)%3,(date*2+p.slot)%3);
 }else{
  recover(n,45);n.health=Math.min(100,(n.health??100)+35);
  n.energy=Math.min(100,(n.energy??75)+20);
  n.memory='到'+f.name+'复诊，现在好多了。';
 }
 return true;
}
function knock(s,p,n,at){
 if(inCustody(n.armory?.case)||n.knockedOutUntil>at||n.coverUntil>s.tick)return false;
 const host=people[p.firm*5+nextOfKin(p.slot)];
 if(!host)return false; // Original market contact stays at the starting gate.
 const relative=s.npcs[host.index];
 const {index}=routinePhase(host,at,delayAt(s.routines?.[host.id],at));
 const met=(index===7||index>=5&&relative.plan?.visit==='home')&&
  !inCustody(relative.armory?.case)&&!(relative.knockedOutUntil>at)&&!(relative.coverUntil>s.tick);
 if(met){
  decide(s,n,p,at,'visit');
  // The schedule has put both relatives in the same apartment.
  dailyMap??=expand(region(simulate(0)),0,()=>{});
  const crew=s.npcs.slice(p.firm*5,p.firm*5+5),companies=[];
  companies[p.firm]={open:true,crew};
  const guest={actor:n,id:p.id,name:p.name,spot:locate(dailyMap,p,at,companies,s.routines)};
  const owner={actor:relative,id:host.id,name:host.name,spot:locate(dailyMap,host,at,companies,s.routines)};
  const skip=Symbol(),check=ok=>{if(!ok)throw skip};
  try{
   const index=favorite(p.seed);
   exchange(at,guest,owner,{op:'invite',index},check);
   const accept=relative.energy>=25&&(host.seed+Math.floor(at/day))%4!==0;
   const message=exchange(at,owner,guest,{op:accept?'accept':'decline',until:relative.social[p.id].until},check);
   n.daily??={};relative.daily??={};
   n.daily.last=host.name+' · '+message;relative.daily.last=p.name+' · '+message
  }catch(e){if(e!==skip)throw e}
  n.energy=Math.min(100,(n.energy??75)+4);
  relative.energy=Math.min(100,(relative.energy??75)+4);
  relative.memory=p.name+'来家里坐了一会儿，一起聊了今天的事。';
 }else{
  relative.memory=p.name+'来过，门口留了张便条。';
 }
 const story=met?'刚和'+host.name+'聊了会儿，心情好多了。':host.name+'不在，我在门口留了话。';
 n.familyVisit={at,met,story};
 n.memory=story;
 return true;
}
// One check per roster household, independent of the procedural population.
// Each interval is split at shift boundaries by advance().
const regularSchedule=[[310,'work'],[714,6],[775,'call'],[834,4]];
const civicSchedule=[...regularSchedule,[350,'pickup'],[360,'delivery']];
export function runErrands(s,start,end,quote){
 if(end<=start)return false;
 let changed=false;
 const queue=[];
 for(const p of people){
  if(!p)continue;
  const n=s.npcs[p.index],note=s.routines?.[p.id];
  if(!n.plan)continue;
  const phase=routinePhase(p,start,delayAt(note,start));
  const elapsed=(end-start+delayAt(note,start)-delayAt(note,end))/second;
  const time=phase.time;
  const cycle=p.firm%12===0?civicSchedule:regularSchedule;
  for(const [offset,sector] of cycle){
   if(sector==='pickup'||sector==='delivery'){
    if(n.energy<30)continue;
   }else if(typeof sector==='string'&&(p.index+Math.floor(start/shiftMs)+Math.floor(start/day))%6!==0)continue;
   if(sector===4&&n.plan.visit==='home')continue;
   const wait=(offset-time+1728)%1728||1728;
   if(wait>elapsed)continue;
   const target=start-delayAt(note,start)+Math.round(wait*second);
   let at=target;
   if(note&&target<note.end){
    // The pause is recovered gradually at 1.25x walking speed.
    at=Math.round((4*target+note.end)/5);
   }
   queue.push({at,p,n,sector:sector===4&&n.plan.visit==='visit'?null:sector});
  }
 }
 queue.sort((a,b)=>a.at-b.at||a.p.index-b.p.index);
 for(const {at,p,n,sector} of queue){
  const settled=typeof sector==='string'?decide(s,n,p,at,sector):sector===null?knock(s,p,n,at):shop(s,p,n,at,sector,quote);
  changed=changed||settled;
 }
 return changed;
}
