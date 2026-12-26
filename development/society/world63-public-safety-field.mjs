// Narrow command boundary. Callers supply an operation, selection and request
// key. Never accept a clock, officer, signal state, event, stock or location.
import {shiftMs} from '../../site/city2d-jobs.js';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {pilotSceneAdvance, pilotSceneMap, stepMs} from './world63-occupation-pilot-scene.mjs';
import {atDesk, city, deny, districtId, sector} from './world63-public-safety-authority.mjs';
import {at, demand} from './world63-public-safety-walk.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';
import {fieldJobs, fieldOwners, fieldRealm, fieldScope, guest, matchFieldScope}
  from './world63-public-safety-field-authority.mjs';
import {approvedFieldSeat, fieldOperations, fromResidence, nextFieldAction, stepField, validField}
  from './world63-public-safety-field-operations.mjs';

const {pilotId, epoch} = fieldScope;
const common = Object.freeze({'start-commute': 'startCommute', 'advance-commute': 'advanceCommute',
  'wait-for-shift': 'waitForShift', 'check-in': 'checkIn'});
export const fieldCommands = Object.freeze(['seek-work', ...Object.keys(common), ...fieldOperations]);
const one = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const readHead = db => one(db, `SELECT world_version AS worldVersion, scene_rev AS sceneRevision,
  world_ms AS worldMs, motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=?
  AND scope='private-pop-duty-d1-v1' AND ` + fieldRealm, epoch);
const identity = (i, p) => i?.ok && !i.formal && i.synthetic && i.city === city && i.districtId === districtId &&
  i.actorIndex === p.actorIndex && i.localId === p.localId && i.homePlotId === p.home &&
  i.generation === 1 && i.revision === 1;
