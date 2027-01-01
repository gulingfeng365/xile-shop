// Public scheduled itineraries, with no wallet, reservation or move. Each
// interchange leaves through one verified entrance and re-enters at the
// identical street footpoint. A later ride always gets its own visit, price,
// boarding decision, occupancy and receipt from the existing owner.
import {railCall,railLeg,railOptions,railSites,railVehicle} from '../../../../site/city2d-rebuild-link-rail.js';
import {stationEntry} from '../../../../site/city2d-rebuild-link-visit.js';
import {linkWalk,motionTime,metresBetween,samePoint,isLinkPoint} from '../../../../site/city2d-rebuild-link-motion.js';

const sites=new Map(railSites.map(s=>[s.siteId,s]));
const targets=new Map(railSites.map(s=>[s.name,s]));
const cost=(a,b)=>a.streetMs-b.streetMs||a.legs.length-b.legs.length||a.metres-b.metres;

function movement(leg,at,point){
  const entry=stationEntry(leg,{start:point??leg.origin.street});
  const readyMs=at+entry.durationMs;
  const run=railCall(leg,readyMs);
  if(!run)return null;
  const boardMs=Math.max(readyMs,run.openMs);
  const {alightMs,departMs,arriveMs}=run;
  if(!railVehicle(leg,run,boardMs)?.canBoard||!railVehicle(leg,run,alightMs)?.canAlight)return null;
  const board=linkWalk([leg.origin.platform,leg.origin.door]);
  const alight=linkWalk([leg.destination.door,leg.destination.platform]);
  const exit=leg.destination.access;
  const exitMs=alightMs+alight.durationMs,streetMs=exitMs+exit.durationMs;
  const afterBoard=boardMs+board.durationMs;
  if(!motionTime(streetMs)||afterBoard>departMs)return null;
  const moving=[board,alight,entry,exit];
  const walkMs=moving.reduce((n,w)=>n+w.durationMs,0);
  const walkM=moving.reduce((n,w)=>n+w.distanceM,0);
  const waitMs=boardMs-readyMs,doorMs=departMs-afterBoard+alightMs-arriveMs;
  const {mode,service,from,to,siteId,km}=leg;
  return {mode,service,from,to,siteId,destinationId:leg.destination.siteId,km,entryMs:at,
    readyMs,boardMs,departMs,arriveMs,alightMs,exitMs,streetMs,walkM,walkMs,waitMs,doorMs};
}

export function railConnection({original,siteId,to,nowMs,point}){
  const source=sites.get(siteId),end=targets.get(to);
  if(!source||!end||source===end||!motionTime(nowMs)||point!=null&&!isLinkPoint(point))return null;
  // Boarding cutoffs never move a later traveller onto an earlier train.
  // Earliest street arrival therefore dominates all later labels at a stop.
  const pending=new Map([[siteId,{siteId,streetMs:nowMs,metres:0,legs:[],point}]]);
  const done=new Set();
  while(pending.size){
    const a=Array.from(pending.values()).sort(cost)[0];
    pending.delete(a.siteId);
    if(a.siteId===end.siteId){
      const {streetMs,metres,legs}=a;
      const total=k=>legs.reduce((n,l)=>n+l[k],0);
      return {siteId,from:source.name,to,departureMs:nowMs,streetMs,durationMs:streetMs-nowMs,
        metres,transfers:legs.length-1,walkM:total('walkM'),walkMs:total('walkMs'),
        waitMs:total('waitMs'),doorMs:total('doorMs'),legs};
    }
    done.add(a.siteId);
    for(const o of railOptions(a.siteId)){
      const next=targets.get(o.to)?.siteId;
      if(!next||done.has(next))continue;
      // Check the actual old gate, structural alignment and stop geometry,
      // without loading every district shard into a single actor request.
      // Signed curb checks are repeated at each selected boarding visit.
      const l=railLeg(original,o);
      if(!l||l.destination.siteId!==next||
        (a.legs.length?!samePoint(a.point,l.origin.street):a.point&&metresBetween(a.point,l.origin.street)>1.5))continue;
      const m=movement(l,a.streetMs,a.point);
      if(!m)continue;
      const b={siteId:next,point:l.destination.street,streetMs:m.streetMs,
        metres:a.metres+Math.round(1000*l.km),legs:[...a.legs,m]};
      const prev=pending.get(next);
      if(!prev||cost(b,prev)<0)pending.set(next,b);
    }
  }
  return null;
}

// A hint owns no position, travel right or future vehicle. Never allow it
// to block an already boarded passenger when a timetable or a gate changes.
export function railHint(siteId,to){
  const s=sites.get(siteId),t=targets.get(to);
  return s&&t&&s!==t?{siteId,from:s.name,to:t.name}:null;
}
