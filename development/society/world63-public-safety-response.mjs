// One approved named specialist and one police officer. A rescue post is a
// branch, so a police HQ address cannot prove this worker's attendance.
import {calls} from '../../site/city2d-service.js';
import {identity, locate} from '../../site/city2d-routine.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {perform} from './service.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {pilotSceneAdvance, pilotScenePath, stepMs} from './world63-occupation-pilot-scene.mjs';
import {atDesk, city, districtId, insideDoor, responseEmployer, responseProfile, safetyRealm, safetyScope, sector}
  from './world63-public-safety-authority.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';
import {at, demand, responseTarget, returnToDesk, startWalk, stationary} from './world63-public-safety-walk.mjs';

const {pilotId, epoch} = safetyScope;
const one = (db, q, ...args) => db.prepare(q).bind(...args).first();
const same = (a, b) => a?.length === 2 && a[0] === b[0] && a[1] === b[1];
const crewOps = {
  requested: 'crew-dispatch', preparing: 'crew-walk-kit', equipment: 'crew-issue',
  leaving: 'crew-exit', outside: 'crew-depart', travelling: 'crew-walk-field', scene: 'crew-arrive',
  arrived: 'crew-assist', assisting: 'crew-complete', served: 'crew-return',
  returning: 'crew-walk-back', desk: 'crew-sign-return'
};
export const responseCommands = Object.freeze(['crew-apply', 'crew-start', 'crew-commute', 'crew-check-in',
  ...Object.values(crewOps)]);
const validStock = r => ['fire', 'flood'].every(k => {
  const n = r.stock[k], issued = r.incident?.kit === k && !r.incident?.consumedAt ? 1 : 0;
  return [r.supplied[k], r.used[k], n].every(x => Number.isSafeInteger(x) && x >= 0 && x <= 4) &&
    r.supplied[k] === r.used[k] + n + issued;
});

