// Projection of a public helicopter itinerary at one authoritative motion
// timestamp. Only the host decides whether a control is legal or earns credit.
import {routeMetres} from './city2d-map-contract.js';
import {airSite} from './city2d-rebuild-air-sites.js';
import {rotorPlan,padBelow} from './city2d-rebuild-air-space.js';
import {walkStages,walkAt,duration,airGap} from './city2d-rebuild-air-geometry.js';
import {parkedRotor,rotorMotion,rotorAt,touchedDown} from './city2d-rebuild-air-flight.js';

const startMs=6200,stopMs=5400;
const check=q=>{if(!q)throw Error('invalid helicopter itinerary')};
export function tripAccess(site,from){
  const stages=walkStages(site);
  const distanceM=airGap(from,site.point);
  check(distanceM<=1.5);
  if(distanceM)stages.unshift({
    kind:'door',points:[from,site.point],fromM:site.groundM,toM:site.groundM,
    distanceM,durationMs:Math.ceil(distanceM*1000/1.4)
  });
  return stages;
}
function cabinPath(site,reverse){
  const points=[...site.boarding,site.center];
  if(reverse)points.reverse();
  const distanceM=routeMetres(points);
  return [{kind:reverse?'alight':'board',points,fromM:site.topM,toM:site.topM,
    distanceM,durationMs:Math.ceil(distanceM*1000/1.4)}];
}

export function projectRotor(trip,nowMs){
  const {stage,at,from,to,siteId,purpose,secured=false}=trip;
  const site=airSite(siteId);
  check(site&&Number.isFinite(at)&&at>=0&&Number.isFinite(nowMs)&&nowMs>=at);
  const t=nowMs-at;
  const origin={kind:'helicopter',stage,phase:stage,from,to,siteId,purpose,secured,remainingMs:0,
    point:site.holding,elevationM:site.topM,heading:site.heading,altitudeM:site.deckM,speedMps:0};
  const aircraft={...parkedRotor(site),rpm:0,door:false};
  const walking=(stages,last)=>{
    const p=walkAt(stages,t),arrived=t>=duration(stages);
    return {...origin,...p,altitudeM:p.elevationM-site.groundM,stage:arrived?last:stage,
      phase:arrived?last:p.phase,speedMps:arrived||p.phase==='lift'?0:1.4};
  };
  if(stage==='entry'||stage==='exit'){
    const p=stage==='entry'?walking(tripAccess(site,trip.access),'desk'):walking(walkStages(site,true),'outside');
    return p.altitudeM>=site.deckM-1e-7?{...p,aircraft}:p;
  }
  if(stage==='board'||stage==='alight'){
    const p=walking(cabinPath(site,stage==='alight'),stage==='board'?'cabin':'review');
    aircraft.door=!!p.remainingMs;
    return {...p,aircraft,aboard:p.stage==='cabin'};
  }
  if(stage==='desk'||stage==='brief'||stage==='review')return {...origin,aircraft};
  if(stage==='flight'){
    const plan=rotorPlan(from,to),motion=rotorMotion(plan,trip.origin,trip.command);
    check(plan&&motion);
    const k=rotorAt(motion,t),deck=k.complete?touchedDown(plan,k):null;
    const base=deck??padBelow(plan,k.point);
    return {...origin,...k,aircraft:{...k,rpm:1,door:false},aboard:true,
      stage:deck?'touchdown':stage,phase:deck?'touchdown':k.phase,
      siteId:deck?.id??siteId,above:base?.id??null,levelM:plan.levelM,
      altitudeM:base?k.elevationM-base.groundM:null,
      deckM:base?k.elevationM-base.topM:null,command:trip.command,
      distanceLeftM:airGap(k.point,plan.to.center)};
  }
  const cabin={...origin,point:site.center,aircraft,aboard:true};
  if(stage==='cabin')return cabin;
  check(stage==='start'||stage==='stop');
  const starting=stage==='start',delay=starting?startMs:stopMs;
  const f=Math.min(1,t/delay);
  aircraft.rpm=starting?f:1-f;
  if(f===1){
    const next=starting?'ready':'parked';
    return {...cabin,stage:next,phase:next};
  }
  return {...cabin,remainingMs:delay-t};
}
