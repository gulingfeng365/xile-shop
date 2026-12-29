// The dispatcher owns every section, vehicle, stop and phase. This sampler
// follows one vehicle through adjacent sections without creating extra trips.
import {pixelsPerKm,metre} from './city2d-grid.js';
import {clamp01,linkWalk,metresBetween,motionTime} from './city2d-rebuild-link-motion.js';

const approachMs=350;
// Revised dispatches have an independent ticket namespace even at a
// coincident clock time. Legacy identifiers retain their original spelling.
export function validBusClock(group){
  const r=group?.retiming;
  return r===undefined||!!r&&/^r[0-9a-f]{16}$/.test(r.tag)&&
    Number.isFinite(r.formerMs)&&r.formerMs>0&&Number.isFinite(r.periodMs)&&
    r.periodMs===group.period&&r.periodMs>r.formerMs;
}
export const busDwellMs=9000;
export const turnDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// A path row is [elapsed motion ms, world x, world y, radians, world distance].
// The exact turn samples and the original non-uniform speeds are retained.
export function busPathSample(rows,t){
  if(t<=0)return rows[0];
  if(t>=rows.at(-1)[0])return rows.at(-1);
  let lo=0,hi=rows.length-1;
  while(lo+1<hi){
    const i=(lo+hi)>>1;
    if(rows[i][0]<t)lo=i;else hi=i;
  }
  const a=rows[lo],b=rows[hi],f=(t-a[0])/(b[0]-a[0]);
  return [t,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+turnDelta(a[3],b[3])*f,
    a[4]+(b[4]-a[4])*f];
}

function endpoint(s){
  return {...s,platform:s.street,access:linkWalk([s.street])};
}
function routes(group,siteId){
  if(!validBusClock(group))return [];
  const {calls,stations}=group;
  const from=stations.findIndex(s=>s.siteId===siteId);
  if(from<0)return [];
  const options=[];
  for(const [i,start] of calls.entries()){
    if(start.from!==from)continue;
    const seen=new Set([from]),sections=[];
    let length=0,elapsed=0;
    // A corridor changes route key as it passes each sign. Continue only
    // through physically consecutive legs, stopping before a retraced stop.
    for(let n=0;n<calls.length;n++){
      const c=calls[(i+n)%calls.length];
      if(seen.has(c.to)||n&&sections.at(-1).to!==c.from)break;
      seen.add(c.to);
      sections.push({...c,elapsed});
      elapsed+=busDwellMs+c.travel;
      length+=c.length;
      options.push({siteId,mode:'bus',label:'公交',name:start.name,
        from:stations[from].name,to:stations[c.to].name,service:start.service,
        km:length/pixelsPerKm,travelMs:elapsed-busDwellMs,stops:sections.length,
        offset:start.offset,origin:from,destination:c.to,sections:sections.slice(),
        ...(group.retiming?{retiming:group.retiming}:{})});
    }
  }
  return options;
}

export function busOptions(group,siteId){
  return routes(group,siteId).map(({offset,origin,destination,sections,...rest})=>rest);
}
export function busLeg(group,{siteId,service,to}={}){
  if(!group)return null;
  const matches=routes(group,siteId).filter(o=>o.service===service&&o.to===to);
  if(matches.length!==1)return null;
  const r=matches[0],{stations}=group;
  return {...r,city:group.city,vehicleId:group.vehicleId,period:group.period,
    origin:endpoint(stations[r.origin]),destination:endpoint(stations[r.destination]),
    sections:r.sections.map(c=>({...c,from:stations[c.from].name,to:stations[c.to].name,
      door:stations[c.from].door}))};
}

const deadline=s=>busDwellMs-approachMs-25-Math.ceil(metresBetween(s.platform,s.door)*1000/1.4);
export function busCall(leg,nowMs){
  if(leg?.mode!=='bus'||!motionTime(nowMs)||!(leg.period>0)||!validBusClock(leg))return null;
  const a=deadline(leg.origin),b=deadline(leg.destination);
  if(Math.min(a,b)<=approachMs)return null;
  const cycle=Math.max(0,Math.ceil((nowMs-leg.offset-a)/leg.period));
  const phase=cycle*leg.period+leg.offset,arrival=phase+busDwellMs+leg.travelMs;
  const dockMs=Math.ceil(phase),arriveMs=Math.ceil(arrival);
  if(!motionTime(dockMs)||!motionTime(arriveMs+busDwellMs))return null;
  const runId=leg.service+'/'+dockMs+(leg.retiming?'/'+leg.retiming.tag:'');
  if(!/^[a-zA-Z0-9._:/-]{1,160}$/.test(runId))return null;
  return {vehicleId:leg.vehicleId,runId,phase,cycle,
    dockMs,openMs:dockMs+approachMs,boardUntilMs:Math.floor(phase+a),
    departMs:dockMs+busDwellMs,arriveMs,alightMs:arriveMs+approachMs,
    alightUntilMs:Math.floor(arrival+b),clearMs:arriveMs+busDwellMs};
}

export function busVehicle(leg,run,nowMs){
  if(!run||!motionTime(nowMs)||nowMs<run.dockMs||nowMs>=run.clearMs)return null;
  const elapsed=nowMs-run.phase;
  const arrived=nowMs>=run.arriveMs;
  let prior=0,i=0;
  while(i+1<leg.sections.length&&elapsed>=leg.sections[i+1].elapsed){
    prior+=leg.sections[i].length;i++;
  }
  const c=leg.sections[i],t=elapsed-c.elapsed;
  const [,x,y,heading,distance]=busPathSample(c.rows,t-busDwellMs);
  const stopped=arrived||t<busDwellMs;
  const atStop=arrived?leg.to:stopped?c.from:null;
  const door=arrived?leg.destination.door:stopped?c.door:null;
  const waiting=arrived?nowMs-run.arriveMs:t;
  const doors=stopped?clamp01(Math.min(waiting,busDwellMs-waiting)/approachMs):0;
  const match=s=>door&&atStop===s.name&&metresBetween(s.axisPoint,[x,y])<1e-5&&
    metresBetween(door,s.door)<1e-5&&metresBetween(door,s.street)*metre<44;
  return {runId:run.runId,vehicleId:run.vehicleId,point:[x,y],door,heading,
    grade:'surface',progress:clamp01((prior+distance)/(leg.km*pixelsPerKm)),
    stopped,atStop,doors,service:c.service,nextStop:arrived?null:c.to,
    canBoard:!!(doors===1&&match(leg.origin)&&nowMs>=run.openMs&&nowMs<=run.boardUntilMs),
    canAlight:!!(doors===1&&match(leg.destination)&&nowMs>=run.alightMs&&nowMs<=run.alightUntilMs)};
}