export async function readResponse(f) {
  const {state: s, db, head: h, map, owners} = f, r = s.response;
  if (!r) return !s.call?.emergency;
  const profile = responseProfile(r.roleKey), station = safetyStation(map, city, 'fire');
  if (!profile || !station || !validStock(r) ||
      (r.stock.fire > 0 && !profile.certificates.includes('pilot-fire-duty')) ||
      (s.call?.emergency && (s.call.emergency !== r.incident?.kind ||
        s.call.number !== r.incident.number || s.call.at !== r.incident.reportedAt))) return false;
  const x = f.response = {station, profile};
  if (!r.incident) return r.stage === 'standby' && !r.duty && !r.unit;
  const [actor, assignment, raw] = await Promise.all([
    readPilotLocalIdentity(db, {...safetyScope, localId: profile.localId}),
    owners.economy.readAssignmentForPilot('local-assignment:' + profile.localId),
    one(db, 'SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=?',
      pilotId, epoch, profile.localId)
  ]);
  if (!actor.ok || actor.formal || !actor.synthetic || actor.city !== city || actor.districtId !== districtId ||
      actor.localId !== profile.localId || actor.actorIndex !== profile.index || actor.homePlotId !== profile.home ||
      actor.cid === f.citizen.cid || actor.cid === f.employee.cid || actor.revision !== 1 || actor.generation !== 1 ||
      !profile.certificates.every(k => actor.certificates.includes(k))) return false;
  Object.assign(x, {actor, assignment});
  if (!assignment) {
    if (r.unit || r.duty || raw || r.stage !== 'requested') return false;
    if (s.stage === 'arrived') {
      const job = await owners.coordinator.careerOptions(db, safetyScope, profile.localId);
      x.offer = job.ok && job.state === 'eligible-offer' && job.offer?.role === safetyRole(profile.key).title &&
        job.offer.wagePerShift === profile.wage;
    }
    return true;
  }
  const a = assignment;
  if (!a.active || !a.employerOpen || a.formal || a.localId !== actor.localId || a.cid !== actor.cid ||
      a.identityRevision !== actor.revision || a.generation !== actor.generation ||
      a.employerId !== responseEmployer || a.roleKey !== profile.key || a.wagePerShift !== profile.wage ||
      a.city !== city || a.districtId !== districtId || a.sector !== sector || a.site?.plotId !== station.plotId ||
      a.site.floor !== 1 || a.desk?.room !== station.room || !same(a.desk.position, atDesk) ||
      a.shiftGroup !== 0 || a.shifts.length !== 1 || a.shifts[0].startMinute !== 480 ||
      a.shifts[0].durationMinutes * 60000 !== shiftMs) return false;
  const shift = x.shift = scheduleIntent(a.shifts, a.shiftGroup, h.worldMs, a.calendar);
  if (!shift?.scheduled) return false;
  if (!raw) return !r.unit && !r.duty && r.stage === 'requested';
  const v = x.commute = JSON.parse(raw.body);
  if (raw.cid !== actor.cid || raw.seq !== v.seq || v.city !== city || v.cid !== actor.cid ||
      v.localId !== actor.localId || v.actorIndex !== actor.actorIndex || v.generation !== actor.generation ||
      v.identityRevision !== actor.revision || v.assignmentId !== a.assignmentId ||
      v.assignmentRevision !== a.assignmentRevision || v.employerId !== responseEmployer ||
      v.employerRevision !== a.employerContractRevision || v.roleKey !== a.roleKey) return false;
  if (!r.duty) return !r.unit && r.stage === 'requested';
  if (!r.unit || !at(v, station.room, atDesk) || v.crossedDoors !== 2 || !(v.walked > 0) ||
      shift.shiftStart !== r.duty.shiftStart || r.duty.checkedInAt > h.worldMs) return false;
  const proof = await one(db, `SELECT count(*) AS n, max(performed_at) AS latest
    FROM pop_pilot_duty_receipt y JOIN pop_pilot_duty_binding b USING(epoch_id,actor_index,cid,generation,
      assignment_id,assignment_rev,employer_id,employer_rev,role_key)
    WHERE y.epoch_id=? AND b.actor_id=? AND b.actor_index=? AND b.cid=? AND b.generation=? AND b.identity_rev=?
      AND b.assignment_id=? AND b.assignment_rev=? AND b.employer_id=? AND b.employer_rev=? AND b.role_key=?
      AND y.shift_start=? AND ((y.kind='checkin' AND y.request_id=? AND y.performed_at=?)
        OR (y.kind='service' AND y.reference_key LIKE 'response:%'))`,
    epoch, actor.localId, actor.actorIndex, actor.cid, actor.generation, actor.revision, a.assignmentId,
    a.assignmentRevision, responseEmployer, a.employerContractRevision, a.roleKey,
    shift.shiftStart, r.duty.requestId, r.duty.checkedInAt);
  return proof.n === r.serviceCount + 1 && proof.latest === (r.service?.performedAt ?? r.duty.checkedInAt);
}
export function responseView(f, scene) {
  const x = f.response, r = f.state.response;
  if (!x || !r) return null;
  const i = r.incident;
  return {role: safetyRole(r.roleKey).title, station: x.station.name, room: x.station.room,
    hired: !!x.assignment, checkedInAt: r.duty?.checkedInAt ?? null, stage: r.stage, stock: {...r.stock},
    exhausted: !!i && !i.kit && !r.stock[i.kind], unit: scene(r.unit ?? x.commute), commute: scene(x.commute),
    serviceCount: r.serviceCount, service: r.service ?? null, incident: i && {
      kind: i.kind, number: i.number, dispatchedAt: i.dispatchedAt, issuedAt: i.issuedAt, departedAt: i.departedAt,
      arrivedAt: i.arrivedAt, assistedAt: i.consumedAt, completedAt: i.completedAt, returnedAt: i.returnedAt
    }};
}

