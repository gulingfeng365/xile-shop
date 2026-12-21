// Reuse only verified stop-line waits and the terminal reserve.
// Never trim a published dwell or speed up travel.
import {instruction} from '../site/city2d-junction.js';
import {compatible,signalPeriod} from './city2d-bus-slot.mjs';
const mod=(x,p)=>((x%p)+p)%p;
function available(w,node,delay,others,p){
 const t=w.from+delay;
 if(!node?.signal||w.center-w.from+120>=signalPeriod/2)return false;
 for(const ms of [t-60,w.center+delay+60])
  if(instruction(node,Math.round(ms*50)).lights[w.axis]!==2)return false;
 for(const v of others){
  const gap=mod(t-v.from,p);
  if(gap<v.to-v.from+100||p-gap<w.to-w.from+100)return false
 }
 return true
}
export function recover(routes,q,first,all,minimum=signalPeriod){
 const p=q.period,start=first.from,elapsed=t=>mod(t-start,p);
 if(!q.departures||q.rebooked||!routes.includes(q)||!q.windows.includes(first)||
    !Number.isSafeInteger(minimum)||minimum<signalPeriod||minimum>60000||
    !routes.every(r=>r.departures&&r.period===p&&!r.rebooked))return null;
 const terminal=q.stops.filter(s=>s.layover).map(s=>({
  at:elapsed(q.offset+s.at),budget:s.until-s.at-3500
 })).sort((a,b)=>a.at-b.at)[0];
 if(!terminal||terminal.at<1)return null;
 const path=q.windows.map((w,i)=>({w,i,t:elapsed(w.from)})).filter(s=>s.t<terminal.at).sort((a,b)=>a.t-b.t);
 const segments=[],windows=q.windows.slice();
 let lag=0;
 for(const {w,i,t} of path){
  const stop=w===first?null:q.stops.find(s=>!s.layover&&Math.abs(s.until+q.offset-w.from)<.00001);
  const wait=stop?stop.until-stop.at:0;
  const arrival=t-wait+lag;
  const others=routes.filter(r=>r!==q).flatMap(r=>r.windows.filter(v=>v.key===w.key));
  lag=w===first?minimum:Math.max(0,Math.round(lag-wait));
  while(lag<=60000&&!available(w,all.get(w.key),lag,others,p))lag+=10;
  if(lag>60000||arrival>t+lag+.00001)return null;
  segments.push({arrival,leave:t+lag,hold:t,lag});
  windows[i]={...w,from:w.from+lag,to:w.to+lag,center:w.center+lag};
  if(!lag)break
 }
 if(!segments.length||lag>terminal.budget||terminal.at+lag>=p)return null;
 const until=lag?terminal.at+lag:segments.at(-1).leave;
 const sample=t=>{
  const u=elapsed(t);
  if(u>=until)return q.sample(t);
  let shift=0;
  for(const s of segments){
   if(u<s.arrival)break;
   if(u<s.leave)return q.sample(start+s.hold);
   shift=s.lag
  }
  return q.sample(t-shift)
 };
 const rebooked={start,delay:segments[0].lag,until:start+until,terminalDelay:lag,segments};
 const moved={...q,windows,sample,rebooked};
 return routes.every(r=>r===q||compatible(r,moved))?moved:null
}
