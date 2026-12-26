// These operations invoke the existing signal, counter, lost-property and
// public-service authorities. Neither the shared world nor a player is a target.
import {identity, locate} from '../../site/city2d-routine.js';
import {originY, width} from '../../site/city2d-region.js';
import {address, counters, shiftMs} from '../../site/city2d-jobs.js';
import {instruction} from '../../site/city2d-junction.js';
import {calls} from '../../site/city2d-service.js';
import {advanceServices, perform} from './service.mjs';
import {junctionAt, publicOrders, trafficAction} from './traffic.mjs';
import {counterAction, moveObject} from './counters.mjs';
import {civicWorksite} from './world63-occupation-duty-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {pilotSceneAdvance, pilotScenePath, stepMs} from './world63-occupation-pilot-scene.mjs';
import {atDesk, city, insideDoor, sector} from './world63-public-safety-authority.mjs';
import {verifySafetySeat} from './world63-public-safety-workplaces.mjs';
import {at, demand, returnToDesk, startWalk, stationary} from './world63-public-safety-walk.mjs';

const gate = [107, 244], guestCounter = [214, 244], inspection = [107, 297];
const cabinet = city * 12 + sector, same = (a, b) => a?.length === 2 && a[0] === b[0] && a[1] === b[1];
const check = ok => demand(ok, 'field-domain-action-denied');
const spot = v => ({room: v.room, x: v.position[0], y: v.position[1]});
const path = (map, room, a, b, peers) => pilotScenePath(map, room, city, a, b, peers);
const reversed = r => ({...r, pts: r.pts.slice().reverse(), len: r.len.slice().reverse().map(z => r.distance - z)});
const post = job => job.kind === 'inspection' ? inspection : gate;
const services = {traffic: 'traffic-control', guard: 'lost-property-return', inspection: 'fire-inspection'};
function campus(map) {
  const a = address(city, 5), site = civicWorksite(map, {city, sector: 5, plotId: a.id, floor: 1});
  const tile = map.at(a.i * width, originY(a.j)), lot = tile.lots?.find(l => l.plotId === a.id);
  const door = tile.stops?.[a.id]?.slice(0, 2);
  return site && lot && !lot.closed && !lot.site && door?.length === 2 ? {...site, door} : null;
}
function intersection(station) {
  const node = junctionAt(...station.door);
  if (!node || node.road?.avenue) return null;
  const foot = [node.x + node.widths[1] + 32, node.y - node.widths[0] - 32];
  return junctionAt(...foot)?.key === node.key && Math.hypot(node.x - foot[0], node.y - foot[1]) <= 265 ?
    {key: node.key, foot} : null;
}
export function approvedFieldSeat(map, job, spaces) {
  return verifySafetySeat(map, city, {kind: job.branch, key: job.roleKey, desk: post(job)}, spaces);
}
export function surveyField(map, station, job) {
  if (!path(map, station.room, atDesk, post(job))) return null;
  if (job.kind === 'inspection') {
    const school = campus(map), route = school && path(map, 'street', station.door, school.door);
    if (!route || !path(map, station.room, inspection, insideDoor) || !path(map, school.room, insideDoor, atDesk)) return null;
    return {school, route};
  }
  if (!path(map, station.room, gate, insideDoor)) return null;
  if (job.kind === 'guard') return path(map, station.room, insideDoor, guestCounter) && {guestCounter};
  const crossing = intersection(station);
  return crossing && path(map, 'street', station.door, crossing.foot) && {crossing};
}
export function validField(f) {
  const {state: s, survey, job, station, map} = f;
  if (![0, 1].includes(s.supplied) || ![0, 1].includes(s.available)) return false;
  const isFire = job.kind === 'inspection', guard = job.kind === 'guard';
  if (isFire) {
    const school = campus(map), r = survey.route;
    if (!school || survey.school?.plotId !== school.plotId || school.room !== survey.school.room ||
        !same(school.door, survey.school.door) || r?.room !== 'street' ||
        !same(r.pts[0], station.door) || !same(r.pts.at(-1), school.door)) return false;
  } else if (guard) {
    if (!same(survey.guestCounter, guestCounter)) return false;
  } else {
    const x = intersection(station);
    if (!x || x.key !== survey.crossing?.key || !same(x.foot, survey.crossing.foot)) return false;
  }
  if (s.stage === 'open') return !s.unit && !s.event && !s.service && s.available === s.supplied;
  if (!s.event || !s.unit || !s.person || !s.supplied || !s.opener || !s.event.startedAt) return false;
  if (!guard && (s.visitor || s.borrower || s.lost?.length)) return false;
  const custody = [s.person.carried, s.borrower?.carried, ...(s.lost ?? [])].filter(Boolean);
  if (s.available + custody.length + Number(!!s.kit) !== s.supplied ||
      (s.kit && !isFire) || custody.some(o => o.firm !== cabinet || o.ticket !== s.event.ticket ||
        o.ticket !== s.checkouts || o.missing)) return false;
  if ((s.stage === 'done') !== Boolean(s.service)) return false;
  if (s.service && (s.service.service !== services[job.kind] || s.service.payable !== false ||
      s.service.performedAt !== s.event.performedAt || !at(s.unit, station.room, atDesk) ||
      s.unit.crossedDoors !== (isFire ? 4 : 2) || s.available !== s.supplied ||
      s.event.returnedAt <= s.event.performedAt)) return false;
  return true;
}

