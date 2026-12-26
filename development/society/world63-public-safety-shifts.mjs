// Two adjacent watches with a half-hour staffed overlap. The server chooses
// the current actor from the appointment, clock and seat, never from a payload.
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';
import {city, deny, districtId, reporter, sector} from './world63-public-safety-authority.mjs';
import {approvedScene, matchShiftScope, shiftJobs, shiftOwners, shiftRealm, shiftScope, unitId, windows}
  from './world63-public-safety-shift-authority.mjs';
import {at} from './world63-public-safety-walk.mjs';
import {shiftActivities, shiftPosition, stepShift} from './world63-public-safety-shift-operations.mjs';

const {epoch, pilotId, sceneVersion} = shiftScope;
const single = (db, query, ...args) => db.prepare(query).bind(...args).first();
const read = (db, query, ...args) => db.prepare(query).bind(...args);
const marks = ['worldVersion','sceneRevision','worldMs','motionMs'];
const header = `SELECT epoch_id AS epochId, world_version AS worldVersion, scene_rev AS sceneRevision,
  world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=?
  AND scope='private-pop-duty-d1-v1' AND ` + shiftRealm;
const posted = `SELECT r.*,b.actor_id,b.identity_rev,b.shift_group,b.origin
  FROM pop_pilot_duty_receipt r JOIN pop_pilot_duty_binding b USING(epoch_id,actor_index,cid,
    generation,assignment_id,assignment_rev,employer_id,employer_rev,role_key)
  WHERE r.kind='checkin' AND r.epoch_id=?`;
const positions = `SELECT s.*,m.body AS arrived FROM pop_pilot_scene_state s
  LEFT JOIN pop_pilot_scene_receipts m ON m.epoch=s.epoch AND m.local_id=s.local_id
    AND m.actor_index=s.actor_index AND m.cid=s.cid AND m.generation=s.generation
    AND m.request_id=json_extract(s.body,'$.lastReceipt') AND m.op='advance-commute'
  WHERE s.epoch=?`;
function validActor(i, localId) {
  return i?.ok && i.synthetic && !i.formal && i.localId === localId && i.city === city &&
    i.districtId === districtId && i.revision === 1 && i.generation === 1 && i.principalKind === 'npc';
}
function seat(f, job, actor, a, raw, r, api) {
  if (!validActor(actor, job.localId) || actor.actorIndex !== job.actorIndex ||
      actor.homePlotId !== job.home || !actor.certificates.includes(job.certificate)) return null;
  const base = {job, actor, assignment: a, signed: r};
  if (!a) return !raw && !r && actor.employmentStatus === 'unemployed' ? base : null;
  if (!a.active || a.formal || !a.employerOpen || a.localId !== job.localId || a.cid !== actor.cid ||
      a.generation !== actor.generation || a.identityRevision !== actor.revision || a.employerId !== unitId ||
      a.roleKey !== job.roleKey || a.sector !== sector || a.city !== city || a.districtId !== districtId ||
      a.shiftGroup !== job.group || a.wagePerShift !== safetyRole(job.roleKey).modeledPay ||
      a.site?.plotId !== f.station.plotId || a.site.floor !== 1 || a.shifts?.length !== windows.length ||
      windows.some((slot, i) => slot.startMinute !== a.shifts[i].startMinute ||
        slot.durationMinutes !== a.shifts[i].durationMinutes)) return null;
  const desk = api.roleWorkstation(f.map, a.site, a.roleKey);
  if (!desk || desk.source !== 'mapped-role-workstation-v2' || desk.room !== f.station.room) return null;
  const intent = scheduleIntent(a.shifts, a.shiftGroup, f.head.worldMs, {commuteMinutes: 30});
  if (!intent) return null;
  const person = {...base, desk: desk.position, intent, active: false};
  if (!raw) return !r ? person : null;
  const v = person.commute = JSON.parse(raw.body);
  if (raw.cid !== actor.cid || raw.seq !== v.seq || v.sceneVersion !== sceneVersion ||
      v.city !== city || v.cid !== actor.cid || v.localId !== job.localId || v.actorIndex !== job.actorIndex ||
      v.generation !== actor.generation || v.identityRevision !== actor.revision || v.assignmentId !== a.assignmentId ||
      v.assignmentRevision !== a.assignmentRevision || v.employerId !== unitId ||
      v.employerRevision !== a.employerContractRevision || v.roleKey !== job.roleKey) return null;
  if (!r) return person;
  const arrival = raw.arrived && JSON.parse(raw.arrived);
  const shift = scheduleIntent(a.shifts, a.shiftGroup, r.performed_at);
  if (!at(v, desk.room, desk.position) || !at(arrival, desk.room, desk.position) || v.crossedDoors !== 2 ||
      !arrival.walked || arrival.walked !== v.walked || arrival.seq > v.seq || r.actor_id !== actor.localId ||
      r.cid !== actor.cid || r.generation !== actor.generation || r.identity_rev !== actor.revision ||
      r.role_key !== job.roleKey || r.shift_group !== job.group || r.assignment_id !== a.assignmentId ||
      r.assignment_rev !== a.assignmentRevision || r.employer_id !== unitId ||
      r.employer_rev !== a.employerContractRevision || r.origin !== 'authorized-local-placement' ||
      !shift?.scheduled || r.shift_start !== shift.shiftStart || r.performed_at > f.head.worldMs) return null;
  person.active = intent.scheduled && intent.shiftStart === r.shift_start;
  return person;
}

