// Server-side scene bridge. The map owner supplies a same-version, bounded
// viewport. Never expose this private frame or any actor key through HTTP.
import {overlayDutyScene} from './world63-occupation-duty-scene.mjs';
import {city, sector} from './world63-public-safety-authority.mjs';
import {shiftJobs, shiftScope, unitId} from './world63-public-safety-shift-authority.mjs';
import {shiftPosition} from './world63-public-safety-shift-operations.mjs';
import {at} from './world63-public-safety-walk.mjs';

export function overlayShiftStaff(frame, view, ordinary) {
  if (!Array.isArray(ordinary) || ordinary.length > 512) throw TypeError('bounded existing scene required');
  const h = frame?.head;
  if (!h || h.epochId !== shiftScope.epoch || view?.city !== city ||
      view.worldVersion !== h.worldVersion || view.sceneRevision !== h.sceneRevision ||
      !Array.isArray(frame.staff) || frame.staff.length !== shiftJobs.length ||
      !Array.isArray(view.bounds) || view.bounds.length !== 4 || !view.bounds.every(Number.isFinite) ||
      view.bounds[0] > view.bounds[2] || view.bounds[1] > view.bounds[3] ||
      typeof view.room !== 'string' || !view.room) return ordinary;
  const rows = frame.staff.filter(p => p.assignment && p.commute);
  if (!rows.length) return ordinary;
  const index = new Map(rows.map(p => [p.actor.actorIndex, p]));
  const member = id => index.get(id.index);
  const identity = p => ({...h, id:p.actor.id, cid:p.actor.cid, generation:p.actor.generation});
  const {assignment: firm} = rows[0];
  const readers = {
    readIdentity: id => ({...h, ...index.get(id).actor}),
    readAssignment: id => {
      const p = member(id), a = p.assignment;
      return {...a, ...identity(p), confirmed:true, revision:a.assignmentRevision,
        employerRevision:a.employerContractRevision, homeCity:city,
        verifiedHomeRoom:p.commute.segments[0].room, calendar:{...a.calendar,commuteMinutes:30}};
    },
    readEmployer: () => ({...h, id:unitId, revision:firm.employerContractRevision, open:firm.employerOpen,
      city, sector, site:firm.site, roles:rows.map(p => p.job.roleKey), shifts:firm.shifts}),
    readPresence: id => {
      const p = member(id), v = shiftPosition(frame,p);
      return {...identity(p),source:'authoritative-scene',sampleWorldMs:h.worldMs,
        city, room:v.room, position:v.position};
    },
    readAttendance: id => {
      const p = member(id), a = p.signed;
      if (!p.active || !a || !at(shiftPosition(frame,p), frame.station.room, p.desk)) return null;
      return {...identity(p),source:'employer-attendance',active:true,employerId:a.employer_id,
        assignmentRevision:a.assignment_rev,employerRevision:a.employer_rev,shiftStart:a.shift_start,
        checkedInAt:a.performed_at};
    },
    readJourney: id => {
      const p = member(id), v = shiftPosition(frame,p);
      const leaving = frame.state.departures?.[p.job.index] === v;
      if (v.phase === 'arrived' || !leaving && v !== p.commute) return null;
      return {...identity(p),source:'active-world-journey',active:true,city,room:v.room,at:v.position,
        employerId:unitId,assignmentRevision:p.assignment.assignmentRevision,mode:'walk',
        journeyId:'shift:' + p.actor.actorIndex + ':' + v.seq,destinationCity:city,
        destinationRoom:leaving ? p.commute.segments[0].room : frame.station.room};
    }
  };
  const q = {city, room:view.room, bounds:view.bounds, epochId:h.epochId,
    expectedVersion:h.worldVersion, worldMs:h.worldMs};
  const combined = overlayDutyScene(frame.map, q, [...index.keys()], readers, ordinary);
  // A person who has reached home leaves the work overlay. The home owner
  // may still render their legitimate ordinary home row on that same plot.
  const home = rows.filter(p => frame.state.departures?.[p.job.index]?.phase === 'arrived');
  if (!home.length) return combined;
  const remaining = combined.filter(v => !home.some(p => p.actor.cid === v.cid || p.actor.id === v.id));
  for (const p of home) {
    const x = shiftPosition(frame,p), [u,v] = x.position, [x0,y0,x1,y1] = view.bounds;
    if (x.room !== view.room || u < x0 || u > x1 || v < y0 || v > y1) continue;
    const old = ordinary.find(r => r.id === p.actor.id && (!r.cid || r.cid === p.actor.cid) &&
      r.room === x.room && r.x === u && r.y === v);
    if (old) remaining.push(old);
  }
  return remaining;
}