export function fromResidence(f, actor, target) {
  const {map, station} = f, e = readLocalResidentEvidence({city, localId: actor.localId});
  demand(e.ok && e.home.plotId === actor.homePlotId && !e.mapIdentity.student, 'invalid-residence');
  const rest = locate(map, identity(actor.localId), e.routineProof.sampleWorldMs, [], {}, false);
  demand(rest?.room === e.home.room, 'invalid-home-origin');
  const start = [rest.x, rest.y];
  return {...startWalk(stationary(rest.room, start), [path(map, rest.room, start, insideDoor, f.peers),
    path(map, 'street', e.home.door, station.door, f.peers), path(map, station.room, insideDoor, target, f.peers)]),
    phase: 'home-interior'};
}
function indoors(f, dest) {
  const {unit} = f.state;
  return startWalk(unit, [path(f.map, unit.room, unit.position, dest, f.peers)]);
}
function depart(f, unit, dest) {
  const {map, station} = f;
  return startWalk(unit, [path(map, station.room, unit.position, insideDoor, f.peers),
    path(map, 'street', station.door, dest, f.peers)]);
}

// A temporary adapter over this shift's sole approved stock and appointment.
// Only the counter owner changes vest custody. No balance or player IDs exist.
function world(f) {
  const {state: s, head, actor, station} = f;
  const p = s.person;
  p.work.elapsed = head.worldMs - f.attendance.performed_at;
  return {now: head.worldMs, tick: Math.floor(head.worldMs / shiftMs), people: {[actor.localId]: p},
    firms: {[cabinet]: {sector, city, name: station.name, owner: null, open: true, sealed: 0,
      onShelf: s.available, checkouts: s.checkouts ?? 0}},
    lostObjects: s.lost ?? [], objectNumber: s.objectNumber ?? 0, trafficOrders: s.orders ?? []};
}
function counter(f, borrow, visitor = false) {
  const {state: s, station} = f, w = world(f), v = visitor ? s.visitor : s.unit;
  const p = visitor ? s.borrower : s.person, actor = visitor ? f.guest : f.actor;
  demand(at(v, station.room, visitor ? guestCounter : gate) && Math.hypot(v.position[0] - 166,
    v.position[1] - 236) <= 65 && (borrow ? s.available === 1 && !s.event.ticket :
    p.carried?.ticket === s.event.ticket && s.available === 0), 'cabinet-evidence-required');
  counterAction(w, p, {firm: cabinet, choice: borrow ? 'borrow' : 'return', ticket: s.event.ticket},
    check, () => {}, actor.localId, spot(v));
  s.checkouts = w.firms[cabinet].checkouts;
  s.available = w.firms[cabinet].onShelf;
  if (borrow) {
    demand(p.carried?.ticket === s.checkouts && !p.carried.missing && !s.available, 'loan-unverified');
    Object.assign(s.event, {ticket: p.carried.ticket, item: counters[sector][1], issuedAt: w.now});
  } else {
    demand(!p.carried && s.available === s.supplied, 'cabinet-return-unverified');
    s.event.restockedAt = w.now;
  }
}
function handleObject(f, drop) {
  const {state: s, station} = f, e = s.event, w = world(f);
  const v = drop ? s.visitor : s.unit, person = drop ? s.borrower : s.person;
  demand(at(v, 'street', station.door) && (drop ? !e.object && person.carried?.ticket === e.ticket :
    e.object && w.lostObjects.length === 1 && w.lostObjects[0].ticket === e.ticket &&
    w.lostObjects[0].until > w.tick && s.visitor.crossedDoors === 4 && s.visitor.phase === 'arrived'),
    'gate-custody-required');
  moveObject(w, person, drop ? {type: 'setDown', firm: cabinet, ticket: e.ticket} :
    {type: 'pickUp', number: e.object}, spot(v), check);
  s.lost = w.lostObjects;
  s.objectNumber = w.objectNumber;
  if (drop) {
    demand(!person.carried && s.lost.length === 1 && s.lost[0].ticket === e.ticket, 'gate-drop-unverified');
    Object.assign(e, {object: s.lost[0].number, droppedAt: w.now});
  } else {
    demand(person.carried?.found && person.carried.ticket === e.ticket && !s.lost.length, 'gate-pickup-unverified');
    e.recoveredAt = w.now;
  }
}
function direct(f, begin) {
  const {state: s, survey: {crossing}, actor, head} = f, e = s.event, w = world(f);
  demand(at(s.unit, 'street', crossing.foot) && s.unit.crossedDoors === 1 &&
    s.person.carried?.ticket === e.ticket, 'junction-or-equipment-missing');
  const node = junctionAt(...s.unit.position);
  demand(node?.key === crossing.key, 'junction-changed');
  const signal = () => instruction(node, w.now, publicOrders(w), [], head.motionMs);
  if (!begin) {
    const active = signal();
    demand(active.mode === '东西放行' && active.lights[0] === 2 && active.lights[1] === 0 &&
      e.clearingAt + 100000 <= w.now && s.person.work.post?.key === node.key, 'signal-not-active');
    e.active = active;
  }
  const [amount] = trafficAction(w, actor.localId, s.person, {op: begin ? '东西放行' : '恢复自动'},
    spot(s.unit), check);
  const status = signal();
  demand(amount === 0 && (begin ? status.mode === '清空路口' && publicOrders(w).length === 1 :
    status.mode === '自动' && !publicOrders(w).length && !s.person.work.post), 'signal-transition-unverified');
  s.orders = w.trafficOrders;
  if (begin) Object.assign(e, {junction: node.key, clearingAt: w.now});
  else Object.assign(e, {restored: status.mode, performedAt: w.now});
}
function inspect(f) {
  const {state: s, survey, head, map, station, actor} = f;
  demand(at(s.unit, station.room, inspection) && s.available === 1 && !s.mission &&
    path(map, station.room, inspection, insideDoor) && path(map, survey.school.room, insideDoor, atDesk),
    'inspection-access-unverified');
  // Use the current public-service event, without manufacturing a trigger,
  // attendance for a pupil, a full district success or another paid job.
  const w = {tick: Math.floor(head.worldMs / shiftMs), districts: Array.from({length: city + 1}, () => ({}))};
  advanceServices(w, () => {});
  const call = w.districts[city].call;
  demand(call?.kind === 3 && calls[call.kind].sector === survey.school.sector &&
    call.start === w.tick && !call.result, 'campus-event-unavailable');
  perform(w, s.person, actor.localId, {type: 'enlist', city, branch: 2, role: 3}, check, () => {});
  s.mission = call;
  Object.assign(s.event, {mission: call.id, venue: survey.school.place, inspectionAt: head.worldMs,
    exit: station.plotId, kitCount: s.available});
}
function assist(f) {
  const {state: s, actor, survey: {school}, head} = f, p = s.person, call = s.mission;
  const w = {now: head.worldMs, tick: Math.floor(head.worldMs / shiftMs),
    people: {[actor.localId]: p}, districts: {[city]: {call}}, firms: {}};
  demand(at(s.unit, school.room, atDesk) && s.unit.crossedDoors === 2 && s.kit &&
    call?.id === s.event.mission && call.kind === 3 && call.due > w.tick &&
    !call.people[actor.localId] && p.unit?.branch === 2 && p.unit.role === 3, 'campus-or-kit-missing');
  const before = p.energy;
  perform(w, p, actor.localId, {type: 'assist', city, call: call.id}, check, () => {});
  const receipt = call.people[actor.localId];
  demand(receipt?.enlisted && receipt.points === 2 && receipt.branch === 2 && call.progress[2] === 2 &&
    !call.result && p.energy === before - 5, 'inspection-service-unverified');
  Object.assign(s.event, {performedAt: w.now, task: calls[call.kind].actions[2], progress: call.progress.slice(),
    energyUsed: before - p.energy, districtClosed: false, crossedExits: s.unit.crossedDoors});
}