// Private frame for the map owner or individual actions. No raw frame crosses
// the gateway. Clock revision protects all reads including the separate owners.
export async function readShiftFrame(db, scope, api, combined = false) {
  if (!matchShiftScope(scope) || !await approvedScene(db, api)) return null;
  const map = pilotSceneMap(), station = safetyStation(map, city, 'police'), owners = shiftOwners(db);
  const readHead = () => single(db, header, epoch);
  const head = await readHead();
  if (!station || !head || !marks.every(k => Number.isSafeInteger(head[k]) && head[k] >= 0)) return null;
  const ids = [...shiftJobs.map(j => j.localId), reporter];
  const [identities, assignments, batch] = await Promise.all([
    Promise.all(ids.map(localId => readPilotLocalIdentity(db, {pilotId,epoch,localId}))),
    Promise.all(shiftJobs.map(j => owners.economy.readAssignmentForPilot('local-assignment:' + j.localId))),
    db.batch([read(db, 'SELECT * FROM pop_pilot_safety_shifts WHERE epoch=?', epoch),
      read(db, positions, epoch), read(db, posted, epoch),
      read(db, `SELECT count(*) AS done,max(performed_at) AS latest FROM pop_pilot_duty_receipt
        WHERE epoch_id=? AND kind='service' AND reference_key LIKE 'case:%'`, epoch)])
  ]);
  const [[raw], scenes, attendance, [services]] = batch.map(q => q.results);
  const citizen = identities.at(-1);
  if (!raw || !validActor(citizen, reporter) || citizen.employmentStatus !== 'otherInactive' ||
      new Set(identities.map(i => i.cid)).size !== ids.length) return null;
  const state = JSON.parse(raw.body);
  if (state.combined && state.combined.phase !== 'aid' && !combined) return null;
  if (![0,1].includes(state.team) || state.serviceCount !== services.done ||
      services.done && services.latest !== state.service?.verified.performedAt) return null;
  const f = {db, map, station, owners, state, raw, head, readHead, citizen};
  const staff = f.staff = shiftJobs.map((j, i) => seat(f, j, identities[i], assignments[i],
    scenes.find(v => v.actor_index === j.actorIndex), attendance.find(r => r.actor_index === j.actorIndex), api));
  f.extraAttendance = combined && state.combined ?
    attendance.filter(r => !shiftJobs.some(j => j.actorIndex === r.actor_index)) : [];
  if (staff.some(p => !p) || staff.filter(p => p.commute).length !== scenes.length ||
      staff.filter(p => p.signed).length + f.extraAttendance.length !== attendance.length) return null;
  const field = f.field = staff[state.team + 2];
  f.operator = staff[state.team];
  Object.assign(f, {employee: field.actor, assignment: field.assignment, desk: field.desk,
    attendance: field.active ? field.signed : null, commuteState: field.commute});
  f.peers = staff.filter(p => p !== field).map(p => shiftPosition(f, p)).filter(Boolean);
  f.selection = ['watch', head.worldVersion, head.sceneRevision, raw.revision, attendance.length].join('-');
  const again = await readHead();
  return marks.every(k => head[k] === again?.[k]) ? f : null;
}
const sceneActions = Object.freeze({'shift-start': 'startCommute', 'shift-commute': 'advanceCommute',
  'shift-wait': 'waitForShift', 'shift-check-in': 'checkIn'});
