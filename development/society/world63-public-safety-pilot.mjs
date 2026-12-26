// Single-unit bounded pilot. All movement uses the existing private discrete
// clock. Room/foot, actor scope and call number are never client input.
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';
import {readResponse, responseCommute, responseView} from './world63-public-safety-response.mjs';
import {safetyActions, safetyOperations, stepSafety} from './world63-public-safety-duty.mjs';
import {atDesk, city, dedicatedSafetyDB, deny, districtId, employerId, officer, reporter, roleKey,
  safetyOwners, safetyRealm, safetyScope, scopeMatches, sector} from './world63-public-safety-authority.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';

const {pilotId, epoch} = safetyScope;
const headSql = `SELECT epoch_id AS epochId, world_version AS worldVersion, scene_rev AS sceneRevision,
  world_ms AS worldMs, motion_ms AS motionMs FROM pop_pilot_duty_head
  WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND ` + safetyRealm;
const stamp = ['epochId', 'worldVersion', 'sceneRevision', 'worldMs', 'motionMs'];
const sameHead = (a, b) => a && b && stamp.every(k => a[k] === b[k]);
const number = n => Number.isSafeInteger(n) && n >= 0;
const commute = Object.freeze({'start-commute': 'startCommute', 'advance-commute': 'advanceCommute',
  'wait-for-shift': 'waitForShift', 'check-in': 'checkIn'});
export const safetyCommands = Object.freeze(['seek-work', ...Object.keys(commute), ...safetyOperations]);
const one = (db, sql, ...args) => db.prepare(sql).bind(...args).first();

async function verifiedAttendance(f) {
  const {employee: i, assignment: a, head: h, station, db, commuteState: v} = f;
  if (v.phase !== 'arrived' || v.room !== station.room || v.position[0] !== atDesk[0] ||
      v.position[1] !== atDesk[1] || v.crossedDoors !== 2 || !(v.walked > 0)) return null;
  const sh = scheduleIntent(a.shifts, a.shiftGroup, h.worldMs, a.calendar);
  if (!sh?.scheduled) return null;
  return one(db, `SELECT r.* FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_binding b
    ON b.epoch_id=r.epoch_id AND b.actor_index=r.actor_index AND b.cid=r.cid
      AND b.generation=r.generation AND b.assignment_id=r.assignment_id AND b.assignment_rev=r.assignment_rev
      AND b.employer_id=r.employer_id AND b.employer_rev=r.employer_rev AND b.role_key=r.role_key
    WHERE r.epoch_id=? AND r.kind='checkin' AND r.actor_index=? AND r.cid=? AND r.generation=?
      AND r.assignment_id=? AND r.assignment_rev=? AND r.employer_id=? AND r.employer_rev=?
      AND r.role_key=? AND r.shift_start=? AND r.performed_at<=?
      AND b.actor_id=? AND b.identity_rev=? AND b.shift_group=? AND b.origin='authorized-local-placement'
      AND EXISTS(SELECT 1 FROM pop_pilot_scene_receipts m WHERE m.pilot_id=? AND m.epoch=r.epoch_id
        AND m.request_id=? AND m.cid=r.cid AND m.local_id=b.actor_id AND m.op='advance-commute'
        AND json_extract(m.body,'$.phase')='arrived' AND json_extract(m.body,'$.room')=?
        AND json_extract(m.body,'$.crossedDoors')=2 AND json_extract(m.body,'$.walked')=?)`,
    epoch, i.actorIndex, i.cid, i.generation, a.assignmentId, a.assignmentRevision,
    a.employerId, a.employerContractRevision, a.roleKey, sh.shiftStart, h.worldMs,
    officer, i.revision, a.shiftGroup, pilotId, v.lastReceipt, station.room, v.walked);
}

