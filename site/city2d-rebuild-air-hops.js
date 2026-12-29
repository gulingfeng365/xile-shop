// Route advice only. The existing owner checks the actor, origin and
// destination roof anew for each individually requested training leg.
import {airSite} from './city2d-rebuild-air-sites.js';
import {immutable} from './city2d-rebuild-air-geometry.js';
import {reachableSites,rotorPlan,compass} from './city2d-rebuild-air-space.js';
import {parkedRotor,rotorMotion,touchedDown} from './city2d-rebuild-air-flight.js';
import {projectRotor} from './city2d-rebuild-air-trip.js';

const links=new WeakMap();
function outgoing(site){
  if(!links.has(site))links.set(site,reachableSites(site.id));
  return links.get(site);
}

// Estimate from the same physical phases used by the player. Instructor
// guidance is a timing reference only. No command is applied to a trip.
function estimate(from,to){
  const plan=rotorPlan(from.id,to.id);
  if(!plan||plan.local)return null;
  let pose=parkedRotor(from),flightMs=0;
  for(const id of ['lift','navigate','land']){
    const motion=rotorMotion(plan,pose,id);
    if(!motion)return null;
    pose=motion.finish;
    flightMs+=motion.durationMs;
  }
  if(touchedDown(plan,pose)!==to)return null;
  const duration=(site,stage)=>projectRotor({from:from.id,to:to.id,siteId:site.id,
    at:0,stage,purpose:'practice'},0).remainingMs;
  const outMs=duration(from,'board')+duration(from,'start');
  const inMs=duration(to,'stop')+duration(to,'alight');
  return {from,to,heading:compass(plan.heading),levelM:plan.levelM,distanceM:plan.lengthM,
    flightMs,durationMs:flightMs+outMs+inMs};
}

// Breadth first by number of stops. Finish relaxing an entire layer
// before expanding the next one, so the shortest of all equal-stop
// alternatives wins independently of which predecessor was seen first.
export function rotorGuide(from,firstSiteIds=null){
  const origin=airSite(from);
  if(!origin||firstSiteIds!==null&&!Array.isArray(firstSiteIds))return null;
  const first=firstSiteIds&&new Set(firstSiteIds);
  const root={site:origin,distanceM:0,hops:0};
  const reached=new Map([[origin,root]]);
  let frontier=[root];
  while(frontier.length){
    const next=[];
    for(const row of frontier){
      const hops=row.hops+1;
      for(const link of outgoing(row.site)){
        const site=link.site;
        if(row===root&&first&&!first.has(site.id))continue;
        const distanceM=row.distanceM+link.distanceM;
        const old=reached.get(site);
        if(old){
          if(old.hops===hops&&distanceM<old.distanceM){
            old.distanceM=distanceM;old.prior=row;
          }
        }else{
          const item={site,hops,distanceM,prior:row};
          reached.set(site,item);next.push(item);
        }
      }
    }
    frontier=next;
  }
  function summary(to){
    const row=reached.get(airSite(to));
    return row&&row!==root?{hops:row.hops,distanceM:row.distanceM}:null;
  }
  function path(to){
    const end=reached.get(airSite(to));
    if(!end||end===root)return null;
    let durationMs=0,flightMs=0;
    const legs=[];
    for(let row=end;row!==root;row=row.prior){
      const leg=estimate(row.prior.site,row.site);
      if(!leg)return null;
      legs.push(leg);
      durationMs+=leg.durationMs;flightMs+=leg.flightMs;
    }
    legs.reverse();
    return immutable({from:origin,to:end.site,distanceM:end.distanceM,durationMs,flightMs,legs});
  }
  return Object.freeze({origin,targets:reached.size-1,summary,path});
}
