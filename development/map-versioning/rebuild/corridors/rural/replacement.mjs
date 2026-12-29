// A conversion is a pair of direct, opposite services. The signed map
// retains both old street markers. A record here alone cannot retire a
// line, allocate seats or create a ticket. Durations are transport ms.
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';

const dwell=9000,open=350,guard=25;
const metres=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/24;
const walkMs=m=>Math.ceil(1000*m/1.4);
const leg=(a,b)=>walkMs(metres(a,b));
const add=(rows,f)=>rows.reduce((n,v)=>n+f(v),0);
const check=ok=>{if(!ok)throw Error('incomplete rural replacement')};

export function ruralLines(group){
  const names=new Set(group.stations.map(s=>s.anchorId)),lines=[];
  for(const key of names){
    if(!key.startsWith('xlr-')||!key.endsWith('-from'))continue;
    const id=key.slice(0,-5);
    check(names.has(id+'-to'));
    lines.push(id);
  }
  check(!lines.length||lines.length*2===group.stations.length);
  return lines.sort();
}
function stop(s){
  const {anchorId,anchor,approach,street,siteId,name}=s;
  const walkM=metres(anchor,approach)+metres(approach,street);
  return {anchorId,anchor,approach,street,siteId,name,walkM,
    walkMs:leg(anchor,approach)+leg(approach,street),doorMs:leg(street,s.door)};
}
function direction(c,a,b,headwayMs,slots){
  // Match the physical bus boarding window. An arrival a single ms after
  // the boarding cutoff is the longest possible wait without a full bus.
  const deadline=dwell-open-guard-a.doorMs;
  check(deadline>open&&Number.isFinite(headwayMs)&&headwayMs>dwell);
  // An odd cycle split between two vehicles has a half-ms headway.
  // Keep that exact rate for capacity and mean time, but match busCall's
  // floor on the missed cutoff and ceil on the next door opening.
  let worstGap=Math.ceil(headwayMs);
  for(let i=0;i<slots&&!Number.isInteger(headwayMs);i++){
    const gap=Math.ceil(c.offset+(i+1)*headwayMs)-Math.floor(c.offset+i*headwayMs);
    worstGap=Math.max(worstGap,gap);
  }
  const walkM=a.walkM+b.walkM,accessMs=a.walkMs+b.walkMs;
  const doorWalkM=metres(a.street,a.door)+metres(b.street,b.door);
  const fixed=accessMs+dwell-deadline+c.travel+open+b.doorMs;
  return {siteId:a.siteId,service:c.service,to:b.name,entryId:a.anchorId,exitId:b.anchorId,
    routeName:c.name,offsetMs:c.offset,travelMs:c.travel,lengthM:c.length/24,
    fromWalkMs:a.walkMs,toWalkMs:b.walkMs,walkM,accessMs,doorWalkM,doorMs:a.doorMs+b.doorMs,
    worstWaitMs:worstGap-1+open-deadline,meanMs:fixed+(headwayMs-1)/2,worstMs:Math.ceil(fixed+worstGap-1)};
}
function pair(group,id,headwayMs){
  const {calls,stations}=group;
  const indices=['-from','-to'].map(end=>stations.findIndex(s=>s.anchorId===id+end));
  check(!indices.includes(-1));
  const stops=indices.map(k=>({...stations[k],...stop(stations[k])}));
  const legs=indices.map((from,i)=>{
    const suitable=calls.filter(c=>c.from===from&&c.to===indices[1-i]);
    check(suitable.length===1);
    return direction(suitable[0],stops[i],stops[1-i],headwayMs,group.vehicles.length);
  });
  return {legs,stops:indices.map(k=>stop(stations[k])),directM:add(legs,l=>l.lengthM)};
}

export function ruralReplacements(group){
  const {key,city,district,fleet,dispatchTag,calls,vehicles,period}=group;
  const headwayMs=period/vehicles.length,model=ruralModel(fleet);
  const ids=ruralLines(group),pairs=ids.map(id=>pair(group,id,headwayMs));
  const cycleM=add(calls,c=>c.length)/24,covered=add(pairs,p=>p.directM);
  const sharedM=Math.max(0,cycleM-covered);
  check(covered<=cycleM+1e-4);
  const vehicleKmPerMotionHour=cycleM*3600/headwayMs;
  const vehiclePrice=model.price,groupPrice=vehiclePrice*vehicles.length;
  return ids.map((lineId,i)=>{
    const {legs,stops,directM}=pairs[i],allocationShare=directM/covered;
    const cost={cycleM,sharedM,directM,allocatedM:cycleM*allocationShare,allocationShare,
      vehicles:vehicles.length,vehicleIds:vehicles,vehiclePrice,groupPrice,allocatedPrice:groupPrice*allocationShare,
      seats:model.seats,seatsPerDirectionPerMotionHour:model.seats*3_600_000/headwayMs,
      movingMs:period-calls.length*dwell,dwellMs:calls.length*dwell,vehicleKmPerMotionHour,
      allocatedVehicleKmPerMotionHour:vehicleKmPerMotionHour*allocationShare,
      emptyCycleM:0,depotTransferM:null,maintenanceM:null};
    return {lineId,district,city,key,fleet,headwayMs,period,dispatchTag,stops,legs,cost};
  });
}
