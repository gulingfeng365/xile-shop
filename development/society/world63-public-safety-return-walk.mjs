// Server-side observations for the original on-duty player. No route is
// simulated or written to the player. Path finding only checks that two
// already observed samples could be connected on the existing map.
import {address} from '../../site/city2d-jobs.js';
import {blocker} from '../../site/city2d-geometry.js';
import {walkingConnectionDistance} from '../../site/city2d-traffic-clock.js';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';

const natural = n => Number.isSafeInteger(n) && n>=0;
const point = p => [p?.x,p?.y].every(Number.isSafeInteger);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const position = ([x,y]) => ({x,y});
const near = (a,b) => distance(a,b)<29;
const street = 'street';
const fresh = 5000;
const speed = 0.116; // max outdoor sprint is 444 * 80/315 units/s, plus sampling tolerance
const precincts = new Map();

export function policeStation(city) {
  if (!natural(city) || city>=63) return null;
  if (precincts.has(city)) return precincts.get(city);
  const map=pilotSceneMap(), id=address(city,1).id, site=workplaceSpace(map,id,1);
  if (site?.city!==city || site.sector!==1 || site.room!==id+':1' || site.floor!==1) return null;
  const station=Object.freeze({id,room:site.room,city,door:Object.freeze(position(site.entrance.position)),
    landing:Object.freeze(position(site.landing))});
  precincts.set(city,station);
  return station;
}

// Match the foreground player's walkable() test. In the existing city
// router the road classification is a routing cost, not a solid wall.
// The private NPC pilot uses a stricter lane policy that cannot be applied
// to the player walking around a bus sign on this station's frontage.
function walkable(room,x,y,station) {
  const map=pilotSceneMap();
  if ((room!==street && room!==station.room) || blocker(room,x,y,map,true)) return false;
  if (room!==street) return true;
  const tile=map.at(x,y);
  return tile && (tile.key===0 ? 0 : tile.place?.area?.city??tile.place?.city??tile.urbanCity)===station.city;
}
// The original client sends Math.round(x/y). Right beside a planter a
// legal foot at edge + 0.1 rounds to the closed metal boundary. For a
// street segment only, test whether the *same* rounded cell contains a
// walkable point. Never store a substitute position, enter a building,
// or certify a door from this boundary tolerance.
function streetSample(p,s) {
  if (!point(p)) return null;
  if (walkable(p.room,p.x,p.y,s)) return p;
  if (p.room!==street || blocker(street,p.x,p.y,pilotSceneMap(),true)!=='metal') return null;
  for (const [dx,dy] of [[0.49,0],[-0.49,0],[0,0.49],[0,-0.49]]) {
    const x=p.x+dx,y=p.y+dy;
    if (walkable(street,x,y,s)) return {x,y};
  }
  return null;
}
function atDoor(s,p) {
  if (!near(s.door,p) || !walkable(street,p.x,p.y,s)) return false;
  // Match city2d.near: the selected station has to be the nearest entrance.
  const stops=pilotSceneMap().at(p.x,p.y)?.stops;
  if (!stops?.[s.id]) return false;
  let best=29,chosen;
  for (const [id,stop] of Object.entries(stops)) {
    const gap=distance(p,position(stop));
    if (gap<best) {best=gap;chosen=id;}
  }
  return chosen===s.id;
}
export function motionClock(c) {
  return c?.protocol===dualPhaseV1 && !c.paused && [c.motionMs,c.revision,c.worldMs].every(natural);
}
export function sameDispatch(r,v) {
  return r && v && v.number===r.number && v.resolvedAt===r.resolvedAt && v.revision===r.revision &&
    v.start===r.motionMs;
}
export function onReturnStreet(r,p) {
  const station=policeStation(r.city);
  return station && p.room===street && streetSample(p,station) &&
    distance(p,r)+distance(p,station.door)<=distance(r,station.door)*1.6+1680;
}
function trace(r,last,spot,clock,seen,previousSeen) {
  if (!motionClock(clock) || !natural(seen) || !point(r) || !natural(r.number) || r.number===0 ||
      clock.revision!==r.revision || clock.worldMs<r.resolvedAt || clock.worldMs>r.until ||
      clock.motionMs<r.motionMs || spot.vehicle || !point(spot)) return null;
  const station=policeStation(r.city);
  const end=station && streetSample(spot,station);
  if (!end) return null;
  const prior=sameDispatch(r,last) ? last : null;
  const base=prior ?? {room:street,x:r.x,y:r.y,worldMs:r.resolvedAt,motionMs:r.motionMs,samples:0,units:0};
  const dt=clock.motionMs-base.motionMs, gap=distance(base,spot);
  if (!natural(dt) || !natural(base.worldMs) || base.worldMs>clock.worldMs ||
      !natural(base.samples) || !natural(base.units) || (prior && seen<prior.seen)) return null;
  const next={number:r.number,resolvedAt:r.resolvedAt,start:r.motionMs,revision:r.revision,
    room:spot.room,x:spot.x,y:spot.y,seen,motionMs:clock.motionMs,worldMs:clock.worldMs,
    samples:base.samples,units:base.units};
  // A reconnect may resume exactly at the same point. A missing interval
  // cannot be converted into distance or used to cross the station door.
  if (base.room===spot.room && !gap) return prior ? {...prior,...next} : next;
  if (!dt || dt>fresh || (prior && (!previousSeen || previousSeen!==prior.seen || seen-prior.seen>fresh))) return null;
  if (base.room!==spot.room) {
    if (base.room!==street || !prior?.atDoor || spot.room!==station.room || !near(spot,station.landing) ||
        !atDoor(station,base) || base.samples<2 || base.units<18 || base.motionMs-r.motionMs<160 ||
        base.units>(base.motionMs-r.motionMs)*speed+4) return null;
    return {...next,enteredAt:clock.worldMs,streetMs:base.motionMs-r.motionMs};
  }
  const outside=spot.room===street;
  if (outside ? !onReturnStreet(r,spot) : !base.enteredAt) return null;
  const max=(outside ? speed : 0.18)*dt+4;
  if (gap>max || gap>(outside ? 180 : 260)) return null;
  // A sparse sample can turn around furniture. Check the original
  // collision-aware route within the time budget, never credit a detour
  // as actually walked and never advance to any computed waypoint.
  const start=streetSample(base,station);
  if (!start) return null;
  const segment=walkingConnectionDistance(start,end,{width:outside ? pilotSceneMap().w : 840,maxNodes:600,
    walkable:(x,y)=>walkable(spot.room,x,y,station)});
  if (!Number.isFinite(segment) || segment>max || segment>gap*1.8+24) return null;
  if (!outside) return {...next,enteredAt:base.enteredAt,streetMs:base.streetMs};
  const credit=Math.min(gap,distance(start,end));
  if (credit>=2) {
    next.samples++;
    next.units+=Math.floor(credit);
  }
  if (next.units>(clock.motionMs-r.motionMs)*speed+4) return null;
  if (atDoor(station,spot)) next.atDoor=true;
  return next;
}

// These two JSON values come from the server's own data rows. An absent
// or unsupported map sample must not break the ordinary presence endpoint.
export function observePoliceReturn(row,spot,clock,stamp) {
  if (!row?.policeReturn || !clock) return null;
  try {
    return trace(JSON.parse(row.policeReturn),JSON.parse(row.policeTrace||'null'),spot,clock,stamp,row.seen);
  } catch {return null;}
}