// Protected scene owner use only. Never serialize this frame to the browser.
export async function readSafetyFrame(db, scope) {
  if (!scopeMatches(scope) || !await dedicatedSafetyDB(db)) return null;
  const readHead = () => one(db, headSql, epoch);
  const head = await readHead();
  if (!head || !stamp.slice(1).every(k => number(head[k]))) return null;
  const map = pilotSceneMap(), station = safetyStation(map, city, 'police');
  const owners = safetyOwners(db);
  const [raw, citizen, employee, sceneRow, assignment] = await Promise.all([
    one(db, 'SELECT * FROM pop_pilot_safety_state WHERE epoch=?', epoch),
    readPilotLocalIdentity(db, {...scope, localId: reporter}),
    readPilotLocalIdentity(db, {...scope, localId: officer}),
    one(db, 'SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=?', pilotId, epoch, officer),
    owners.economy.readAssignmentForPilot('local-assignment:' + officer)
  ]);
  if (!station || !raw || ![citizen, employee].every(i => i.ok && i.synthetic && !i.formal &&
      i.city === city && i.districtId === districtId && i.generation === 1 && i.revision === 1) ||
      citizen.cid === employee.cid || citizen.employmentStatus !== 'otherInactive' ||
      !employee.certificates.includes('pilot-police-duty')) return null;
  const state = JSON.parse(raw.body);
  const f = {db, raw, head, readHead, employee, citizen, map, station, assignment, owners, state,
    careerAction: null, commuteState: null, attendance: null};
  if (!assignment) {
    if (sceneRow || raw.attendance_id || state.unit) return null;
    const offer = await owners.coordinator.careerOptions(db, scope, officer);
    if (!offer.ok) return null;
    f.offer = offer.offer;
    if (offer.state === 'eligible-offer') f.careerAction = 'seek-work';
  } else {
    const a = assignment;
    if (!a.active || a.formal || !a.employerOpen || a.localId !== officer || a.cid !== employee.cid ||
        a.generation !== employee.generation || a.identityRevision !== employee.revision ||
        a.employerId !== employerId || a.roleKey !== roleKey || a.sector !== sector || a.city !== city ||
        a.districtId !== districtId || a.site?.plotId !== station.plotId || a.desk?.room !== station.room ||
        a.desk.position[0] !== atDesk[0] || a.desk.position[1] !== atDesk[1] ||
        a.shifts.length !== 1 || a.shifts[0].startMinute !== 480 ||
        a.shifts[0].durationMinutes * 60000 !== shiftMs || a.shiftGroup !== 0) return null;
    if (!sceneRow) f.careerAction = 'start-commute';
    else {
      const v = f.commuteState = JSON.parse(sceneRow.body);
      if (v.localId !== officer || v.seq !== sceneRow.seq || v.cid !== employee.cid ||
          sceneRow.cid !== v.cid || v.generation !== employee.generation || v.actorIndex !== employee.actorIndex ||
          v.identityRevision !== employee.revision || v.assignmentId !== a.assignmentId ||
          v.assignmentRevision !== a.assignmentRevision || v.employerId !== employerId ||
          v.employerRevision !== a.employerContractRevision || v.roleKey !== roleKey) return null;
      if (v.phase !== 'arrived') f.careerAction = 'advance-commute';
      else {
        f.attendance = await verifiedAttendance(f);
        const intent = scheduleIntent(a.shifts, a.shiftGroup, head.worldMs, {commuteMinutes: 30});
        if (!f.attendance && intent?.intent === 'go-to-work') f.careerAction = 'wait-for-shift';
        if (!f.attendance && intent?.scheduled) f.careerAction = 'check-in';
      }
    }
    if ((raw.attendance_id || state.unit) && f.attendance?.request_id !== raw.attendance_id) return null;
    if (state.serviceCount) {
      const receipt = await one(db, `SELECT count(*) AS n, max(performed_at) AS last_at
        FROM pop_pilot_duty_receipt WHERE epoch_id=? AND cid=? AND generation=?
        AND assignment_id=? AND role_key=? AND kind='service' AND reference_key LIKE 'case:%'`,
        epoch, a.cid, a.generation, a.assignmentId, roleKey);
      if (receipt.n !== state.serviceCount || receipt.last_at !== state.service?.verified?.performedAt) return null;
    }
  }
  if (!await readResponse(f)) return null;
  f.selection = 'safety-' + head.worldVersion + '-' + raw.revision + (f.attendance ? '-duty' : '');
  return sameHead(head, await readHead()) ? f : null;
}
function scene(v) {
  if (!v) return null;
  const route = v.segments ?? [];
  const remaining = route.slice(v.segment).reduce((n, segment) => n + segment.distance, 0) - (v.cursor ?? 0);
  return {room: v.room, position: [v.position[0], v.position[1]], phase: v.phase,
    walkedMetres: v.walked / 24, remainingMetres: Math.max(remaining, 0) / 24,
    waitMs: v.waitMs, crossedDoors: v.crossedDoors, seq: v.seq};
}
function project(f, replayed = false) {
  const {head: h, state: s, station, attendance: c, assignment: a} = f;
  const call = s.call, p = call?.dispatch;
  return {
    ok: true, formal: false, synthetic: true, clock: 'private-discrete-test-clock',
    worldMs: h.worldMs, motionMs: h.motionMs, revision: f.raw.revision, selection: f.selection,
    capabilities: [...(f.careerAction ? [f.careerAction] : []), ...safetyActions(f)], replayed,
    stage: s.stage, station: station.name, room: station.room,
    role: safetyRole(roleKey).title, hired: !!a, wageOffer: a?.wagePerShift ?? f.offer?.wagePerShift ?? null,
    checkedInAt: c?.performed_at ?? null, shiftStart: c?.shift_start ?? null, wagesPaid: 0,
    commute: scene(f.commuteState), officer: scene(s.unit ?? f.commuteState),
    reporterOutside: s.caller?.room === 'street', shortStaffed: s.stage === 'queued' && !c,
    response: responseView(f, scene),
    call: call ? {number: call.number, kind: call.kind, emergency: call.emergency, at: call.at, reviewedAt: call.review?.at,
      dispatchAt: p?.dispatchAt, departedAt: p?.departedAt, arrivedAt: p?.arrivedAt,
      assistedAt: call.assistance?.at, resolvedAt: p?.resolvedAt} : null,
    service: s.service?.verified ?? null, serviceCount: s.serviceCount, patrolCount: s.patrolCount,
    returnedAt: s.returnedAt ?? null
  };
}

