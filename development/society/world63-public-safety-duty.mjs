// The shared pilot owns real movement and the national map. Keep the
// full-journey/return and single-assignment constraints of #425, including
// the interior legs. A clock tick or street proximity alone cannot arrive.
import {legalAction, policeFieldAttendance, policeHasFieldAssignment} from './legal.mjs';
import {pilotSceneAdvance, pilotScenePath, stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {overlayDutyScene, readDutySceneMember} from './world63-occupation-duty-scene.mjs';
import {policeCaseEvent, readOccupationServiceEvent} from './world63-occupation-service-event.mjs';
import {identity, locate} from '../../site/city2d-routine.js';
import {address, shiftMs} from '../../site/city2d-jobs.js';
import {originY, width} from '../../site/city2d-region.js';
import {atDesk, city, insideDoor, reporter, sector} from './world63-public-safety-authority.mjs';

import {demand, at, stationary, startWalk, responseTarget, returnToDesk} from './world63-public-safety-walk.mjs';
import {responseChoices, responseCommands, stepResponse} from './world63-public-safety-response.mjs';

function residentJourney({map, citizen}) {
  const r = readLocalResidentEvidence({city, localId: reporter});
  demand(r.ok && r.home.plotId === citizen.homePlotId && !r.mapIdentity.student, 'reporter-home-unverified');
  const rest = locate(map, identity(reporter), r.routineProof.sampleWorldMs, [], {}, false);
  demand(rest?.room === r.home.room, 'reporter-location-unverified');
  const spot = stationary(rest.room, [rest.x, rest.y]);
  return startWalk(spot, [
    pilotScenePath(map, spot.room, city, spot.position, insideDoor),
    pilotScenePath(map, 'street', city, r.home.door, r.home.door)
  ]);
}

function patrolCheckpoint(map) {
  const hall = address(city, 0);
  const t = map.at(hall.i * width, originY(hall.j));
  const door = t.stops[hall.id]?.slice(0, 2);
  demand(door && t.lots.some(l => l.plotId === hall.id && l.city === city &&
    l.sector === 0 && !l.closed && !l.site), 'patrol-checkpoint-unavailable');
  return door;
}
function stationExit({map, station, desk = atDesk, peers = []}, unit) {
  demand(at(unit, station.room, desk), 'not-at-police-desk');
  return startWalk(unit, [
    pilotScenePath(map, station.room, city, unit.position, insideDoor, peers),
    pilotScenePath(map, 'street', city, station.door, station.door)
  ]);
}
function readersFor({head: h, employee: i, assignment: a, station, attendance, state, desk = atDesk}) {
  const id = {id: i.id, cid: i.cid, generation: i.generation};
  const point = state.unit ?? stationary(station.room, desk);
  return {
    readIdentity: () => ({...h, ...i, ...id, blocked: i.blocked}),
    readAssignment: () => ({...h, ...id, ...a, confirmed: true, revision: a.assignmentRevision,
      employerRevision: a.employerContractRevision}),
    readEmployer: () => ({...h, id: a.employerId, revision: a.employerContractRevision,
      open: a.employerOpen, city, sector, site: a.site, roles: [a.roleKey], shifts: a.shifts}),
    readPresence: () => ({...h, ...id, source: 'authoritative-scene', sampleWorldMs: h.worldMs,
      room: point.room, city, position: point.position}),
    readAttendance: () => ({...h, ...id, source: 'employer-attendance', active: true,
      employerId: attendance.employer_id, assignmentRevision: attendance.assignment_rev,
      employerRevision: attendance.employer_rev, shiftStart: attendance.shift_start,
      checkedInAt: attendance.performed_at})
  };
}
const sceneQuery = f => ({index: f.employee.actorIndex, epochId: f.head.epochId,
  expectedVersion: f.head.worldVersion, worldMs: f.head.worldMs});
function currentOfficer(f) {
  demand(f.attendance, 'no-on-duty-officer');
  const row = readDutySceneMember(f.map, sceneQuery(f), readersFor(f));
  demand(row.ok && row.intent === 'work' && row.shiftStart === f.attendance.shift_start, 'off-shift');
  return row;
}
// The scene owner supplies viewport and nearby ordinary rows. No remote
// agents are generated or added to the map. Remove any stale routine copy
// even if the actual officer is in another room.
export function overlaySafetyOfficer(frame, {room, bounds}, ordinary) {
  if (!frame.attendance) return ordinary;
  const q = {...sceneQuery(frame), city, room, bounds};
  return overlayDutyScene(frame.map, q, [q.index], readersFor(frame), ordinary);
}

function spot(who) {
  return {room: who.room, x: Math.round(who.position[0]), y: Math.round(who.position[1])};
}

// A small private projection into the game's existing legalAction contract.
// The final flag enables the same numbered-case checks in this disposable
// state. There is no access to the production society or any player record.
function caseWorld(f) {
  const {state: s, head: h, citizen, employee: i, assignment: a, attendance: c} = f;
  const people = {[reporter]: {cid: citizen.cid, generation: citizen.generation, policeCall: s.call}};
  const firms = {};
  if (c) {
    const officer = i.localId, role = /^base:([0-4])$/.exec(a.roleKey)?.[1];
    demand(role != null, 'not-a-police-assignment');
    const firm = city * 12 + sector, onSite = currentOfficer(f).confirmedOnDuty;
    firms[firm] = {city, sector, open: a.employerOpen, staff: [officer]};
    people[officer] = {cid: i.cid, generation: i.generation, firm, role: Number(role), work: {
      elapsed: h.worldMs - c.performed_at, last: h.worldMs, offSite: !onSite,
      ...(s.dispatchLink && {policeDispatch: s.dispatchLink})
    }};
  }
  return {now: h.worldMs, policeDeskSeq: s.lastNumber ?? 0, people, firms};
}
function executeCase(f, op, kind) {
  const {state: s, head} = f, world = caseWorld(f);
  const officer = f.employee.localId, actor = op === 'call' ? reporter : officer;
  const who = actor === reporter ? s.caller : s.unit;
  demand(who && world.people[actor], 'no-assigned-actor');
  // Revision 1 is the immutable synthetic clock policy for this pilot epoch;
  // all actual world/motion samples come from the persisted common duty head.
  const clock = {protocol: 'world63-dual-phase-v1', revision: 1, motionMs: head.motionMs};
  legalAction(world, actor, world.people[actor], {op, kind, number: s.call?.number},
    spot(who), [], ok => demand(ok, 'case-action-refused'), () => {}, true, clock);
  s.call = world.people[reporter].policeCall;
  demand(s.call?.number > 0 && s.call.location?.room === 'street', 'outside-jurisdiction');
  s.lastNumber = world.policeDeskSeq;
  s.dispatchLink = world.people[officer]?.work?.policeDispatch ?? null;
  if (op === 'dispatchCall') s.call.dispatch.principalKind = 'npc';
}
function fieldPresence(f) {
  const world = caseWorld(f), officer = f.employee.localId;
  return policeHasFieldAssignment(world, officer) && policeFieldAttendance(world, officer, spot(f.state.unit));
}
async function verifyCompletion(f, requestId) {
  const {head: h, state: s} = f, duty = currentOfficer(f);
  const event = policeCaseEvent(s.call, {id: duty.employerId, city, sector}, h.worldMs);
  demand(event?.phase === 'completed' && event.at === h.worldMs, 'unverified-call-event');
  const proof = {...h, id: duty.id, cid: duty.cid, generation: duty.generation, source: 'service-owner',
    principalKind: 'npc', kind: event.kind, participation: 'responder', reference: event.reference,
    receiptId: 'scene:' + requestId, employerId: duty.employerId, roleKey: duty.roleKey,
    assignmentRevision: duty.assignmentRevision, employerRevision: duty.employerRevision,
    shiftStart: duty.shiftStart, reachedAt: event.reachedAt, performedAt: event.at,
    verifiedAtScene: at(s.unit, 'street', s.target) && s.unit.walked > 0};
  const verified = await readOccupationServiceEvent(duty, 'police-case', {
    readHead: f.readHead, readPerformer: () => proof,
    readEvent: () => ({...h, source: 'service-owner', event})
  });
  demand(verified.ok && !verified.payable, 'service-attribution-failed');
  return {verified, reference: event.reference};
}

const byStage = Object.freeze({
  quiet: ['reporter-walk'], opening: ['reporter-walk'],
  ready: ['call-help', 'call-property', 'call-hazard'],
  queued: ['review-call'], reviewed: ['dispatch-call'], assigned: ['exit-station'],
  door: ['depart-call'], travelling: ['walk-field'], scene: ['arrive-call'],
  arrived: ['assist-call'], assisted: ['resolve-call'], closed: ['return-station'],
  returning: ['walk-back'], desk: ['sign-return'], patrolling: ['walk-patrol'],
  inspecting: ['log-patrol']
});
export const safetyOperations = Object.freeze([...new Set([...Object.values(byStage).flat(),
  'start-patrol', 'call-fire', 'call-flood', ...responseCommands])]);
export function safetyActions(f) {
  const {state: s, head: h, attendance: c} = f;
  if (s.stage === 'quiet' && c && h.worldMs + 1200000 < c.shift_start + shiftMs)
    return [...byStage.quiet, 'start-patrol'];
  if (s.stage === 'quiet' || s.stage === 'opening') return byStage[s.stage];
  if (s.stage === 'ready') {
    const options = !s.call || h.worldMs >= s.call.at + 180000 ? [...byStage.ready] : [];
    if (options.length && s.response?.stage === 'standby') {
      if (s.response.stock.fire && s.response.roleKey === 'extra:firefighter') options.push('call-fire');
      if (s.response.stock.flood) options.push('call-flood');
    }
    if (c && h.worldMs + 1200000 < c.shift_start + shiftMs) options.push('start-patrol');
    return options;
  }
  if (!c || s.stage === 'queued' && h.worldMs + 1200000 >= c.shift_start + shiftMs) return [];
  if (s.stage === 'arrived' && s.call.emergency && !s.call.supportedAt) {
    return fieldPresence(f) ? responseChoices(f) : [];
  }
  return byStage[s.stage] ?? [];
}
function advance(f) {
  const s = f.state;
  s.unit = pilotSceneAdvance(f.map, s.unit, [s.caller, ...(f.peers ?? [])].filter(Boolean), f.head);
  demand(s.unit.waitMs < 240000, 'path-obstructed');
}
function prepareOfficer(f) {
  const {state: s, station, desk = atDesk} = f;
  // A first position is backed by the committed, physically verified desk
  // arrival and the same assignment's check-in (checked by readSafetyFrame).
  s.unit ??= stationary(station.room, desk);
  demand(currentOfficer(f).confirmedOnDuty && at(s.unit, station.room, desk), 'not-at-duty-station');
  s.unit = stationary(station.room, desk);
}

// Only mutate the private snapshot. The owner publishes a transition iff the
// revision, clock, identity, pay authority, prior movement and duty still match.
export async function stepSafety(f, op, requestId) {
  const {map, station, state: s, desk = atDesk} = f, officer = f.employee.localId;
  demand(safetyActions(f).includes(op), 'action-unavailable');
  if (op === 'reporter-walk') {
    const resident = s.caller ?? residentJourney(f);
    s.caller = pilotSceneAdvance(map, resident, [], f.head);
    s.stage = s.caller.phase === 'arrived' ? 'ready' : 'opening';
    return stepMs;
  }
  if (op.startsWith('call-')) {
    demand(s.caller.phase === 'arrived' && s.caller.room === 'street' &&
      s.caller.crossedDoors === 1 && s.caller.walked > 0, 'reporter-not-outside');
    const alert = op === 'call-fire' ? 'fire' : op === 'call-flood' ? 'flood' : null;
    executeCase(f, 'call', alert ? alert === 'fire' ? 'hazard' : 'help' : op.slice(5));
    if (alert) {
      s.call.emergency = alert;
      s.response.incident = {number: s.call.number, kind: alert, reportedAt: s.call.at};
      s.response.stage = 'requested';
    }
    delete s.returnedAt;
    s.stage = 'queued';
    return 0;
  }
  if (op === 'review-call') {
    prepareOfficer(f);
    executeCase(f, 'reviewCall');
    s.stage = 'reviewed';
    return 0;
  }
  if (op === 'dispatch-call') {
    demand(!s.dispatchLink && !s.call.dispatch, 'already-dispatched');
    executeCase(f, 'dispatchCall');
    s.target = responseTarget(map, station, s.caller.position);
    s.mission = 'call';
    s.unit = stationExit(f, s.unit);
    s.stage = 'assigned';
    return 0;
  }
  if (op === 'exit-station') {
    advance(f);
    if (at(s.unit, 'street', station.door) && s.unit.crossedDoors === 1) s.stage = 'door';
    return stepMs;
  }
  if (op === 'depart-call') {
    demand(at(s.unit, 'street', station.door) && fieldPresence(f), 'departure-unverified');
    executeCase(f, 'departCall');
    s.unit = startWalk(s.unit, [pilotScenePath(map, 'street', city, station.door, s.target)]);
    s.stage = 'travelling';
    return 0;
  }
  if (op === 'walk-field') {
    demand(fieldPresence(f), 'field-assignment-expired');
    advance(f);
    demand(fieldPresence(f), 'outside-field-area');
    if (at(s.unit, 'street', s.target)) s.stage = 'scene';
    return stepMs;
  }
  if (op === 'arrive-call') {
    demand(at(s.unit, 'street', s.target) && fieldPresence(f), 'arrival-unverified');
    executeCase(f, 'arriveCall');
    s.stage = 'arrived';
    return 0;
  }
  if (op.startsWith('crew-')) return stepResponse(f, op, requestId);
  if (op === 'assist-call') {
    demand(at(s.unit, 'street', s.target) && fieldPresence(f), 'scene-unverified');
    demand(!s.call.emergency || s.call.supportedAt && s.response?.stage === 'standby' &&
      s.response.incident?.number === s.call.number && s.response.service?.performedAt === s.call.supportedAt,
      'specialist-service-unverified');
    s.call.assistance = {at: f.head.worldMs, kind: s.call.kind, actor: officer};
    s.stage = 'assisted';
    return 120000;
  }
  if (op === 'resolve-call') {
    const a = s.call.assistance;
    demand(a?.actor === officer && a.kind === s.call.kind && a.at >= s.call.dispatch.arrivedAt &&
      f.head.worldMs - a.at >= 120000 && fieldPresence(f), 'assistance-not-complete');
    executeCase(f, 'resolveCall');
    s.service = await verifyCompletion(f, requestId);
    s.serviceCount++;
    s.stage = 'closed';
    return 0;
  }
  if (op === 'start-patrol') {
    prepareOfficer(f);
    demand(!s.dispatchLink, 'officer-unavailable');
    s.target = patrolCheckpoint(map);
    s.mission = 'patrol';
    s.unit = startWalk(s.unit, [
      pilotScenePath(map, station.room, city, desk, insideDoor, f.peers),
      pilotScenePath(map, 'street', city, station.door, s.target)
    ]);
    delete s.returnedAt;
    s.stage = 'patrolling';
    return 0;
  }
  if (op === 'walk-patrol') {
    advance(f);
    if (at(s.unit, 'street', s.target) && s.unit.crossedDoors === 1) s.stage = 'inspecting';
    return stepMs;
  }
  if (op === 'log-patrol' || op === 'return-station') {
    if (op === 'log-patrol') {
      demand(at(s.unit, 'street', patrolCheckpoint(map)) && !s.dispatchLink,
        'patrol-checkpoint-missing');
      s.patrolCount++;
    } else {
      demand(s.service?.verified.ok && !s.dispatchLink && s.call.dispatch.resolvedAt != null,
        'active-case-must-close');
    }
    s.unit = returnToDesk(f, s.unit);
    s.stage = 'returning';
    return op === 'log-patrol' ? 60000 : 0;
  }
  if (op === 'walk-back') {
    advance(f);
    if (at(s.unit, station.room, desk) && s.unit.crossedDoors === 2) s.stage = 'desk';
    return stepMs;
  }
  demand(op === 'sign-return' && currentOfficer(f).confirmedOnDuty &&
    at(s.unit, station.room, desk) && s.unit.crossedDoors === 2 && !s.dispatchLink,
    'return-not-confirmed');
  s.returnedAt = f.head.worldMs;
  s.stage = s.caller ? 'ready' : 'quiet';
  return 0;
}