function rosterStep(f) {
  const job = f.staff.find(p => !p.assignment);
  if (job) return {op: 'shift-apply', who: job};
  const team = !f.staff[0].signed || !f.staff[2].signed ? 0 : 1;
  const pair = [f.staff[team], f.staff[team+2]];
  const due = ['quiet','ready'].includes(f.state.stage) &&
    ['go-to-work','work'].includes(pair[0].intent.intent);
  if (team && !f.state.nextWatch && !due || pair.every(p => p.signed)) return null;
  for (const who of pair) {
    if (!who.commute) return {op: 'shift-start', who};
    if (!at(who.commute, f.station.room, who.desk)) return {op: 'shift-commute', who};
  }
  const who = pair.find(p => !p.signed);
  return {op: who.intent.scheduled ? 'shift-check-in' : 'shift-wait', who};
}
function project(f, replayed = false) {
  const {head, state: s} = f;
  const roster = rosterStep(f), op = roster?.op, c = s.call;
  const role = person => safetyRole(person.job.roleKey).title;
  const staff = f.staff.map(p => {
    const position = shiftPosition(f,p);
    return {role: role(p), group: p.job.group, duty: safetyRole(p.job.roleKey).duty, slot: p.job.slot,
      startMinute: windows[p.job.group].startMinute, durationMinutes: windows[p.job.group].durationMinutes,
      hired: !!p.assignment, checkedInAt: p.signed?.performed_at ?? null, active: p.active === true,
      commuteMetres: (p.commute?.walked ?? 0)/24, commuteDoors: p.commute?.crossedDoors ?? 0,
      location: position ? {room: position.room.startsWith('road-') ? 'home' : position.room, position: position.position, phase: position.phase,
        walkedMetres: position.walked/24, crossedDoors: position.crossedDoors} : null};
  });
  const relay = s.relay ?? s.closedRelay;
  const capabilities = op ? [op] : shiftActivities(f);
  if (op && !s.nextWatch && !f.staff[0].signed) {
    if (s.stage === 'quiet' || s.stage === 'opening') capabilities.push('reporter-walk');
    if (s.stage === 'ready') capabilities.push('call-help','call-hazard','call-property');
  }
  return {ok: true, formal: false, synthetic: true, clock: 'private-discrete-test-clock',
    worldMs: head.worldMs, motionMs: head.motionMs, selection: f.selection, replayed, stage: s.stage,
    station: f.station.name, staff, team: s.team, capabilities, rosterRole: roster && role(roster.who),
    operator: role(f.operator), responder: role(f.staff.find(p => p.actor.localId === c?.dispatch?.actor) ?? f.field), intakeCount: s.intakeCount, serviceCount: s.serviceCount,
    patrols: s.patrols, wagesPaid: 0, returnedAt: s.returnedAt ?? null,
    call: c ? {number: c.number, kind: c.kind, at: c.at, intakeAt: s.intake?.at, relayAt: relay?.at,
      intakeRole: s.intake?.number === c.number ? role(f.staff[s.intake.by]) : undefined,
      relayRole: relay?.number === c.number ? role(f.staff[relay.by]) : undefined,
      reviewedAt: c.review?.at, dispatchAt: c.dispatch?.dispatchAt, departedAt: c.dispatch?.departedAt,
      arrivedAt: c.dispatch?.arrivedAt, resolvedAt: c.dispatch?.resolvedAt} : null,
    handover: s.handover ?? null, shortStaffed: s.stage === 'queued' && !(f.field.active && f.operator.active),
    released: [0,2].map(index => s.departures?.[index]?.phase === 'arrived')};
}

