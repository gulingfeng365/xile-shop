// Offline plan only. The native route and dwell never accelerate.
import {instruction,overLine} from '../site/city2d-junction.js';
import {scheduledBusAt} from '../site/city2d-bus-schedule.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {streetTrafficPace} from '../site/city2d-grid.js';
export const signalPeriod=10000/streetTrafficPace;
export const crossingBox=node=>({x:node.x,y:node.y,c:1,s:0,halfLength:node.bars[0],halfWidth:node.bars[1],level:'surface'});
export function crossings(service,nodes,step=10){
 if(!Number.isSafeInteger(step)||step<1||step>10)throw Error('invalid crossing resolution');
 const native={...service,extra:0,offset:0,period:service.route.cycleMs};
 const boxes=nodes.map(crossingBox),rows=[],active=new Map();
 let prior;
 for(let t=0;t<=native.period;t+=step){
  const b=roadVehicleFootprint(scheduledBusAt(t,native));
  b.at=t*50;
  for(const [j,box] of boxes.entries()){
   const hit=Math.abs(b.x-box.x)<box.halfLength+180&&Math.abs(b.y-box.y)<box.halfWidth+180&&stationaryRoadOverlap(b,box);
   if(hit&&!active.has(j))active.set(j,{node:nodes[j],hold:t-step,axis:Math.abs(b.c)>Math.abs(b.s)?0:1});
   if(prior&&active.has(j)){
    const cross=overLine(nodes[j],prior,b);
    if(cross)active.get(j).center=cross.at/50
   }
   if(!hit&&active.has(j)){
    rows.push({...active.get(j),clear:t});active.delete(j)
   }
  }
  prior=b
 }
 if(active.size||rows.some(r=>r.hold<0||!Number.isFinite(r.center)||r.center<=r.hold||r.center>=r.clear))throw Error('unverified crossing geometry');
 return rows.sort((a,b)=>a.hold-b.hold)
}
const mod=(v,n)=>((v%n)+n)%n;
function common(a,b){
 let m=a.period,n=b.period;
 while(n)[m,n]=[n,m%n];
 return a.period/m*b.period
}
function pairs(a,b){
 const period=common(a,b);
 for(const u of a.windows)for(const v of b.windows){
  if(u.key!==v.key)continue;
  for(let i=0;i<period;i+=a.period)for(let j=0;j<period;j+=b.period){
   const gap=mod(u.from+i-v.from-j,period);
   if(gap<v.to-v.from+100||period-gap<u.to-u.from+100)return false
  }
 }
 return true
}
const rates=new WeakMap();
// Enclose every pose up to half an interval either side of the sample.
function bound(route,interval){
 if(!rates.has(route)){
  let speed=0,turn=0;
  for(const {poses} of route.legs)for(let i=1;i<poses.length;i++){
   const a=poses[i-1],b=poses[i],dt=b.travel-a.travel,d=b.angle-a.angle;
   speed=Math.max(speed,Math.hypot(b.x-a.x,b.y-a.y)/dt);
   turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))/dt)
  }
  rates.set(route,{speed,turn})
 }
 const {speed,turn}=rates.get(route);
 return speed*interval/2+Math.hypot(...transitSize['公交'].slice(0,2))/2*turn*interval/2+.01
}
const cache=new WeakMap();
function envelopes(q,interval){
 if(cache.get(q)?.interval===interval)return cache.get(q).list;
 const pad=bound(q.service.route,interval),list=[];
 for(let t=interval/2;t<q.period;t+=interval){
  const b=roadVehicleFootprint(q.sample(t));
  b.halfLength+=pad;b.halfWidth+=pad;
  const c=Math.abs(b.c),s=Math.abs(b.s);
  b.rx=c*b.halfLength+s*b.halfWidth;b.ry=s*b.halfLength+c*b.halfWidth;
  list.push(b)
 }
 cache.set(q,{interval,list});return list
}
export function compatible(a,b,interval=50){
 if(![a.period,b.period,interval].every(n=>Number.isSafeInteger(n)&&n>0&&n<=2000000)||a.period%interval||b.period%interval||common(a,b)>2000000)throw Error('non-aligned comparison');
 if(!pairs(a,b))return false;
 const left=envelopes(a,interval),right=envelopes(b,interval),count=common(a,b)/interval;
 for(let k=0;k<count;k++){
  const u=left[k%left.length],v=right[k%right.length];
  if(Math.abs(u.x-v.x)>u.rx+v.rx||Math.abs(u.y-v.y)>u.ry+v.ry)continue;
  if(stationaryRoadOverlap(u,v))return false
 }
 return true
}
export function timetable({service,rows},period,offset){
 const route=service.route,terminal=service.holdStart,total=period-route.cycleMs;
 if(!Number.isSafeInteger(period)||period>2000000||!Number.isFinite(offset)||total<0||period%signalPeriod)return null;
 const stops=[],windows=[];
 // Entry and camera reference must be in the same green.
 const green=(r,d)=>r.center-r.hold+120<signalPeriod/2&&[-60,r.center-r.hold+60].every(k=>instruction(r.node,Math.round((offset+r.hold+d+k)*50)).lights[r.axis]===2);
 const record=(r,d)=>windows.push({key:r.node.key,axis:r.axis,center:offset+r.center+d,from:offset+r.hold+d,to:offset+r.clear+d});
 let delay=0;
 for(const r of rows.filter(r=>r.hold<terminal)){
  const at=r.hold+delay;
  if(r.clear>terminal)return null;
  while(delay<=total&&!green(r,delay))delay+=10;
  if(delay>total)return null;
  if(r.hold+delay>at)stops.push({at,until:r.hold+delay});
  record(r,delay)
 }
 // Schedule the return leg backwards to preserve the next departure.
 const earliest=terminal+delay,back=[];
 let next=null;
 delay=total;
 for(const r of rows.filter(r=>r.hold>=terminal).reverse()){
  const end=delay;
  while(delay>=0&&!green(r,delay))delay-=10;
  if(delay<0)return null;
  if(end-delay>.001){
   if(!next)return null;
   back.push({at:next.hold+delay,until:next.hold+end})
  }
  next=r;record(r,delay)
 }
 const extra=terminal+delay-earliest;
 if(extra<0||rows.some((r,i)=>i&&r.hold<rows[i-1].clear))return null;
 if(extra>0)stops.push({at:earliest,until:terminal+delay,layover:true});
 stops.push(...back.reverse());
 const sample=t=>{
  const phase=mod(t-offset,period);
  let p=phase;
  for(const stop of stops){
   if(phase<=stop.at)break;
   p-=Math.min(phase,stop.until)-stop.at
  }
  const bus=compiledPhysicalBusAt(Math.max(0,Math.min(p,route.cycleMs-1e-6)),route);
  return {x:bus.x,y:bus.y,angle:bus.angle,bus:true,route:route.key}
 };
 return {name:route.name,service,offset,period,windows,stops,sample,extra}
}
