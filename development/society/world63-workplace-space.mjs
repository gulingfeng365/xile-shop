// Read-only spatial input for the shared duty and service owners. No roster,
// world clock, movement loop or second source of authority lives here.
import {national, blockKey, blockCoords, coreX, coreY} from '../../site/city2d-grid.js';
import {address, industries, counters, frontage, towns, jobAt} from '../../site/city2d-jobs.js';
import {post} from '../../site/city2d-service.js';
import {schools} from '../../site/city2d-schools.js';
import {width, originY, services} from '../../site/city2d-region.js';
import {byDoor} from '../../site/city2d-development.js';
import {sunnyMallFloor, sunnyShowcase} from '../../site/city2d-enterprise.js';
import {seat} from '../../site/city2d-lesson.js';
import {stacks, libraryTable} from '../../site/city2d-reading.js';
import {counters as marketStands} from '../../site/city2d-market.js';
import {streetStops, southFronts, blocker} from '../../site/city2d-geometry.js';
import {streetEntry,workplaceDoorApproach} from './world63-workplace-door.mjs';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {occupiedLanding, pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {occupationRole} from './world63-occupation-roster.mjs';
import {civicWorksite,readDutySceneMember} from './world63-occupation-duty-scene.mjs';
import {pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {workplaceLayout} from './world63-workplace-layout.mjs';

const cityIndex = n => Number.isSafeInteger(n) && n >= 0 && n < towns.length;
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const schoolIndex = new Map(schools.map(s => [s.id,s]));
const co = 'world63-workplace-v1';
const allowedUses = new Set(['retail','office','civic','education','healthcare']);
const tileCity = tile => tile.place?.area?.city ?? tile.place?.city ?? tile.urbanCity;

// Resolve from the map recipe and *then* read that tile. venues alone is a
// mutable render cache. It can be empty on a cold start or stale after a rebuild.
function resolve(map, id) {
  if (!national || typeof map?.at !== 'function' || typeof id !== 'string' || id.length > 64) return null;
  if (id === 'school') {
    const tile = map.at(coreX,coreY);
    const lot = map.venues?.get(id) ?? southFronts[0];
    const door = tile?.stops?.school ?? streetStops.school;
    if (tile?.key !== 0 || tile.x !== coreX || tile.y !== coreY || (tileCity(tile) ?? 0) !== 0 ||
        ['plotId','id','city','use','u','v','w','depth','name'].some(key => lot?.[key] !== southFronts[0][key]) ||
        !Array.isArray(door) || door[0] !== streetStops.school[0] || door[1] !== streetStops.school[1]) return null;
    return {tile, lot, door, type:'school', city:0, facing:'S'};
  }
  let ref, type;
  const fixed = /^district-(\d{1,2})-(\d{1,2})$/.exec(id);
  const fire = /^post-(\d{1,2})-2$/.exec(id);
  const firm = /^front-(\d{1,2})-(\d{1,5})$/.exec(id);
  const road = /^road-(\d{1,10})$/.exec(id);
  if (fixed && cityIndex(+fixed[1]) && industries[+fixed[2]]) {
    ref = address(+fixed[1],+fixed[2]); type = 'district';
  } else if (fire && cityIndex(+fire[1])) {
    ref = post(+fire[1],2); type = 'fire';
  } else if (firm && cityIndex(+firm[1]) && +firm[2]<648) {
    ref = frontage(+firm[1],+firm[2]); type = 'firm';
  } else if (road && String(+road[1]) === road[1]) {
    ref = schoolIndex.get(id) ?? byDoor.get(id) ?? blockCoords(Math.floor(+road[1]/4));
    type = schoolIndex.has(id) ? 'academy' : byDoor.has(id) ? 'development' : 'premises';
  }
  if (!ref || (ref.id && ref.id !== id)) return null;
  if (!Number.isSafeInteger(ref.i) || !Number.isSafeInteger(ref.j)) return null;
  const tile = map.at(ref.i*width,originY(ref.j));
  const hits = tile?.lots?.filter(l => l.plotId === id);
  const door = tile?.stops?.[id];
  if (tile?.key !== blockKey(ref.i,ref.j) || hits?.length !== 1 || !Array.isArray(door)) return null;
  const lot = hits[0], city = lot.city ?? tileCity(tile);
  if (!cityIndex(city) || !allowedUses.has(lot.use) || lot.terminal || lot.tower || lot.site ||
      lot.closed || lot.rebuilt || !lot.name || lot.name !== door[2] ||
      (ref.city != null && city !== ref.city) || (tileCity(tile) ?? (firm ? lot.city : null)) !== city)
    return null;
  if (fixed && (lot.city !== +fixed[1] || lot.sector !== +fixed[2] || lot.use !== industries[lot.sector].use ||
      !civicWorksite(map,{city, sector:lot.sector, plotId:id, floor:1}))) return null;
  if (fire && (lot.branch !== 2 || lot.city !== +fire[1] || lot.use !== 'civic')) return null;
  // prepareRoad labels a spine by street and crossing rather than town.
  const spine = tile.network?.spine;
  const area = spine ? spine.name+(tile.avenue?' × '+tile.avenue.road:'') : towns[lot.city];
  if (firm && (lot.city !== +firm[1] || tile.area !== area ||
      (spine && (spine.city!==city || spine.i!==ref.i)) || !Number.isSafeInteger(lot.firm) ||
      lot.firm < 0 || !Number.isFinite(lot.h) || lot.h<=0 || [1,2].includes(lot.sector) || lot.id !== tile.key*4+ref.slot || lot.closed !== false ||
      !industries[lot.sector] || lot.use !== industries[lot.sector].use)) return null;
  if (type === 'academy' && (lot.schoolIndex !== ref.index || lot.name !== ref.name || lot.use !== 'education')) return null;
  if (type === 'development' && !['retail','healthcare','education'].includes(lot.use)) return null;
  if (type === 'premises' && (lot.branch != null || lot.schoolIndex != null || lot.sector != null)) return null;
  // Use the same facade convention as the street painter. Reject a stale door
  // on the opposite wall, regardless of how close the new coordinates are.
  const u = door[0]-tile.x-lot.u, v = door[1]-tile.y-lot.v, fp = lot.footprint;
  const sides = {S:[v,u], N:[-fp-v,u], W:[-u-lot.w/2,v+fp/2], E:[u-lot.w/2,v+fp/2]};
  const side = Object.hasOwn(sides,lot.facing) && sides[lot.facing];
  if (!side || !side.every(Number.isFinite) || side[0] <= 8 || side[0] > 31 || Math.abs(side[1]) > 1) return null;
  return {tile,lot,door,type,city,facing:lot.facing};
}

export function workplaceSpace(map, plotId, floor=1) {
  if (!Number.isSafeInteger(floor) || floor < 1 || floor > 3) return null;
  const r = resolve(map,plotId);
  if (!r) return null;
  const {lot,city,type} = r;
  const academic = type === 'school' || type === 'academy';
  // enterFloor exposes a duty room above every registered firm and an
  // office at height >=140. Painted facade levels can be one storey lower.
  // In particular, a high facade alone doesn't add a fourth work floor.
  const top = academic ? 3 : type === 'firm' ? (lot.h >= 140 ? 3 : 2) : Math.min(lot.levels ?? (type === 'fire' ? 2 : 1), lot.sector != null && lot.h >= 140 ? 3 : 2);
  if (lot.closed || lot.site || !Number.isSafeInteger(top) || floor > top) return null;
  const access = type === 'development' && workplaceDoorApproach(map,plotId);
  const entrance = type !== 'development' ? streetEntry(map,r) : access &&
    {room:'street',position:access.point,facing:access.facing,approach:access.approach};
  if (!entrance) return null;
  const {room,sector,landing,stairs,stations} = workplaceLayout(lot,floor,{
    schools,services,counters,seat,libraryTable,stacks,marketStands,jobAt,isDevelopment:type==='development',
    sunnyShowcase:sunnyMallFloor(lot,floor) ? sunnyShowcase : null
  });
  const exitPoints = floor < top ? [landing,stairs] : [landing];
  // blocker reads the third-floor table through the render cache. Supply
  // the verified lot even when no player is rendering this area.
  const collision = {venues:new Map([[plotId,lot]])};
  if ([...exitPoints,...stations.map(s=>s.position)].some(p => !point(p) || blocker(room,...p,collision,true))) return null;
  const roster = sector == null ? [] : roleCatalogForSector(sector);
  for (const [i,s] of stations.entries()) {
    if (s.roles.some(role => !occupationRole({sector,form:lot.form},role,roster)) ||
        exitPoints.some(p => distance(s.position,p)<30) ||
        stations.slice(0,i).some(t => t.id === s.id || distance(t.position,s.position)<18)) return null;
  }
  return {scope:co,plotId,room,city,sector,type,floor,top,name:lot.name,entrance,landing,
    stairs:floor < top ? stairs : null,stations,
    capacity:stations.filter(s=>s.roles.length>0).length, actualAttendance:null, formalPresence:false};
}

export {workplaceFrontage} from './world63-workplace-door.mjs';

// The original school and registered frontages carry the city on the venue.
// Expose that same value to the pilot scene only on this verified block.
// Never change map geometry, an explicit city, or the render cache.
export function workplaceSceneMap(map,plotId) {
  const resolved=resolve(map,plotId);
  if (!resolved) return null;
  const {tile,lot,type}=resolved;
  const infer=(type==='school' || type==='firm') && tileCity(tile)==null;
  return {...map,at(x,y) {
    const source=map.at(x,y);
    return infer && source?.key===tile.key && source.x===tile.x && source.y===tile.y && tileCity(source)==null ?
      {...source,urbanCity:lot.city} : source;
  },venues:{get:key=>key===plotId ? lot : map.venues?.get(key)}};
}

// A small, already filtered scene slice, with the moving subject omitted.
// Missing or malformed crowd input must not silently turn into an empty room.
function obstacles(space,others) {
  if (!Array.isArray(others) || others.length>48) return null;
  const bodies=[];
  for (const o of others) {
    if (typeof o?.room !== 'string' || !o.room || !point(o.position)) return null;
    if (o.room !== space.room) continue;
    const [x,y]=o.position;
    bodies.push({x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,level:'surface',kind:'pedestrian'});
  }
  return bodies;
}

// Return a path segment in the original pilotSceneAdvance format. The owner
// alone can advance a position, cross a verified door, or record a shift.
// This function accepts neither a caller-made destination nor a floor jump.
export function workplaceRoute(map,{plotId,floor,from,target,others}={}) {
  const space = workplaceSpace(map,plotId,floor);
  if (!space || from?.room!==space.room || !point(from.position)) return null;
  const station = space.stations.find(s=>s.id===target);
  const goal = target==='exit' ? space.landing : target==='stairs' ? space.stairs : station?.position;
  if (!goal) return null;
  const bodies = obstacles(space,others);
  if (!bodies) return null;
  const {room,city} = space;
  const collision = workplaceSceneMap(map,plotId);
  if (!collision) return null;
  const passable = (x,y) => !blocker(room,x,y,collision,true) && !occupiedLanding(bodies,x,y);
  const start = from.position.slice();
  if (!passable(...start) || !passable(...goal)) return null;
  const walk = pilotScenePath(collision,room,city,start,goal);
  if (!walk || !bodies.length) return walk;
  const blocked = (p,i) => pedestrianVehicleBlocked(bodies,...walk.pts[i],...p);
  if (!walk.pts.slice(1).some(blocked)) return walk;
  // Replan only if someone cuts the existing path. Sweep both the body and
  // furniture on every edge, including the off-grid start and final approach.
  const edgePassable = (x,y,u,v) => {
    if (pedestrianVehicleBlocked(bodies,x,y,u,v)) return false;
    const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
    for (let i=0;i<=n;i++)
      if (blocker(room,x+(u-x)*i/n,y+(v-y)*i/n,collision,true)) return false;
    return true;
  };
  const turns = findFootPath(start,goal,{width:840,cell:8,maxNodes:16000,passable,edgePassable});
  if (!turns?.length || turns.length>766) return null;
  const pts = [start],len=[0];
  for (const next of [...turns,goal]) {
    const last=pts.at(-1), step=distance(last,next);
    if (step<1e-7) continue;
    if (!passable(...next) || !edgePassable(...last,...next)) return null;
    pts.push(next);
    len.push(len.at(-1)+step);
  }
  return {room,pts,len,distance:len.at(-1)};
}

// Provide a conservative capacity for one approved role from an employer's
// current allocation. Slots can be shared by roles, so never sum capacities
// across roles. Pass actual room occupants and the owner's reserved slots.
export function workplaceAvailability(map,{plotId,floor,roleKey,roleCapacity,unitCapacity,
  assigned,unitAssigned,others,reservations}={}) {
  const space=workplaceSpace(map,plotId,floor);
  if (!space || typeof roleKey!=='string' || !Array.isArray(reservations) ||
      ![roleCapacity,unitCapacity,assigned,unitAssigned].every(n=>Number.isSafeInteger(n)&&n>=0) ||
      assigned>unitAssigned ||
      reservations.length>space.stations.length || new Set(reservations).size!==reservations.length ||
      reservations.some(id=>!space.stations.some(s=>s.id===id&&s.roles.length))) return null;
  const bodies=obstacles(space,others);
  if (!bodies) return null;
  const eligible=space.stations.filter(s=>s.roles.includes(roleKey));
  const free=eligible.filter(s=>!reservations.includes(s.id)&&!occupiedLanding(bodies,...s.position));
  const count=Math.min(free.length,Math.max(0,roleCapacity-assigned),
    Math.max(0,unitCapacity-Math.max(unitAssigned,reservations.length)));
  return {room:space.room,roleKey,eligible:eligible.length,count,stationIds:free.slice(0,count).map(s=>s.id)};
}

// Read the same server-owned snapshot as the shared occupation system.
// A stamp in a valid room still needs the right physical station, employer
// and current attendance. Never turn this read into a dispatch/pay grant.
export function readWorkplacePresence(map,q,readers) {
  const member=readDutySceneMember(map,q,readers);
  if (!member.ok || !member.confirmedOnDuty || member.state!=='working') return null;
  const space=workplaceSpace(map,q.plotId,q.floor);
  if (!space || member.room!==space.room || member.city!==space.city ||
      member.sector!==space.sector || member.employerId!==q.employerId) return null;
  const station=space.stations.find(s=>s.id===q.stationId);
  if (!station?.roles.includes(member.roleKey) || member.x!==station.position[0] ||
      member.y!==station.position[1]) return null;
  return {stationId:station.id,room:member.room,roleKey:member.roleKey,
    sceneRevision:member.sceneRevision,worldVersion:member.worldVersion,assignmentRevision:member.assignmentRevision,
    sampleWorldMs:member.sampleWorldMs,shiftStart:member.shiftStart,atStation:true};
}
