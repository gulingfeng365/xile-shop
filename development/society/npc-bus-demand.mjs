// Local read-only commute survey. It never changes an NPC's mode, publishes
// a line, books a seat, or writes to a world database.
import {identity,locate,routinePhase} from '../../site/city2d-routine.js';
const hour=3600000,fiveMinutes=300000;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const win={morning:[5,11,0,1],evening:[16,23.5,6,7]};
function begin(actor,start,end,stage){
 for(let hi=start;hi<=end;hi+=fiveMinutes){
  if(routinePhase(actor,hi).index!==stage)continue;
  if(hi===start)return null; // this leg began outside the requested window
  let lo=hi-fiveMinutes;
  while(hi-lo>1){
   const mid=Math.floor((hi+lo)/2);
   if(routinePhase(actor,mid).index===stage)hi=mid;else lo=mid;
  }
  return hi
 }
 return null
}
export function existingCommuteDemandLeg(map,companies,index,midnight,period){
 const actor=identity('civic-'+index),hours=win[period];
 if(!actor||!hours||!Number.isSafeInteger(midnight)||midnight<0)return null;
 const f=companies[actor.firm],n=f?.crew?.[actor.slot];
 if(f?.open!==true||f.sealed||f.sites?.length||n?.id!==actor.id||n?.index!==index||n.detained||n.resting)return null;
 const [first,last,stage,arrival]=hours;
 const at=begin(actor,midnight+first*hour,midnight+last*hour,stage);
 if(at===null||(n.coverStart!=null&&at>=n.coverStart&&at<n.coverUntil*14400000))return null;
 // Real already-projected endpoints, not a residential/ownership record.
 // In the evening use the actual planned last stop, not reverse morning
 // coordinates: some people shop, visit, or are already at home.
 const start=locate(map,actor,at-1,companies);
 const arrivalAt=begin(actor,at,at+3*hour,arrival);
 const end=arrivalAt===null?null:locate(map,actor,arrivalAt,companies);
 if(!point(start?.door)||!point(end?.door)||start.room==='street'||end.room==='street'||
    start.room===end.room||!map.venues.get(start.room.split(':')[0])||!map.venues.get(end.room.split(':')[0]))return null;
 return {period,at,city:actor.city,from:start.door,to:end.door}
}
export function screenExistingCurbDemand({leg,route,operating=false,walk,departure,rate,maxAccess=3600}={}){
 const fail=reason=>({ok:false,reason});
 if(operating!==true||!route?.key||route.stations?.length!==2||route.legs?.length!==2||
    route.legs.some(p=>!(p.travel>0&&Number.isFinite(p.travel))))return fail('unverified-service');
 if(!leg||!point(leg.from)||!point(leg.to)||!Number.isFinite(rate)||rate<=0||
    !Number.isFinite(maxAccess)||maxAccess<=0||typeof walk!=='function')return fail('unverified-commute');
 const stations=route.stations.map(s=>[s.footX,s.footY]);
 if(!stations.every(point)||route.stations.some(s=>typeof s.name!=='string'||!s.name||
    !point([s.doorX,s.doorY])||distance([s.doorX,s.doorY],[s.footX,s.footY])>=44))return fail('unverified-curb');
 const sides=stations.flatMap((a,i)=>{
  const b=stations[1-i];
  return distance(a,leg.from)<=maxAccess&&distance(b,leg.to)<=maxAccess?[i]:[]
 });
 if(!sides.length)return fail('outside-catchment');
 const direct=walk(leg.from,leg.to);
 if(!Number.isFinite(direct)||direct<=0)return fail('unverified-direct-walk');
 const toWallMs=units=>units*1000/(32*rate); // compare equal walking pace, not legacy animation
 let best=null,reason='unverified-connector';
 for(const i of sides){
  const access=walk(leg.from,stations[i]),egress=walk(stations[1-i],leg.to);
  if(![access,egress].every(n=>Number.isFinite(n)&&n>=0&&n<=maxAccess))continue;
  const ready=toWallMs(access),duration=route.legs[i].travel+ready+toWallMs(egress),baseline=toWallMs(direct);
  if(duration>=baseline){reason='walking-at-least-as-fast';continue}
  // Timing must be supplied by the existing physical schedule adapter for
  // the same clock snapshot; world calendar milliseconds are not phases.
  const wait=departure?.({route:route.key,from:route.stations[i].name,readyAfterMs:ready});
  if(!Number.isFinite(wait)||wait<0){reason='unverified-departure';continue}
  const busMs=duration+wait;
  if(busMs>=baseline){reason='walking-at-least-as-fast';continue}
  if(!best||busMs<best.busMs)best={ok:true,route:route.key,from:route.stations[i].name,
   to:route.stations[1-i].name,waitMs:wait,busMs,walkMs:baseline};
 }
 return best??fail(reason)
}