export function responseChoices(f) {
  const x = f.response, r = f.state.response;
  if (!x || !r || r.incident?.number !== f.state.call?.number || !f.attendance ||
      !at(f.state.unit, 'street', f.state.target) || f.head.worldMs >= f.state.call.dispatch.until) return [];
  if (!x.assignment) return x.offer ? ['crew-apply'] : [];
  if (!x.commute) return ['crew-start'];
  if (!at(x.commute, x.station.room, atDesk)) return ['crew-commute'];
  if (!r.duty) return ['crew-check-in'];
  if (!r.incident.kit && !r.stock[r.incident.kind]) return [];
  return crewOps[r.stage] ? [crewOps[r.stage]] : [];
}

function fromHome(f) {
  const {actor: i, station, assignment: a} = f.response;
  const e = readLocalResidentEvidence({city, localId: i.localId});
  demand(e.ok && e.home.plotId === i.homePlotId && !e.mapIdentity.student, 'crew-home-unverified');
  const p = locate(f.map, identity(i.localId), e.routineProof.sampleWorldMs, [], {}, false);
  demand(p?.room === e.home.room, 'crew-origin-unverified');
  const v = startWalk(stationary(p.room, [p.x, p.y]), [
    pilotScenePath(f.map, p.room, city, [p.x, p.y], insideDoor),
    pilotScenePath(f.map, 'street', city, e.home.door, station.door),
    pilotScenePath(f.map, station.room, city, insideDoor, atDesk)
  ]);
  return {...v, phase: 'home-interior', cid: i.cid, localId: i.localId, generation: i.generation,
    identityRevision: i.revision, actorIndex: i.actorIndex, assignmentId: a.assignmentId,
    assignmentRevision: a.assignmentRevision, employerId: a.employerId,
    employerRevision: a.employerContractRevision, roleKey: a.roleKey};
}

function advance(f, v) {
  const next = pilotSceneAdvance(f.map, v, [f.state.caller, f.state.unit], f.head);
  demand(next.waitMs < 240000, 'crew-path-obstructed');
  return next;
}
// The same occupation scene receipt trigger checks actor, active appointment
// revision, two-person limit, source sequence and exact common clock snapshot.
export async function responseCommute(f, op, requestId) {
  const {head: h, response: x} = f, i = x.actor, start = op === 'crew-start';
  demand(responseChoices(f).includes(op), 'crew-action-unavailable');
  const next = start ? fromHome(f) : advance(f, x.commute);
  next.lastReceipt = requestId;
  const delta = start ? 0 : stepMs;
  const values = [pilotId, epoch, requestId, i.localId, i.actorIndex, i.cid, i.generation, i.revision,
    x.assignment.economyRevision, x.commute?.seq ?? -1, h.worldVersion, h.sceneRevision, h.worldMs,
    h.motionMs, h.worldMs + delta, h.motionMs + delta, start ? 'start-commute' : 'advance-commute',
    JSON.stringify(next)];
  return one(f.db, 'INSERT INTO pop_pilot_scene_receipts SELECT ' + values.map(() => '?').join(',') +
    ' WHERE ' + safetyRealm + ' RETURNING request_id', ...values);
}

