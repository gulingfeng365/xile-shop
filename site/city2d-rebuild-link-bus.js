// The dispatcher owns every section, vehicle, stop and phase. This sampler
// follows one vehicle through adjacent sections without creating extra trips.
import {pixelsPerKm,metre} from './city2d-grid.js';
import {catalog,extended} from './city2d-catalog.js';
import {clamp01,linkWalk,metresBetween,motionTime} from './city2d-rebuild-link-motion.js';

const approachMs=350;
export const busDwellMs=9000;
const fleets=new Map(extended.flatMap(([, , , ,id,seats])=>{
  if(!['v-city','v-access','v-port','v-taxibus'].includes(id))return [];
  const {model,name}=catalog[id];
  return [[id,Object.freeze({id,name,capacity:seats,length:model[0]*2,width:model[1]*2,height:model[3]})]];
}));
export const busFleet=id=>fleets.get(id??'v-city');
export const clockTag=group=>group.dispatchTag??group.retiming?.tag;
export const busSource=siteId=>siteId.startsWith('rural:')?'rural':
  siteId.startsWith('silver-right:')?'silver':'regional';

// Revised dispatches and smaller fleets have separate ticket namespaces
// even at a coincident time. The published dispatcher gives each physical
// vehicle one slot on the shared clock, never a second destination choice.
export function validBusClock(group){
  if(!group||!Number.isFinite(group.period)||group.period<=busDwellMs||!busFleet(group.fleet))return false;
  const {retiming:r,dispatchTag:tag,vehicles:ids}=group;
  if(tag!==undefined&&(!/^d[0-9a-f]{16}$/.test(tag)||r!==undefined))return false;
  if(ids!==undefined&&(!Array.isArray(ids)||!ids.length||ids[0]!==group.vehicleId||
    ids.some(v=>typeof v!=='string'||!v||v.length>160)||new Set(ids).size!==ids.length||
    group.period/ids.length<=busDwellMs+100||ids.length>1&&!tag))return false;
  if((group.fleet??'v-city')!=='v-city'&&!tag)return false;
  if(group.shortTurn!==undefined){
    const u=group.shortTurn;
    if(!u||!tag||ids!==undefined||(group.fleet??'v-city')!=='v-city'||
      ![u.first,u.end,u.total].every(Number.isSafeInteger)||u.first<0||u.end>u.total||
      u.end<=u.first||u.end-u.first>=u.total||!(u.formerMs>busDwellMs)||!Number.isFinite(u.formerMs)||
      typeof u.origin!=='string'||!u.origin||typeof u.terminal!=='string'||!u.terminal||u.origin===u.terminal)return false;
    if(group.calls&&(group.calls.length!==2*(u.end-u.first)||group.stations?.length!==1+u.end-u.first||
      group.stations[0]?.name!==u.origin||group.stations.at(-1)?.name!==u.terminal))return false;
  }
  return r===undefined||!!r&&/^r[0-9a-f]{16}$/.test(r.tag)&&
    Number.isFinite(r.formerMs)&&r.formerMs>0&&Number.isFinite(r.periodMs)&&
    r.periodMs===group.period&&r.periodMs>r.formerMs;
}