const prior = (db, id) => single(db, `SELECT op FROM pop_pilot_safety_shift_actions WHERE epoch=? AND request_id=?
 UNION ALL SELECT CASE WHEN json_extract(intent,'$.target.employerId')<>? THEN 'command-apply' ELSE 'shift-apply' END
   FROM pop_pilot_economy_receipts WHERE epoch=? AND request_id=?
 UNION ALL SELECT CASE op WHEN 'start-commute' THEN 'shift-start' WHEN 'wait-for-shift' THEN 'shift-wait'
   ELSE 'shift-commute' END FROM pop_pilot_scene_receipts WHERE epoch=? AND request_id=?
 UNION ALL SELECT 'shift-check-in' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND kind='checkin' AND request_id=?
 LIMIT 1`, epoch, id, unitId, epoch, id, epoch, id, epoch, id);
async function save(f, op, id, {elapsed, actor, reference, point}) {
  const {raw, head: h} = f;
  const feet = point && {room: point.room, position: point.position, walked: point.walked, crossedDoors: point.crossedDoors};
  return single(f.db, `UPDATE pop_pilot_safety_shifts SET revision=revision+1,body=?,request_id=?,op=?,
    elapsed=?,actor_index=?,attendance_id=?,service_ref=?,position=?
    WHERE epoch=? AND revision=? AND body=? AND ` + shiftRealm + `
    AND EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1'
      AND world_version=? AND scene_rev=? AND world_ms=? AND motion_ms=?)
    AND (SELECT count(*) FROM pop_pilot_duty_receipt WHERE epoch_id=? AND kind='checkin')=?
    RETURNING revision`, JSON.stringify(f.state), id, op, elapsed, actor?.job.actorIndex ?? null,
    actor?.signed?.request_id ?? null, reference ?? null, feet ? JSON.stringify(feet) : null,
    epoch, raw.revision, raw.body, epoch, ...marks.map(k => h[k]), epoch, f.staff.filter(p => p.signed).length + f.extraAttendance.length);
}
// The shift and mutual-aid owners already read a consistent frame. Use that
// frame for the next approved roster action instead of fetching it twice.
export async function applyShiftRoster(f,scope,op,requestId) {
  const next = rosterStep(f);
  if (!matchShiftScope(scope) || !next || next.op !== op) return deny('roster-action-unavailable');
  const input = {selection:next.who.job.localId,requestId};
  const result = op === 'shift-apply' ? await f.owners.coordinator.seekWork(f.db,scope,input)
    : await f.owners.scene[sceneActions[op]](input);
  return result.ok ? {ok:true,replayed:result.replayed === true || result.replay === true}
    : deny(result.reason ?? result.code ?? 'shift-action-rejected');
}
export function createShiftPilot(db, scope, api) {
  if (!matchShiftScope(scope)) throw TypeError('independent v2 shift scope required');
  const readFrame = () => readShiftFrame(db, scope, api);
  const latest = async replayed => {
    const f = await readFrame();
    return f ? project(f, replayed) : deny('shift-evidence-unavailable');
  };
  async function action(op, q) {
    if (!q || Object.keys(q).some(k => k !== 'selection' && k !== 'requestId') ||
        typeof q.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,72}$/.test(q.requestId))
      return deny('invalid-command');
    const f = await readFrame();
    if (!f) return deny('shift-evidence-unavailable');
    const old = await prior(db, q.requestId);
    if (old) return old.op === op ? project(f,true) : deny('request-conflict');
    if (q.selection !== f.selection) return deny('snapshot-changed');
    if (!project(f).capabilities.includes(op)) return deny('action-unavailable');
    if (op.startsWith('shift-')) {
      const result = await applyShiftRoster(f,scope,op,q.requestId);
      return result.ok ? latest(result.replayed) : result;
    }
    let transition;
    try { transition = await stepShift(f, op, q.requestId); }
    catch (error) { return deny(/^[a-z-]{1,75}$/.test(error.message) ? error.message : 'shift-action-rejected'); }
    const won = await save(f, op, q.requestId, transition);
    if (!won && (await prior(db, q.requestId))?.op !== op) return deny('snapshot-changed');
    return latest(!won);
  }
  return Object.freeze({view: () => latest(false), action});
}

// The optional, independently marked mutual-aid pilot uses the same bounded
// projection, idempotency keys and atomic shift write. No new public route.
export {project as projectShift, prior as priorShift, save as commitShift};
