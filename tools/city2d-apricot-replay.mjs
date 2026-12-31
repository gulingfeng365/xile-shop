// Historical candidate only. No local replay or authority to publish a timetable.
import {pathToFileURL} from 'node:url';
import {build,candidate,loop as period} from './city2d-apricot-grid.mjs';
import {compatible,crossingBox} from './city2d-bus-slot.mjs';
import {instruction,overLine} from '../site/city2d-junction.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../site/city2d-traffic.js';

// Match each observation to a single scheduled approach, including wraparound.
function ledger(q){
 const byKey=new Map();
 for(const w of q.windows)for(let k=0;k<period;k+=q.period){
  if(!byKey.has(w.key))byKey.set(w.key,[]);
  byKey.get(w.key).push({w,k})
 }
 const mark=(key,axis,field,t,tolerance)=>{
  const slot=byKey.get(key)?.find(a=>!a[field]&&(axis===undefined||a.w.axis===axis)&&
   Math.abs(t-a.w[field]-a.k-Math.round((t-a.w[field]-a.k)/period)*period)<=tolerance);
  if(!slot)return false;
  slot[field]=true;return true
 };
 const stops=q.service.route.legs.map(l=>({pose:l.poses[0],visits:[]}));
 function track(b,t,dt){
  for(const {pose,visits} of stops){
   if(Math.abs(pose.x-b.x)>.0001||Math.abs(pose.y-b.y)>.0001)continue;
   const last=visits.at(-1);
   if(last?.end===t)last.end+=dt;
   else visits.push({start:t,end:t+dt})
  }
 }
 function finish(dt,result){
  for(const [i,{visits}] of stops.entries()){
   if(visits.length>1&&visits.at(-1).end===period&&visits[0].start===0){
    visits[0].start=visits.pop().start-period
   }
   const expected=period/q.period*(q.departures||1);
   result.dwells+=visits.length;
   if(visits.length!==expected)result.shortDwell++;
   for(const v of visits)if(v.end-v.start+dt+.001<q.service.dwell+(i?3500:0))result.shortDwell++
  }
  for(const slots of byKey.values())for(const a of slots)
   if(!a.from||!a.center||!a.to)result.unmatched++
 }
 return {mark,track,finish}
}
export function replay(routes,all,dt=10){
 if(!Number.isSafeInteger(dt)||dt<1||dt>20||period%dt)throw Error('invalid replay resolution');
 if(!routes.length||routes.some(q=>!Number.isSafeInteger(q.period)||q.period<=0||period%q.period))throw Error('invalid route period');
 const checks=routes.map(ledger);
 const bins=new Map(),key=(x,y)=>Math.floor(x/512)*1e6+Math.floor(y/512);
 for(const n of all.values()){
  const box=crossingBox(n);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const k=key(n.x+512*i,n.y+512*j);
   if(!bins.has(k))bins.set(k,[]);
   bins.get(k).push({n,box})
  }
 }
 const result={dt,expected:routes.reduce((n,r)=>n+r.windows.length*period/r.period,0),signals:all.size,
  overlaps:0,shared:0,entries:0,bad:0,centers:0,centerBad:0,motion:0,max:0,pairs:0,dwells:0,shortDwell:0,unmatched:0};
 const last=routes.map(()=>null);
 for(let i=0;i<routes.length;i++)for(let j=0;j<i;j++){
  if(compatible(routes[i],routes[j],50))result.pairs++
 }
 for(let t=-dt;t<period;t+=dt){
  const seen=new Set(),bodies=[];
  for(const [i,r] of routes.entries()){
   const vehicle=r.sample(t),b=roadVehicleFootprint(vehicle),prior=last[i];
   b.at=t*50;
   if(t>=0)checks[i].track(b,t,dt);
   for(const a of bodies)if(t>=0&&Math.abs(a.x-b.x)<300&&Math.abs(a.y-b.y)<300&&stationaryRoadOverlap(a,b))result.overlaps++;
   bodies.push(b);
   if(prior){
    const speed=Math.hypot(b.x-prior.x,b.y-prior.y)/dt;
    result.max=Math.max(speed,result.max);
    if(speed>.1801)result.motion++
   }
   b.zones=new Set();
   for(const {n,box} of bins.get(key(b.x,b.y))||[]){
    if(Math.abs(n.x-b.x)>box.halfLength+180||Math.abs(n.y-b.y)>box.halfWidth+180)continue;
    if(prior){
     const crossing=overLine(n,prior,b);
     if(crossing){
      result.centers++;
      if(!checks[i].mark(n.key,crossing.axis,'center',crossing.at/50,dt+1))result.unmatched++;
      if(instruction(n,crossing.at).lights[crossing.axis]!==2)result.centerBad++
     }
    }
    if(!stationaryRoadOverlap(b,box))continue;
    if(t>=0&&seen.has(n.key))result.shared++;
    seen.add(n.key);b.zones.add(n.key);
    if(prior&&!prior.zones.has(n.key)){
     result.entries++;
     const axis=Math.abs(b.c)>Math.abs(b.s)?0:1;
     if(!checks[i].mark(n.key,axis,'from',t,dt+10))result.unmatched++;
     if(instruction(n,t*50).lights[axis]!==2)result.bad++
    }
   }
   if(prior)for(const zone of prior.zones)if(!b.zones.has(zone)&&
    !checks[i].mark(zone,undefined,'to',t,dt+10))result.unmatched++;
   last[i]=b
  }
 }
 for(const check of checks)check.finish(dt,result);
 return result
}
export function passed(r,n){
 return Number.isSafeInteger(n)&&n>0&&r?.pairs===n*(n-1)/2&&Number.isSafeInteger(r.entries)&&
  r.entries>0&&r.entries===r.expected&&r.centers===r.expected&&Number.isSafeInteger(r.dwells)&&r.dwells>0&&
  Number.isFinite(r.max)&&r.max>=0&&r.max<=.1801&&
  [r.shortDwell,r.unmatched,r.bad,r.centerBad,r.motion,r.shared,r.overlaps].every(v=>v===0)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {plans,all}=build(),routes=candidate(plans,process.argv.includes('--search'));
 const report=replay(routes,all,Number(process.argv[2]??10));
 console.log(JSON.stringify(report));
 if(!passed(report,routes.length))process.exitCode=1
}