function validAssignment({job, actor, station}, a) {
  return a.active && a.employerOpen && !a.formal && a.localId === actor.localId && a.cid === actor.cid &&
    a.identityRevision === actor.revision && a.generation === actor.generation && a.employerId === job.employerId &&
    a.roleKey === job.roleKey && a.wagePerShift === job.wage && a.city === city && a.sector === sector &&
    a.districtId === districtId && a.site?.plotId === station.plotId && a.site.floor === 1 &&
    a.desk?.room === station.room && a.desk.position[0] === atDesk[0] && a.desk.position[1] === atDesk[1] &&
    a.shifts.length === 1 && a.shiftGroup === 0 && a.shifts[0].startMinute === 480 &&
    a.shifts[0].durationMinutes * 60000 === shiftMs;
}
async function verifyCommute(f, row) {
  const {assignment: a, actor: i, station, head, shift, db} = f;
  if (!row) { f.command = 'start-commute'; return true; }
  const v = f.commute = JSON.parse(row.body);
  if (row.cid !== i.cid || v.seq !== row.seq || v.city !== city || v.localId !== i.localId ||
      v.cid !== i.cid || v.actorIndex !== i.actorIndex || v.identityRevision !== i.revision ||
      v.generation !== i.generation || v.assignmentId !== a.assignmentId ||
      v.assignmentRevision !== a.assignmentRevision || v.employerId !== a.employerId ||
      v.employerRevision !== a.employerContractRevision || v.roleKey !== a.roleKey) return false;
  if (v.phase !== 'arrived') { f.command = 'advance-commute'; return true; }
  if (!at(v, station.room, atDesk) || v.crossedDoors !== 2 || !(v.walked > 0)) return false;
  const arrival = await one(db, `SELECT body FROM pop_pilot_scene_receipts
    WHERE pilot_id=? AND epoch=? AND request_id=? AND local_id=? AND cid=? AND identity_rev=?
      AND generation=? AND op='advance-commute' AND next_ms<=?`,
    pilotId, epoch, v.lastReceipt, i.localId, i.cid, i.revision, i.generation, head.worldMs);
  if (!arrival || JSON.stringify({...JSON.parse(arrival.body), seq: v.seq}) !== row.body) return false;
  if (!shift.scheduled) { f.command = 'wait-for-shift'; return true; }
  f.attendance = await one(db, `SELECT r.* FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_binding b
    USING(epoch_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,employer_rev,role_key)
    WHERE r.epoch_id=? AND r.kind='checkin' AND r.actor_index=? AND r.cid=? AND r.generation=?
      AND b.actor_id=? AND b.identity_rev=? AND b.origin='authorized-local-placement' AND b.shift_group=0
      AND r.assignment_id=? AND r.assignment_rev=? AND r.employer_id=? AND r.employer_rev=?
      AND r.role_key=? AND r.shift_start=? AND r.performed_at<=?`,
    epoch, i.actorIndex, i.cid, i.generation, i.localId, i.revision, a.assignmentId,
    a.assignmentRevision, a.employerId, a.employerContractRevision, a.roleKey, shift.shiftStart, head.worldMs);
  if (!f.attendance) f.command = 'check-in';
  return true;
}
async function verifiedHistory(f) {
  const {state: s, raw, db, attendance, assignment: a, head} = f;
  if (raw.revision) {
    if (!attendance || attendance.request_id !== raw.attendance_id ||
        (s.unit && s.opener !== attendance.request_id)) return false;
    const last = await one(db, `SELECT * FROM pop_pilot_safety_field_log WHERE epoch=? AND seq=?
      AND request_id=? AND op=? AND attendance_id=? AND scene_rev=? AND world_ms=? AND motion_ms=?`,
      epoch, raw.revision, raw.request_id, raw.op, raw.attendance_id, head.sceneRevision, head.worldMs, head.motionMs);
    if (!last || last.to_stage !== s.stage || last.stock !== s.available ||
        last.service_ref !== (s.service?.reference ?? null)) return false;
    const person = last.visitor ? s.visitor : s.unit;
    if (person && (last.room !== person.room || last.doors !== person.crossedDoors ||
        last.x !== person.position[0] || last.y !== person.position[1] || last.walked !== person.walked)) return false;
  } else if (s.stage !== 'open' || raw.attendance_id) return false;
  if (!s.service) return true;
  return !!await one(db, `SELECT 1 AS ok FROM pop_pilot_duty_receipt WHERE epoch_id=? AND kind='service'
    AND request_id=? AND cid=? AND assignment_id=? AND assignment_rev=? AND role_key=? AND shift_start=?
    AND employer_id=? AND employer_rev=? AND reference_key=? AND performed_at=?`,
    epoch, 'field:' + raw.request_id, a.cid, a.assignmentId, a.assignmentRevision, a.roleKey, f.shift.shiftStart,
    a.employerId, a.employerContractRevision, s.service.reference, s.service.performedAt);
}