// The existing public-service unit owns enlistment, rescue specialization,
// effort and the rescue branch's two points. Do not award a full district
// mission when the other branches have not performed their work.
function unitAction(r, who, action, mission) {
  const s = {people: {[who]: r.person}, firms: {}, districts: {[city]: {call: mission}}};
  return perform(s, r.person, who, {city, ...action},
    ok => demand(ok, 'rescue-unit-action-rejected'), () => {});
}
function assist(f) {
  const {state: s, response: x} = f, r = s.response, i = r.incident;
  demand(i.kit === i.kind && !i.consumedAt && i.arrivedAt >= i.departedAt &&
    at(r.unit, 'street', i.target), 'crew-scene-or-kit-missing');
  if (i.kind === 'flood') {
    const mission = {id: city + '-' + i.number, city, kind: 4, progress: [0, 0, 0], people: {}, lines: []};
    const before = r.person.energy;
    unitAction(r, x.actor.localId, {type: 'assist', call: mission.id}, mission);
    const evidence = mission.people[x.actor.localId];
    demand(mission.progress[2] === 2 && evidence?.enlisted && evidence.branch === 2 &&
      evidence.points === 2 && !mission.result && r.person.energy === before - 5,
      'rescue-branch-unverified');
    i.branch = {points: evidence.points, task: calls[mission.kind].actions[2], missionClosed: false};
  } else {
    demand(i.kind === 'fire' && r.roleKey === 'extra:firefighter' &&
      x.actor.certificates.includes('pilot-fire-duty'), 'fire-qualification-required');
    i.hazard = 'responding';
  }
  r.used[i.kind]++;
  i.consumedAt = f.head.worldMs;
}
// The common service reader currently recognizes four domains only. Keep
// this separate event typed and non-payable. A rescue is never a police case.
function complete(f) {
  const {state: s, response: x, head: h} = f, r = s.response, i = r.incident;
  const dispatch = s.call.dispatch;
  demand(dispatch.arrivedAt <= i.dispatchedAt && i.dispatchedAt <= i.issuedAt && i.issuedAt <= i.departedAt &&
    i.departedAt < i.arrivedAt && i.arrivedAt <= i.consumedAt && i.consumedAt + 120000 <= h.worldMs &&
    !i.completedAt && i.number === s.call.number && i.kind === s.call.emergency && validStock(r) &&
    at(r.unit, 'street', i.target) && r.unit.crossedDoors === 1 &&
    same(i.target, responseTarget(f.map, x.station, s.caller.position)) &&
    x.assignment.cid === x.actor.cid && r.duty.shiftStart === x.shift.shiftStart &&
    r.duty.checkedInAt <= i.dispatchedAt, 'crew-service-unverified');
  const fire = i.kind === 'fire';
  demand(fire ? i.hazard === 'responding' : i.branch?.points === 2, 'response-unverified');
  if (fire) i.hazard = 'contained';
  i.completedAt = h.worldMs;
  i.reference = 'response:' + city + ':' + i.number + ':' + i.reportedAt;
  // No medical outcome, treatment, blood effect or change of player health.
  // The clinic owner must independently accept the handoff before any care.
  i.care = {kind: 'care-request', state: 'pending', visibleInjury: false, healthChanged: false};
  r.service = {ok: true, service: 'fire-rescue', label: fire ? '火情处置' : i.branch.task,
    phase: 'completed', performedAt: h.worldMs, completedShift: false, payable: false,
    dispatchEligible: false, careRequested: true, careProvided: false, missionClosed: false};
  r.serviceCount++;
}

// Both pilots use the same authorized arrival and service membership.
export function postResponseMember(f,requestId,checkedInAt=f.head.worldMs) {
  const {state:{response:r},response:{actor,commute,station,shift}} = f;
  demand(actor?.certificates && at(commute,station.room,atDesk) && commute.crossedDoors === 2 && commute.walked>0 &&
    shift.scheduled && checkedInAt <= f.head.worldMs && checkedInAt >= shift.shiftStart && !r.duty,
    'crew-commute-unverified');
  r.duty = {requestId,shiftStart:shift.shiftStart,checkedInAt,arrivalReceipt:commute.lastReceipt};
  r.unit = stationary(station.room,atDesk);
  r.person = {energy:100};
  unitAction(r,actor.localId,{type:'enlist',branch:2,role:0});
}