const transitions = {open: 'open-post', intersection: 'direct-traffic', directing: 'restore-signal',
  visitorCounter: 'lend-vest', visitorGate: 'leave-item', visitorHome: 'check-entrance',
  found: 'recover-item', cabinet: 'return-vest', store: 'issue-kit', campus: 'start-session',
  teaching: 'complete-session', returned: 'restock-kit', reception: 'sign-return'};
const arrivals = {toPost: 'post', toSignal: 'intersection', visitorIn: 'visitorCounter', visitorOut: 'visitorGate',
  goingHome: 'visitorHome', toGate: 'found', toCabinet: 'cabinet',
  toSchool: 'campus', toStation: 'returned', toDesk: 'reception'};
const byJob = {traffic: 'issue-vest', guard: 'admit-visitor', inspection: 'inspect-station'};
const movingGuest = stage => ['visitorIn', 'visitorOut', 'goingHome'].includes(stage);
export const fieldOperations = Object.freeze([...Object.values(transitions), ...Object.values(byJob),
  'walk-field', 'walk-visitor']);
export function nextFieldAction(f) {
  const {stage, supplied} = f.state;
  if (!f.attendance || !supplied || stage === 'done') return null;
  if (stage === 'post') return byJob[f.job.kind];
  if (arrivals[stage]) return movingGuest(stage) ? 'walk-visitor' : 'walk-field';
  return transitions[stage];
}

