// Composite walks reuse the current map, route planner, landing checks and motion owner.
import {pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {atDesk, city, insideDoor} from './world63-public-safety-authority.mjs';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const demand = (ok, reason) => { if (!ok) throw new Error(reason); };
const match = (v, spot) => v?.room === spot.room && distance(v.position, spot.position) < 1e-5;
export const at = (v, room, position) => v?.phase === 'arrived' && match(v, {room, position});
export const stationary = (room, point) => ({room, position: point, phase: 'arrived',
  walked: 0, waitMs: 0, crossedDoors: 0, seq: 0, visitedRooms: [room], city});

export function startWalk(actor, segments) {
  demand(segments.length && segments.every(Boolean), 'no-legal-walking-route');
  const first = segments[0];
  demand(match(actor, {room: first.room, position: first.pts[0]}), 'walking-origin-changed');
  return {...actor, segments, segment: 0, cursor: 0, phase: actor.room === 'street' ? 'street' : 'work-interior'};
}

// Keep both actors distinct even inside the nominal arrival radius. The
// approach point must be an actual earlier vertex on the caller's street path.
export function responseTarget(map, station, incident) {
  const route = pilotScenePath(map, 'street', station.city, station.door, incident);
  const target = route?.pts.findLast(p => distance(p, incident) >= 36 && distance(p, incident) <= 120);
  demand(target && route.distance > 195 && route.distance <= 4500, 'no-safe-response-point');
  return target;
}
export function returnToDesk({map, station, desk = atDesk, peers = []}, unit) {
  demand(unit?.room === 'street' && unit.phase === 'arrived', 'no-verified-return-foot');
  return startWalk(unit, [
    pilotScenePath(map, 'street', city, unit.position, station.door),
    pilotScenePath(map, station.room, city, insideDoor, desk, peers)
  ]);
}
