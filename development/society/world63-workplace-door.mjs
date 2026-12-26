// Only the authorized map owner can open a developed parcel. A plan or a
// reservation of land is never a customer entrance. Observe the live tile.
import {national} from '../../site/city2d-grid.js';
import {byDoor,builds,developmentEntrance} from '../../site/city2d-development.js';
import {width,originY} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

export function streetEntry(map, resolved, position=resolved.door.slice(0,2)) {
  const {tile,facing} = resolved;
  const clear = p => p.every(Number.isFinite) && map.at(...p)?.key === tile.key &&
    !blocker('street',...p,map,true) && pedestrianRoadPlace(tile,...p) !== 'road';
  const direction = {S:[0,1],N:[0,-1],W:[-1,0],E:[1,0]}[facing];
  if (!Array.isArray(direction) || !clear(position)) return null;
  const [dx,dy] = direction;
  // A connected pedestrian run, not a single unblocked pixel. Keep the
  // original door ID, collision footprint, and interaction radius.
  for (const [a,b] of [[dx,dy],[dy,-dx],[-dy,dx]]) {
    let reach = 0;
    while (reach < 24 && clear([position[0]+(reach+1)*a,position[1]+(reach+1)*b])) reach++;
    if (reach >= 18) return {room:'street',position,facing,approach:[position[0]+a*reach,position[1]+b*reach]};
  }
  return null;
}

// The live game picks the *nearest* door within a strict 29-unit circle.
// Robotic path planners can use the same safe point, but must still walk to
// it on the current map and recheck the scene before entering.
export function workplaceDoorApproach(map,id) {
  const ref = byDoor.get(id);
  if (!national || !ref || typeof map?.at !== 'function') return null;
  const tile = map.at(ref.i*width,originY(ref.j));
  const hits = tile?.lots?.filter(l => l.plotId === id), stop = tile?.stops?.[id];
  // When both lots are complete, the game can rebuild the whole frontage.
  // developmentEntrance is the pre-construction board, not the new door.
  if (hits?.length !== 1 || tile.key !== ref.key || !Array.isArray(stop)) return null;
  const lot = hits[0];
  if (lot.city !== ref.city || (tile.place?.area?.city ?? tile.place?.city ?? tile.urbanCity) !== ref.city ||
      lot.name !== stop[2] || lot.site || lot.closed || lot.rebuilt || lot.levels !== 2 ||
      !builds.slice(1).some(b => b.use === lot.use && b.name === lot.name)) return null;
  const door = stop.slice(0,2), {facing} = lot;
  const direction = {S:[0,1],N:[0,-1],W:[-1,0],E:[1,0]}[facing];
  if (!Array.isArray(direction)) return null;
  const [dx,dy] = direction;
  const face = [tile.x+lot.u+dx*lot.w/2,tile.y+lot.v+(dy-1)*lot.footprint/2];
  if (face[0]+30*dx !== door[0] || face[1]+30*dy !== door[1]) return null;
  // Look toward the foundation if the map stop itself is on a roadway.
  // Frontages without an in-range sidewalk stay closed.
  const entry = streetEntry(map,{tile,door,facing}) ??
    streetEntry(map,{tile,door,facing},[face[0]+dx*12,face[1]+dy*12]);
  if (!entry) return null;
  const {position:point,approach} = entry;
  const gap = p => Math.hypot(p[0]-point[0],p[1]-point[1]);
  const distance = gap(door);
  if (distance >= 29 || Object.entries(tile.stops).some(([key,p])=>key!==id && gap(p)<=distance)) return null;
  return {id,city:ref.city,door,point,distance,approach,facing};
}

// Construction sites only expose their real board. Never manufacture an
// interior or treat a still-building lot as an open employer.
export function workplaceFrontage(map,id) {
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const ref = byDoor.get(id), point = developmentEntrance(id);
  if (!ref || !point || !national || typeof map?.at !== 'function') return null;
  const tile = map.at(ref.i*width,originY(ref.j)), lot = tile?.lots?.find(l=>l.plotId===id);
  const door = tile?.stops?.[id];
  if (!lot || lot.city !== ref.city || !lot.site || !door || lot.rebuilt ||
      door[0]!==point.x || door[1]!==point.y || !['building','clearing','vacant','derelict'].includes(lot.site)) return null;
  const original = door.slice(0,2);
  // Street zoning takes precedence over the painted board. At the western
  // wall the nearest pavement is round the corner by the northern face.
  const side = lot.facing === 'W' ? tile.x+lot.u-lot.w/2 : door[0];
  const stand = [side, tile.y+lot.v-lot.footprint-12];
  const entrance = streetEntry(map,{tile,door,facing:lot.facing}) ??
    streetEntry(map,{tile,door,facing:'N'},stand);
  if (!entrance || distance(entrance.position,original)>=86) return null;
  return {scope:'world63-workplace-v1',plotId:id,city:ref.city,phase:lot.site,entrance,board:original,boardFacing:lot.facing,
    currentInteraction:distance(entrance.position,original)<29,
    publicInterior:false,capacity:0,formalPresence:false};
}