export function stepResponse(f, op, requestId) {
  const {state: s, head: h, map, response: x} = f;
  const r = s.response, i = r.incident, {station, actor, commute, profile} = x;
  demand(responseChoices(f).includes(op) && s.call.emergency === i.kind &&
    s.call.number === i.number && i.reportedAt === s.call.at, 'invalid-crew-action');
  if (op === 'crew-check-in') {
    postResponseMember(f,requestId);
    return 0;
  }
  if (op === 'crew-dispatch') {
    demand(!i.dispatchedAt && at(r.unit, station.room, atDesk) && r.stock[i.kind] > 0,
      'crew-or-supplies-unavailable');
    i.target = responseTarget(map, station, s.caller.position);
    demand(Math.hypot(i.target[0] - s.unit.position[0], i.target[1] - s.unit.position[1]) >= 36,
      'response-workpoint-occupied');
    i.dispatchedAt = h.worldMs;
    r.unit = startWalk(stationary(station.room, atDesk), [
      pilotScenePath(map, station.room, city, atDesk, profile.workPoint)
    ]);
    r.stage = 'preparing';
    return 0;
  }
  if (op === 'crew-walk-kit') {
    r.unit = advance(f, r.unit);
    if (at(r.unit, station.room, profile.workPoint)) r.stage = 'equipment';
    return stepMs;
  }
  if (op === 'crew-issue') {
    demand(!i.kit && r.stock[i.kind] > 0 && at(r.unit, station.room, profile.workPoint), 'no-verified-kit');
    r.stock[i.kind]--;
    i.kit = i.kind;
    i.issuedAt = h.worldMs;
    r.unit = startWalk(r.unit, [
      pilotScenePath(map, station.room, city, profile.workPoint, insideDoor),
      pilotScenePath(map, 'street', city, station.door, station.door)
    ]);
    r.stage = 'leaving';
    return 0;
  }
  if (op === 'crew-exit') {
    r.unit = advance(f, r.unit);
    if (at(r.unit, 'street', station.door) && r.unit.crossedDoors === 1) r.stage = 'outside';
    return stepMs;
  }
  if (op === 'crew-depart') {
    demand(at(r.unit, 'street', station.door) && r.unit.crossedDoors === 1 && i.kit === i.kind &&
      !i.departedAt, 'crew-departure-unverified');
    r.unit = startWalk(r.unit, [pilotScenePath(map, 'street', city, station.door, i.target)]);
    i.departedAt = h.worldMs;
    r.stage = 'travelling';
    return 0;
  }
  if (op === 'crew-walk-field') {
    r.unit = advance(f, r.unit);
    if (at(r.unit, 'street', i.target)) r.stage = 'scene';
    return stepMs;
  }
  if (op === 'crew-arrive') {
    demand(i.departedAt < h.worldMs && !i.arrivedAt && at(r.unit, 'street', i.target) &&
      same(i.target, responseTarget(map, station, s.caller.position)), 'crew-arrival-unverified');
    i.arrivedAt = h.worldMs;
    r.stage = 'arrived';
    return 0;
  }
  if (op === 'crew-assist') {
    assist(f);
    r.stage = 'assisting';
    return 120000;
  }
  if (op === 'crew-complete') {
    complete(f);
    r.stage = 'served';
    return 0;
  }
  if (op === 'crew-return') {
    demand(i.completedAt && i.completedAt === r.service?.performedAt && at(r.unit, 'street', i.target),
      'crew-service-not-finished');
    r.unit = returnToDesk({map, station}, r.unit);
    r.stage = 'returning';
    return 0;
  }
  if (op === 'crew-walk-back') {
    r.unit = advance(f, r.unit);
    if (at(r.unit, station.room, atDesk) && r.unit.crossedDoors === 2) r.stage = 'desk';
    return stepMs;
  }
  demand(op === 'crew-sign-return' && i.completedAt < h.worldMs && at(r.unit, station.room, atDesk) &&
    r.unit.crossedDoors === 2 && i.completedAt === r.service.performedAt, 'crew-return-unverified');
  i.returnedAt = h.worldMs;
  s.call.supportedAt = i.completedAt;
  r.stage = 'standby';
  return 0;
}