export function busStationService(group,index){
  const station=group.stations[index],source=busSource(station.siteId);
  const first=group.calls.find(c=>c.from===index);
  return {source,service:first.service,routeName:first.name+(group.shortTurn?' · 区间':''),originalTrial:source==='silver'&&group.key==='silver-bus:01',
    fleet:group.fleet??'v-city',headwayMs:Math.ceil(group.period/(group.vehicles?.length??1))};
}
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
  const fleet=busFleet(group.fleet),source=busSource(siteId);
  const from=stations.findIndex(s=>s.siteId===siteId);
  if(from<0)return [];
  const options=[];
  for(const [i,start] of calls.entries()){
    if(start.from!==from)continue;
    const seen=new Set([stations[from].name]),sections=[];
    let length=0,elapsed=0;
    // A corridor changes route key as it passes each sign. Continue only
    // through physically consecutive legs, stopping before a retraced stop.
    for(let n=0;n<calls.length;n++){
      const c=calls[(i+n)%calls.length];
      if(seen.has(stations[c.to].name)||n&&sections.at(-1).to!==c.from)break;
      seen.add(stations[c.to].name);
      sections.push({...c,elapsed});
      elapsed+=busDwellMs+c.travel;
      length+=c.length;
      options.push({siteId,mode:'bus',label:source==='rural'?'乡村小巴':'公交',name:start.name,
        source,fleet:fleet.id,capacity:fleet.capacity,
        headwayMs:Math.ceil(group.period/(group.vehicles?.length??1)),
        ...(group.dispatchTag?{dispatchTag:group.dispatchTag}:{}),
        ...(group.shortTurn?{shortTurn:group.shortTurn}:{}),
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
  // Include the whole working, including its return. Rounding the fare
  // distance of each ticket or adding only boarded sections loses mileage.
  const runMetres=Math.round(group.calls.reduce((sum,c)=>sum+c.length,0)/metre);
  return {...r,city:group.city,vehicleId:group.vehicleId,period:group.period,
    duty:{key:group.key,runMetres},
    ...(group.vehicles?{vehicles:group.vehicles}:{}),
    origin:endpoint(stations[r.origin]),destination:endpoint(stations[r.destination]),
    sections:r.sections.map(c=>({...c,from:stations[c.from].name,to:stations[c.to].name,
      door:stations[c.from].door}))};
}

const deadline=s=>busDwellMs-approachMs-25-Math.ceil(metresBetween(s.platform,s.door)*1000/1.4);
export function busCall(leg,nowMs){
  if(leg?.mode!=='bus'||!motionTime(nowMs)||!(leg.period>0)||!validBusClock(leg))return null;
  const a=deadline(leg.origin),b=deadline(leg.destination);
  if(Math.min(a,b)<=approachMs)return null;
  const count=leg.vehicles?.length??1,headway=leg.period/count;
  // Use the actual sampled phase to settle the final millisecond, including
  // a fractional cycle at a non-first stop. The slot is stable through an
  // interlined leg and passengers cannot select or duplicate it.
  // Other slots can already be upstream at clock zero. The first legal
  // stop is its first nonnegative dock time, even when this circuit began
  // before zero. Preserve every original nonnegative slot and ticket ID.
  const slotAt=n=>n-count*Math.floor(n/count);
  const phaseAt=n=>Math.floor(n/count)*leg.period+slotAt(n)*headway+leg.offset;
  let index=Math.ceil((nowMs-leg.offset-a)/headway)||0;
  if(nowMs>Math.floor(phaseAt(index)+a))index++;
  if(nowMs<=Math.floor(phaseAt(index-1)+a))index--;
  if(Math.ceil(phaseAt(index))<0)index++;
  const slot=slotAt(index),cycle=Math.floor(index/count);
  const phase=phaseAt(index),arrival=phase+busDwellMs+leg.travelMs;
  const dockMs=Math.ceil(phase),arriveMs=Math.ceil(arrival);
  if(!motionTime(dockMs)||!motionTime(arriveMs+busDwellMs))return null;
  const tag=clockTag(leg),runId=leg.service+'/'+dockMs+(tag?'/'+tag:'');
  if(!/^[a-zA-Z0-9._:/-]{1,160}$/.test(runId))return null;
  return {vehicleId:leg.vehicles?.[slot]??leg.vehicleId,runId,phase,cycle,...(count>1?{slot}:{}),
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
  return {runId:run.runId,vehicleId:run.vehicleId,fleet:leg.fleet,point:[x,y],door,heading,
    grade:'surface',progress:clamp01((prior+distance)/(leg.km*pixelsPerKm)),
    stopped,atStop,doors,service:c.service,nextStop:arrived?null:c.to,
    canBoard:!!(doors===1&&match(leg.origin)&&nowMs>=run.openMs&&nowMs<=run.boardUntilMs),
    canAlight:!!(doors===1&&match(leg.destination)&&nowMs>=run.alightMs&&nowMs<=run.alightUntilMs)};
}
