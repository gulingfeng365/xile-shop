// Isolated missed-slot decisions. A request never grants authority to move.
import {instruction} from '../site/city2d-junction.js';
import {compatible,crossingBox,signalPeriod} from './city2d-bus-slot.mjs';
import {roadVehicleFootprint,stationaryRoadOverlap,roadVehicleContact} from '../site/city2d-traffic.js';
const mod=(t,p)=>((t%p)+p)%p;

// Unroll departures so a single delay need not repeat on every circuit.
export function departures(q,period){
 const count=period/q.period;
 if(q.rebooked||q.departures||!Number.isSafeInteger(count)||count<1||count>8)
  throw Error('invalid departure horizon');
 const copies=Array.from({length:count},(_,i)=>i*q.period);
 const windows=copies.flatMap(delta=>q.windows.map(w=>({
  ...w,from:w.from+delta,to:w.to+delta,center:w.center+delta
 })));
 const stops=copies.flatMap(delta=>q.stops.map(s=>({...s,at:s.at+delta,until:s.until+delta})));
 return {...q,windows,stops,period,departures:count}
}

// Delay until the next terminal layover, even across the origin.
// Rejoin while stationary, protecting the full boarding dwell.
export function rebook(routes,q,window,delay){
 if(!routes.includes(q)||q.rebooked||!q.windows.includes(window)||
    !Number.isSafeInteger(delay)||delay<=0||delay%signalPeriod)return null;
 const distance=s=>mod(q.offset+s.at-window.from,q.period);
 const end=q.stops.filter(s=>s.layover).sort((a,b)=>distance(a)-distance(b))[0];
 if(!end||delay+3500>end.until-end.at)return null;
 const start=window.from,p=q.period,span=distance(end);
 if(span<=0||span+delay>=p)return null;
 const windows=q.windows.map(w=>mod(w.from-start,p)<span?
  {...w,from:w.from+delay,center:w.center+delay,to:w.to+delay}:w);
 const sample=t=>{
  const elapsed=mod(t-start,p);
  return q.sample(elapsed<span+delay?t-Math.min(elapsed,delay):t)
 };
 const replacement={...q,windows,sample,rebooked:{start,delay,until:start+span+delay}};
 if(!routes.every(other=>other===q||compatible(other,replacement)))return null;
 return replacement
}
function valid(b){
 return b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
  b.halfWidth>0&&b.halfLength>0&&Math.abs(Math.hypot(b.c,b.s)-1)<1e-5&&
  (b.level==='surface'||b.level==='underpass')
}
// Snapshot check only. Live use would require a grant and continued monitoring.
export function requestSlot(q,w,node,frame){
 if(!q.windows.includes(w)||node?.key!==w.key||!node.signal||
    !Number.isFinite(frame?.at)||frame.at!==w.from||!Array.isArray(frame.bodies)||
    !Array.from(frame.bodies).every(valid)||!Array.isArray(frame.orders)||!Array.isArray(frame.events)||
    !Array.from(frame.orders).every(o=>o&&typeof o.key==='string'&&Number.isFinite(o.at)&&o.until>o.at&&Number.isFinite(o.until))||
    !Array.from(frame.events).every(e=>e&&Number.isInteger(e.city)&&e.city>=0&&e.city<63&&
      Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.start<e.end&&Number.isSafeInteger(e.turnout??e.volunteers?.length)))return null;
 const bodies=frame.bodies.filter(b=>b.level==='surface');
 if(bodies.some(b=>stationaryRoadOverlap(crossingBox(node),b)))return null;
 const at=t=>({...roadVehicleFootprint(q.sample(t)),level:'surface'});
 let prev=at(w.from);
 if(bodies.some(b=>stationaryRoadOverlap(prev,b)))return null;
 for(let t=w.from;t<=w.to+1;t++){
  const rule=instruction(node,Math.round(t*50),frame.orders,frame.events);
  if(rule.mode!=='自动'||t<=w.center+1&&rule.lights[w.axis]!==2)return null;
  const next=at(t);
  if(roadVehicleContact(bodies,prev,next)||bodies.some(b=>stationaryRoadOverlap(b,next)))return null;
  prev=next
 }
 return {route:q.service.route.key,junction:w.key,from:w.from,until:w.to}
}
