// Decisions made before leaving work remain fixed for the walk. Each sale
// replaces one unit of background demand, including across long offline gaps.
import {identity,routinePhase,delayAt,day,second} from '../../site/city2d-routine.js';
import {inCustody} from '../../site/city2d-law.js';
import {forecast} from './weather.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
const people=Array.from({length:180},(_,i)=>identity('civic-'+i));
const open=f=>f.open&&!f.sealed;
function aims(s,p,n,at){
 const firm=s.firms[p.firm],storm=forecast(Math.floor(at/shiftMs),p.city).active;
 const visit=(n.health??100)<85?'clinic':(n.energy??75)<30||storm?'home':'visit';
 return {visit,work:open(firm)?'office':'school',rain:storm};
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
function shop(s,p,n,at,sector,quote){
 const date=Math.floor((at+28800000)/day);
 const candidates=s.firms.filter(f=>f.sector===sector&&eligible(s,n,p,f,at));
 if(!candidates.length)return false;
 candidates.sort((a,b)=>quote(a)-quote(b)||b.stock-a.stock);
 const f=candidates[0],price=sector===4?12:quote(f);
 if(n.funds<price||sector===6&&n.treated===date)return false;
 n.funds-=price;f.cash+=price;f.stock--;
 f.lastCustomer=s.tick;
 f.lastReceipt={at,price,name:p.name};
 n.receipt={at,price,place:f.name};
 if(sector===6){
  n.energy=Math.min(100,(n.energy??75)+20);
  n.meal=f.name;n.treated=date;
  n.memory='在'+f.name+'花了 '+price+' 元买晚餐。';
 }else{
  n.health=Math.min(100,(n.health??100)+35);
  n.energy=Math.min(100,(n.energy??75)+20);
  n.memory='到'+f.name+'复诊，现在好多了。';
 }
 return true;
}
// One check per roster household, independent of the procedural population.
// Each interval is split at shift boundaries by advance().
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
  for(const [offset,sector] of [[714,6],[834,4]]){
   if(sector===4&&n.plan.visit!=='clinic')continue;
   const wait=(offset-time+1728)%1728||1728;
   if(wait>elapsed)continue;
   const target=start-delayAt(note,start)+Math.round(wait*second);
   let at=target;
   if(note&&target<note.end){
    // The pause is recovered gradually at 1.25x walking speed.
    at=Math.round((4*target+note.end)/5);
   }
   queue.push({at,p,n,sector});
  }
 }
 queue.sort((a,b)=>a.at-b.at||a.p.index-b.p.index);
 for(const {at,p,n,sector} of queue)if(shop(s,p,n,at,sector,quote))changed=true;
 return changed;
}