async function recorded(db, requestId) {
  return one(db, `SELECT op FROM pop_pilot_safety_actions WHERE epoch=? AND request_id=?
    UNION ALL SELECT CASE WHEN json_extract(intent,'$.named.localId')=? THEN 'seek-work'
      ELSE 'crew-apply' END FROM pop_pilot_economy_receipts WHERE epoch=? AND request_id=?
    UNION ALL SELECT CASE WHEN local_id=? THEN op WHEN op='start-commute' THEN 'crew-start'
      ELSE 'crew-commute' END FROM pop_pilot_scene_receipts WHERE epoch=? AND request_id=?
    UNION ALL SELECT 'check-in' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND kind='checkin' AND request_id=?
    LIMIT 1`, epoch, requestId, officer, epoch, requestId, officer, epoch, requestId, epoch, requestId);
}
async function save(f, op, requestId, elapsed) {
  const {head: h, raw, state, citizen, employee, commuteState: v} = f;
  const sql = `UPDATE pop_pilot_safety_state SET revision=revision+1, body=?, request_id=?,
    op=?, elapsed=?, attendance_id=?
    WHERE epoch=? AND revision=? AND body=? AND ` + safetyRealm + `
    AND EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=?
      AND scene_rev=? AND world_ms=? AND motion_ms=? AND scope='private-pop-duty-d1-v1')
    AND EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE epoch=? AND local_id=?
      AND cid=? AND generation=? AND revision=?)
    AND EXISTS(SELECT 1 FROM pop_pilot_identity_attested WHERE epoch=? AND local_id=?
      AND cid=? AND generation=? AND revision=?)
    AND COALESCE((SELECT seq FROM pop_pilot_scene_state WHERE epoch=? AND local_id=?),-1)=?
    RETURNING revision`;
  return one(f.db, sql, JSON.stringify(state), requestId, op, elapsed, f.attendance?.request_id ?? null,
    epoch, raw.revision, raw.body, ...stamp.map(k => h[k]),
    epoch, reporter, citizen.cid, citizen.generation, citizen.revision,
    epoch, officer, employee.cid, employee.generation, employee.revision,
    epoch, officer, v?.seq ?? -1);
}
export function createSafetyPilot(db, scope) {
  if (!scopeMatches(scope)) throw TypeError('private safety scope required');
  const read = () => readSafetyFrame(db, scope);
  async function view() {
    const f = await read();
    return f ? project(f) : deny('safety-evidence-unavailable');
  }
  async function action(op, q) {
    if (!safetyCommands.includes(op) || !q || Object.keys(q).some(k => k !== 'selection' && k !== 'requestId') ||
        typeof q.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,72}$/.test(q.requestId))
      return deny('invalid-command');
    const f = await read();
    if (!f) return deny('safety-evidence-unavailable');
    const old = await recorded(db, q.requestId);
    if (old) return old.op === op ? project(f, true) : deny('request-conflict');
    if (q.selection !== f.selection) return deny('snapshot-changed');
    if (!project(f).capabilities.includes(op)) return deny('action-unavailable');
    let replay = false;
    if (op === 'crew-start' || op === 'crew-commute') {
      try {
        if (!await responseCommute(f, op, q.requestId)) return deny('snapshot-changed');
      } catch {
        const prior = await recorded(db, q.requestId);
        if (prior?.op !== op) return deny('crew-commute-unavailable');
        replay = true;
      }
    } else if (op === f.careerAction || op === 'crew-apply') {
      const input = {selection: op === 'crew-apply' ? f.response.actor.localId : officer, requestId: q.requestId};
      const result = op === 'seek-work' || op === 'crew-apply' ? await f.owners.coordinator.seekWork(db, scope, input)
        : await f.owners.scene[commute[op]](input);
      if (!result.ok) return deny(result.reason ?? result.code ?? 'occupation-action-rejected');
      replay = result.replay === true || result.replayed === true;
    } else {
      let elapsed;
      try { elapsed = await stepSafety(f, op, q.requestId); }
      catch (error) {
        return deny(/^[a-z-]{1,72}$/.test(error.message) ? error.message : 'safety-transition-rejected');
      }
      if (!number(elapsed)) return deny('invalid-time-step');
      const won = await save(f, op, q.requestId, elapsed);
      if (!won) {
        const prior = await recorded(db, q.requestId);
        if (prior?.op !== op) return deny('snapshot-changed');
        replay = true;
      }
    }
    const next = await read();
    return next ? project(next, replay) : deny('safety-evidence-unavailable');
  }
  return Object.freeze({view, action});
}
