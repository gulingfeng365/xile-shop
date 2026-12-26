// Trusted map owner only. The browser receives two counts, never keys or
// actor rows. Each employee has exactly one current authoritative position.
import {commandRoster} from './world63-public-safety-command-authority.mjs';
import {city} from './world63-public-safety-authority.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {overlayShiftStaff} from './world63-public-safety-shift-viewport.mjs';
import {auxiliaryPosition} from './world63-public-safety-command-frame.mjs';
import {safetyStation} from './world63-public-safety-planning.mjs';

export function overlayCommandStaff(f,view,ordinary) {
  if (!Array.isArray(ordinary) || ordinary.length > 512) throw TypeError('bounded existing scene required');
  const h = f?.head, bounds = view?.bounds;
  if (!h || h.epochId !== shiftScope.epoch || view?.city !== city || view.worldVersion !== h.worldVersion ||
      view.sceneRevision !== h.sceneRevision || !Array.isArray(bounds) || bounds.length !== 4 ||
      !bounds.every(Number.isFinite) || bounds[0] > bounds[2] || bounds[1] > bounds[3] ||
      !view.room || typeof view.room !== 'string' || !Array.isArray(f.crew) || f.crew.length>commandRoster(f.state.combined).length) return ordinary;
  const people = f.crew.filter(p => p.assignment && p.row).map(p => ({
    actor:p.actor,point:auxiliaryPosition(f,p),worker:p,home:p.row.homeAt != null
  }));
  const {caller,combined:c} = f.state;
  if (caller) people.push({actor:f.citizen,point:caller,home:caller.room.startsWith('road-') && caller.phase==='arrived'});
  const visitor = c.field?.visitor;
  if (visitor) people.push({actor:f.guest,point:visitor,home:visitor.crossedDoors===4 && visitor.phase==='arrived'});
  const ids = new Set(people.map(v => v.actor.id)), cids = new Set(people.map(v => v.actor.cid));
  const rows = overlayShiftStaff(f,view,ordinary).filter(v => !ids.has(v.id) && !cids.has(v.cid));
  if (ids.size !== people.length || cids.size !== people.length) return rows;
  for (const {actor,point:v,worker,home} of people) {
    const [x,y] = v.position;
    if (v.room !== view.room || x < bounds[0] || x > bounds[2] || y < bounds[1] || y > bounds[3]) continue;
    const old = ordinary.find(o => o.id===actor.id && (!o.cid || o.cid===actor.cid));
    if (home) {
      if (old?.room === v.room && old.x === x && old.y === y) rows.push(old);
      continue;
    }
    const active = Boolean(worker?.signed && !worker.claim.ends && !worker.row.leave);
    const station = active && worker.station.room===v.room;
    const state = !worker ? 'visitor' : worker.row.leave ? 'commuting-home' :
      !worker.signed ? v.phase==='arrived' ? 'arrived-not-checked-in' : 'commuting-to-work' :
      station ? 'working' : 'field-duty';
    const art = old ? Object.fromEntries(['name','color','hair','appearance','dir','step']
      .filter(k => Object.hasOwn(old,k)).map(k => [k,old[k]])) : {};
    rows.push({...art,epochId:h.epochId,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,
      sampleWorldMs:h.worldMs,city,room:v.room,x,y,state,id:actor.id,cid:actor.cid,generation:actor.generation,
      roleKey:worker?.job.roleKey,confirmedOnDuty:active,dispatchEligible:false});
  }
  return rows;
}

export function stationOccupancy(f) {
  const count = room => overlayCommandStaff(f,{city,room,bounds:[0,0,840,500],
    worldVersion:f.head.worldVersion,sceneRevision:f.head.sceneRevision},[]).length;
  return {stationCount:count(f.station.room),fireCount:count(safetyStation(f.map,city,'fire').room)};
}
