// One through service in each direction. Segment trains remain authoritative
// for alignment, station names and running time. No synthetic map stops.
import {worldSecondsToMotion} from './city2d-rail-time.js';
import {spines} from './city2d-rail-spines.js';
import {connections,terminalFor} from './city2d-hubs.js';
import {railwayPassage} from './city2d-rail-resume.js';
export const expressLines=spines.flatMap(({forward,reverse,cities})=>{
 const path=cities.map(city=>terminalFor(city,'高铁')?.name);
 if(path.some(n=>!n))return [];
 const tracks=path.slice(1).map((n,i)=>connections.find(l=>l.mode==='高铁'&&l.path.length===2&&
  l.path.includes(n)&&l.path.includes(path[i])&&Number.isSafeInteger(l.seconds)&&l.seconds>0));
 return tracks.every(Boolean)?[{forward,reverse,path,tracks}]:[];
});
export const expressStops=Object.freeze(expressLines[0]?.path??[]);
export const dwellMs=worldSecondsToMotion(120);
export function expressOptions(origin,includeAdjacent=false){
 return expressLines.flatMap(({forward,reverse,path})=>{
  const i=path.indexOf(origin);
  if(i<0)return [];
  return path.flatMap((terminal,j)=>Math.abs(i-j)>(includeAdjacent?0:1)?[expressPlan(origin,terminal,i<j?forward:reverse)]:[]);
 });
}
export function expressPlan(origin,terminal,service){
 const spine=expressLines.find(({forward,reverse,path})=>path.includes(origin)&&path.includes(terminal)&&
   (service===undefined||service===forward||service===reverse));
 if(!spine)return null;
 const {forward,reverse,path,tracks}=spine;
 const a=path.indexOf(origin),b=path.indexOf(terminal);
 if(a===b)return null;
 const d=Math.sign(b-a),legs=[],number=d===1?forward:reverse;
 if(service!==undefined&&service!==number)return null;
 let elapsed=0;
 for(let i=a;i!==b;i+=d){
  const line=tracks[Math.min(i,i+d)];
  if(legs.length)elapsed+=dwellMs;
  const depart=elapsed;
  elapsed+=line.seconds*1000;
  legs.push({line,from:path[i],to:path[i+d],depart,arrive:elapsed});
 }
 return {origin,terminal,service:number,legs,duration:elapsed};
}
export function expressJourney(journey,generation){
 const x=journey?.express;
 if(!x||!Number.isSafeInteger(x.index)||!Number.isSafeInteger(x.start)||x.start<0||
    typeof x.run!=='string'||!x.run)return null;
 const plan=expressPlan(x.origin,x.terminal,x.service),leg=plan?.legs[x.index];
 if(!leg||plan.service!==x.service||leg.from!==journey.from||leg.to!==journey.to||
    x.start+leg.depart!==journey.departMotion||!railwayPassage(journey,leg.line,generation))return null;
 return {...plan,index:x.index,run:x.run,start:x.start,next:plan.legs[x.index+1]};
}
export function confirmedContinuation(previous,me){
 const old=expressJourney(previous,me?.generation),current=expressJourney(me?.railJourney,me?.generation);
 return !!old?.next&&current?.run===old.run&&current.index===old.index+1&&current.start===old.start&&
  previous.express.departureId===me.railJourney.express.departureId&&current.origin===old.origin&&current.service===old.service&&current.terminal===old.terminal&&me.railHistory?.[0]?.id===previous.id;
}

// Minimize changes first, then total scheduled time. A path describes
// gate-to-gate choices and never grants boarding on a connecting service.
export function railConnections(origin){
 const best=new Map([[origin,{terminal:origin,duration:0,rides:[]}]]);
 const pending=[best.get(origin)];
 while(pending.length){
  const entry=pending.shift();
  if(best.get(entry.terminal)!==entry)continue;
  for(const {path,forward,reverse} of expressLines){
   const i=path.indexOf(entry.terminal);
   if(i<0)continue;
   for(const [j,terminal] of path.entries()){
    if(i===j)continue;
    const ride=expressPlan(entry.terminal,terminal,i<j?forward:reverse);
    const duration=entry.duration+ride.duration,old=best.get(terminal);
    const count=entry.rides.length+1;
    if(old&&(old.rides.length<count||old.rides.length===count&&old.duration<=duration))continue;
    const candidate={terminal,duration,rides:[...entry.rides,ride]};
    best.set(terminal,candidate);pending.push(candidate);
   }
  }
 }
 best.delete(origin);
 return best;
}