async function frame(db, scope, spaces) {
  const head = await readHead(db);
  if (!head || !Object.values(head).every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  const raw = await one(db, 'SELECT * FROM pop_pilot_safety_field WHERE epoch=? AND role_key=?', epoch, scope.roleKey);
  const job = fieldJobs.find(j => j.roleKey === raw?.role_key);
  if (!job) return null;
  const map = pilotSceneMap(), station = safetyStation(map, city, job.branch);
  const owners = fieldOwners(db, job), localId = job.localId;
  const [actor, visitor, assignment, scene] = await Promise.all([
    readPilotLocalIdentity(db, {...fieldScope, localId}),
    job.kind === 'guard' ? readPilotLocalIdentity(db, {...fieldScope, localId: guest.localId}) : null,
    owners.economy.readAssignmentForPilot('local-assignment:' + localId),
    one(db, 'SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=?', pilotId, epoch, localId)
  ]);
  if (!station || (spaces != null && !approvedFieldSeat(map, job, spaces)) || !identity(actor, job) || !actor.certificates.includes(job.certificate) ||
      job.kind === 'guard' && (!identity(visitor, guest) || visitor.cid === actor.cid ||
        visitor.employmentStatus !== 'otherInactive')) return null;
  const f = {db, raw, head, job, actor, guest: visitor, owners, map, station, assignment, command: null,
    survey: JSON.parse(raw.survey), state: JSON.parse(raw.body)};
  if (!validField(f)) return null;
  if (!assignment) {
    if (scene || raw.revision) return null;
    const offer = await owners.coordinator.careerOptions(db, fieldScope, localId);
    if (!offer.ok) return null;
    if (offer.state === 'eligible-offer' && offer.offer?.role === safetyRole(job.roleKey).title &&
        offer.offer.wagePerShift === job.wage) f.command = 'seek-work';
  } else {
    if (!validAssignment(f, assignment)) return null;
    f.shift = scheduleIntent(assignment.shifts, assignment.shiftGroup, head.worldMs,
      {...assignment.calendar, commuteMinutes: 30});
    if (!['go-to-work', 'work'].includes(f.shift?.intent) || !await verifyCommute(f, scene)) return null;
    if (f.attendance) f.command = nextFieldAction(f);
  }
  if (!await verifiedHistory(f)) return null;
  f.selection = 'field-' + job.kind + '-' + head.worldVersion + '-' + raw.revision + (f.attendance ? '-on' : '');
  const check = await readHead(db);
  return Object.keys(head).every(k => head[k] === check?.[k]) ? f : null;
}
function position(v) {
  if (!v) return null;
  const remaining = (v.segments ?? []).slice(v.segment).reduce((sum, r) => sum + r.distance, 0) - (v.cursor ?? 0);
  return {room: v.room, position: v.position, phase: v.phase, crossedDoors: v.crossedDoors,
    remainingMetres: Math.max(remaining, 0) / 24,
    walkedMetres: v.walked / 24, waitMs: v.waitMs, seq: v.seq};
}
function view(f, replayed = false) {
  const {job, head, state: s, command, station, attendance, assignment} = f;
  return {ok: true, formal: false, synthetic: true, clock: 'private-discrete-test-clock', replayed,
    selection: f.selection, capabilities: command ? [command] : [], worldMs: head.worldMs, motionMs: head.motionMs,
    stage: s.stage, station: station.name, role: safetyRole(job.roleKey).title, hired: !!assignment,
    wageOffer: assignment || command === 'seek-work' ? job.wage : null, wagesPaid: 0,
    checkedInAt: attendance?.performed_at ?? null, shiftStart: attendance?.shift_start ?? null,
    worker: position(s.unit ?? f.commute), commute: position(f.commute), visitor: position(s.visitor),
    stock: s.available, unavailable: attendance && !s.supplied ? 'equipment-unavailable' : null,
    event: s.event ?? null, service: s.service ?? null};
}
const prior = (db, id) => one(db, `SELECT op FROM pop_pilot_safety_field_log WHERE epoch=? AND request_id=?
  UNION ALL SELECT op FROM pop_pilot_scene_receipts WHERE epoch=? AND request_id=?
  UNION ALL SELECT 'seek-work' FROM pop_pilot_economy_receipts WHERE epoch=? AND request_id=?
  UNION ALL SELECT 'check-in' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND request_id=? AND kind='checkin'
  LIMIT 1`, epoch, id, epoch, id, epoch, id, epoch, id);

// The shared civic scene does not accept a branch post as a civic employer.
// Retain its motion and receipt triggers for exactly this fire station.
async function branchCommute(f, op, id) {
  const {actor: i, assignment: a, commute: v, head: h, shift} = f;
  let next, elapsed;
  if (op === 'start-commute') {
    next = {...fromResidence(f, i, atDesk), localId: i.localId, actorIndex: i.actorIndex, cid: i.cid,
      generation: i.generation, identityRevision: i.revision, assignmentId: a.assignmentId,
      assignmentRevision: a.assignmentRevision, employerId: a.employerId,
      employerRevision: a.employerContractRevision, roleKey: a.roleKey};
    elapsed = 0;
  } else if (op === 'advance-commute') {
    next = pilotSceneAdvance(f.map, v, [], h);
    demand(next.waitMs < 300000, 'commute-obstructed');
    elapsed = stepMs;
  } else {
    demand(op === 'wait-for-shift' && at(v, f.station.room, atDesk) && shift.shiftStart > h.worldMs,
      'invalid-wait');
    next = {...v, seq: v.seq + 1};
    elapsed = Math.min(600000, shift.shiftStart - h.worldMs);
  }
  if (op !== 'wait-for-shift') next.lastReceipt = id;
  const values = [pilotId, epoch, id, i.localId, i.actorIndex, i.cid, i.generation, i.revision,
    a.economyRevision, v?.seq ?? -1, h.worldVersion, h.sceneRevision, h.worldMs, h.motionMs,
    h.worldMs + elapsed, h.motionMs + elapsed, op, JSON.stringify(next)];
  return one(f.db, 'INSERT INTO pop_pilot_scene_receipts SELECT ' + values.map(() => '?').join(',') +
    ' WHERE ' + fieldRealm + ' RETURNING request_id', ...values);
}
async function save(f, op, requestId) {
  const {head: h, raw, actor, assignment: a, state: s} = f;
  let elapsed = 0;
  if (op === 'check-in') {
    demand(f.job.kind === 'inspection' && !f.attendance && f.shift.scheduled &&
      f.shift.shiftStart === h.worldMs && at(f.commute, f.station.room, atDesk), 'branch-attendance-required');
  } else {
    elapsed = stepField(f, op);
    demand(validField(f) && h.worldMs + elapsed < f.shift.shiftStart + shiftMs, 'invalid-field-event');
  }
  return one(f.db, `UPDATE pop_pilot_safety_field SET body=?, revision=revision+1,
    request_id=?, op=?, attendance_id=?, elapsed=?
    WHERE epoch=? AND revision=? AND body=? AND role_key=? AND ` + fieldRealm + `
    AND EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=? AND scene_rev=?
      AND world_ms=? AND motion_ms=? AND scope='private-pop-duty-d1-v1')
    AND EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE epoch=? AND local_id=?
      AND cid=? AND generation=? AND revision=?)
    AND EXISTS(SELECT 1 FROM pop_pilot_economy_head WHERE epoch=? AND revision=?)
    AND EXISTS(SELECT 1 FROM pop_pilot_scene_state WHERE epoch=? AND local_id=? AND cid=?
      AND seq=? AND body=?) RETURNING revision`,
    JSON.stringify(s), requestId, op, f.attendance?.request_id ?? requestId, elapsed,
    epoch, raw.revision, raw.body, a.roleKey, epoch, h.worldVersion, h.sceneRevision, h.worldMs, h.motionMs,
    epoch, actor.localId, actor.cid, actor.generation, actor.revision, epoch, a.economyRevision,
    epoch, actor.localId, actor.cid, f.commute.seq, JSON.stringify(f.commute));
}
export function createSafetyField(db, scope, spaces) {
  if (!matchFieldScope(scope) || !fieldJobs.some(j => j.roleKey === scope.roleKey))
    throw TypeError('approved private field scope required');
  const bound = Object.freeze({...fieldScope, roleKey: scope.roleKey});
  const read = () => frame(db, bound, spaces).catch(() => null);
  async function current(replayed = false) {
    const f = await read();
    return f ? view(f, replayed) : deny('field-evidence-unavailable');
  }
  async function action(op, q) {
    if (!fieldCommands.includes(op) || !q || Object.keys(q).some(k => k !== 'selection' && k !== 'requestId') ||
        typeof q.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,72}$/.test(q.requestId))
      return deny('invalid-command');
    const id = q.requestId, f = await read();
    if (!f) return deny('field-evidence-unavailable');
    const old = await prior(db, id);
    if (old) return old.op === op ? current(true) : deny('request-conflict');
    if (q.selection !== f.selection) return deny('snapshot-changed');
    if (op !== f.command) return deny('action-unavailable');
    try {
      if (op === 'seek-work' || (common[op] && f.job.kind !== 'inspection')) {
        const req = {selection: f.actor.localId, requestId: id};
        const result = op === 'seek-work' ? await f.owners.coordinator.seekWork(db, fieldScope, req) :
          await f.owners.scene[common[op]](req);
        if (!result.ok) return deny(result.code ?? result.reason ?? 'occupation-action-rejected');
        return current(result.replayed === true || result.replay === true);
      }
      const won = common[op] && op !== 'check-in' ? await branchCommute(f, op, id) : await save(f, op, id);
      if (won) return current();
    } catch (err) {
      if (/^[a-z-]{1,70}$/.test(err.message)) return deny(err.message);
    }
    return (await prior(db, id))?.op === op ? current(true) : deny('snapshot-changed');
  }
  return Object.freeze({view: () => current(), action});
}