export function stepField(f, op) {
  const {state: s, station, map, head, job, survey, attendance} = f, e = s.event;
  const now = head.worldMs, fire = job.kind === 'inspection';
  demand(op === nextFieldAction(f) && attendance && attendance.shift_start + shiftMs > now, 'field-action-unavailable');
  if (op === 'open-post') {
    demand(at(f.commute, station.room, atDesk) && !s.unit && s.available, 'field-attendance-required');
    s.opener = attendance.request_id;
    s.unit = stationary(station.room, atDesk);
    s.person = {firm: fire ? null : cabinet, energy: 100, work: {elapsed: now - attendance.performed_at}};
    s.event = {startedAt: now};
    s.unit = indoors(f, post(job));
    s.stage = 'toPost';
  } else if (arrivals[s.stage]) {
    const guest = movingGuest(s.stage), key = guest ? 'visitor' : 'unit';
    const next = pilotSceneAdvance(map, s[key], [guest ? s.unit : s.visitor, ...(f.peers ?? [])].filter(Boolean), head);
    demand(next.waitMs < 600000, 'field-route-blocked');
    s[key] = next;
    if (next.phase === 'arrived') s.stage = arrivals[s.stage];
    return stepMs;
  } else if (op === 'issue-vest') {
    counter(f, true);
    s.unit = depart(f, s.unit, survey.crossing.foot);
    s.stage = 'toSignal';
  } else if (op === 'direct-traffic') {
    direct(f, true);
    s.stage = 'directing';
    return 120000;
  } else if (op === 'restore-signal') {
    direct(f, false);
    s.unit = returnToDesk({map, station, desk: gate, peers:f.peers}, s.unit);
    s.stage = 'toCabinet';
  } else if (op === 'admit-visitor') {
    demand(at(s.unit, station.room, gate) && f.guest && !s.visitor, 'guard-or-visitor-missing');
    s.visitor = fromResidence({...f,peers:[s.unit,...(f.peers ?? [])]}, f.guest, guestCounter);
    s.borrower = {};
    s.stage = 'visitorIn';
  } else if (op === 'lend-vest') {
    demand(at(s.unit, station.room, gate) && s.visitor.crossedDoors === 2, 'entrance-not-staffed');
    counter(f, true, true);
    s.homeRoute = s.visitor.segments.slice(0, 2).reverse().map(reversed);
    s.visitor = depart({...f,peers:[s.unit,...(f.peers ?? [])]}, s.visitor, station.door);
    s.stage = 'visitorOut';
  } else if (op === 'leave-item') {
    handleObject(f, true);
    s.visitor = startWalk(s.visitor, s.homeRoute);
    delete s.homeRoute;
    s.stage = 'goingHome';
  } else if (op === 'check-entrance') {
    demand(at(s.unit, station.room, gate) && at(s.visitor, f.guest.homePlotId + ':1',
      s.visitor.segments.at(-1).pts.at(-1)) && s.visitor.crossedDoors === 4, 'visitor-not-home');
    s.unit = depart(f, s.unit, station.door);
    s.stage = 'toGate';
  } else if (op === 'recover-item') {
    handleObject(f, false);
    s.unit = returnToDesk({map, station, desk: gate, peers:f.peers}, s.unit);
    s.stage = 'toCabinet';
  } else if (op === 'return-vest') {
    counter(f, false);
    if (job.kind === 'guard') {
      demand(e.recoveredAt > e.droppedAt && e.recoveredAt < now && !s.borrower.carried, 'custody-unverified');
      e.performedAt = now;
    }
    s.unit = indoors(f, atDesk);
    s.stage = 'toDesk';
  } else if (op === 'inspect-station') {
    inspect(f);
    // Only the inspector's own assigned kit is present. The central
    // equipment desk is reserved for the separate safety-inspector role.
    s.stage = 'store';
    return 60000;
  } else if (op === 'issue-kit') {
    demand(at(s.unit, station.room, inspection) && e.inspectionAt < now &&
      s.available === 1 && !s.kit, 'inspection-stock-missing');
    s.available--; s.kit = true; e.issuedAt = now;
    s.unit = startWalk(s.unit, [path(map, station.room, inspection, insideDoor), survey.route,
      path(map, survey.school.room, insideDoor, atDesk)]);
    s.stage = 'toSchool';
  } else if (op === 'start-session') {
    demand(s.kit && at(s.unit, survey.school.room, atDesk) && s.unit.crossedDoors === 2, 'campus-not-reached');
    e.sessionAt = now;
    s.stage = 'teaching';
    return 120000;
  } else if (op === 'complete-session') {
    demand(e.sessionAt + 120000 <= now && !e.performedAt, 'session-too-early');
    assist(f);
    s.unit = startWalk(s.unit, s.unit.segments.slice().reverse().map(reversed));
    s.stage = 'toStation';
  } else if (op === 'restock-kit') {
    demand(at(s.unit, station.room, inspection) && s.unit.crossedDoors === 4 && e.performedAt < now &&
      s.kit && !s.available, 'inspection-kit-return-unverified');
    s.available++; s.kit = false; e.restockedAt = now;
    s.unit = indoors(f, atDesk);
    s.stage = 'toDesk';
  } else {
    demand(op === 'sign-return' && at(s.unit, station.room, atDesk) && !s.service &&
      s.unit.crossedDoors === (fire ? 4 : 2) && e.startedAt <= e.issuedAt &&
      e.issuedAt < e.performedAt && e.performedAt <= e.restockedAt && e.restockedAt < now &&
      s.available === s.supplied, 'field-return-unverified');
    e.returnedAt = now;
    const service = services[job.kind];
    s.service = {service, phase: 'completed', performedAt: e.performedAt,
      reference: 'field:' + service + ':' + attendance.shift_start, completedShift: false,
      payable: false, dispatchEligible: false};
    s.stage = 'done';
  }
  return 0;
}
