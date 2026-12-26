import {caseDesk} from './legal.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {pilotSceneAdvance, pilotScenePath, stepMs} from './world63-occupation-pilot-scene.mjs';
import {city, insideDoor, reporter, sector} from './world63-public-safety-authority.mjs';
import {safetyActions, stepSafety} from './world63-public-safety-duty.mjs';
import {at, demand, startWalk, stationary} from './world63-public-safety-walk.mjs';

export function shiftPosition(f, p) {
  return f.state.departures?.[p.job.index] ?? (p === f.field && f.state.unit || p.commute);
}
const posted = (f, p) => p.active && at(shiftPosition(f, p), f.station.room, p.desk);
const atBase = f => posted(f, f.operator) && posted(f, f.field) && !f.state.dispatchLink;
function canTransfer(f) {
  const s = f.state;
  return s.team === 0 && s.patrols[0] > 0 && !s.handover && atBase(f) &&
    f.staff.every(p => posted(f, p)) && (['quiet','ready'].includes(s.stage) ||
      s.stage === 'queued' && s.intake?.number === s.call?.number && !s.relay);
}
function watchTarget(f) {
  // A bounded watch advances only the private common clock. It never
  // fabricates field movement, paid time or a completed service.
  return f.state.team === 0 ? f.staff[1].intent.shiftStart - 1800000 : f.staff[0].signed.shift_start + shiftMs;
}
function releasedPerson(f) {
  if (!f.state.team || !['quiet','ready'].includes(f.state.stage) || f.head.worldMs < watchTarget(f)) return null;
  return [f.staff[0], f.staff[2]].find(p => f.state.departures?.[p.job.index]?.phase !== 'arrived');
}
export function shiftActivities(f) {
  const {state: s} = f;
  if (s.handover && !s.handover.acceptedAt) return ['accept-handover'];
  if (!posted(f, f.operator) || !f.field.active) return [];
  const old = releasedPerson(f);
  if (old) return [s.departures?.[old.job.index] ? 'walk-home' : 'release-watch'];
  const handoff = canTransfer(f) ? ['offer-handover'] : [];
  if (s.stage === 'queued') {
    if (!s.intake) return ['intake-call'];
    if (!s.relay) return [...handoff, 'relay-call'];
  }
  const choices = [...handoff, ...safetyActions(f)];
  if (['quiet','ready'].includes(s.stage) && atBase(f) && s.patrols[s.team] && f.head.worldMs < watchTarget(f))
    choices.push('advance-watch');
  return choices;
}

// caseDesk normally reads recent vehicle-free presence from the game. The
// isolated adapter supplies only the stationary worker verified at this head.
async function verifyQueue(f, worker) {
  demand(posted(f, worker), 'operator-not-at-desk');
  const {head: h, citizen, state: s} = f, id = worker.actor.localId;
  const firm = city * 12 + sector;
  const world = {now: h.worldMs, firms: {[firm]: {city, sector, open: true, staff: [id]}}, people: {
    [reporter]: {cid: citizen.cid, generation: citizen.generation, policeCall: s.call},
    [id]: {cid: worker.actor.cid, generation: worker.actor.generation, firm, role: Number(worker.job.roleKey.slice(5)),
      work: {elapsed: h.worldMs - worker.signed.performed_at, last: h.worldMs, offSite: false}}
  }};
  const presence = {prepare(query) {
    demand(query.includes('FROM society_presence'), 'unexpected-case-query');
    return {bind(who) {
      const v = shiftPosition(f, worker);
      return {first: () => who === id && posted(f, worker) ?
        {room: v.room, x: v.position[0], y: v.position[1]} : null};
    }};
  }};
  const desk = await caseDesk(presence, world, id, {worldMs: h.worldMs, paused: false}, true);
  demand(desk.atScene && desk.reviewQueue?.some(c => c.number === s.call.number && c.at === s.call.at),
    'case-outside-local-queue');
}
function depart(f, p) {
  const v = p.commute, room = f.station.room, home = v.segments[0], road = v.segments[1];
  demand(!p.active && p.signed && at(v, room, p.desk) && v.crossedDoors === 2 &&
    road.room === 'street' && home.room !== 'street', 'release-unverified');
  const peers = f.staff.filter(x => x !== p).map(x => shiftPosition(f,x));
  return startWalk(stationary(room, p.desk), [
    pilotScenePath(f.map, room, city, p.desk, insideDoor, peers),
    pilotScenePath(f.map, 'street', city, f.station.door, road.pts[0], [f.state.caller].filter(Boolean)),
    pilotScenePath(f.map, home.room, city, insideDoor, home.pts[0])
  ]);
}

export async function stepShift(f, op, requestId) {
  const {state: s, head: h, operator, field} = f;
  const now = h.worldMs;
  if (op === 'reporter-walk' || op.startsWith('call-')) {
    const elapsed = await stepSafety(f, op, requestId);
    if (op.startsWith('call-')) { delete s.intake; delete s.relay; delete s.closedRelay; }
    return {elapsed, point: s.caller};
  }
  demand(shiftActivities(f).includes(op), 'shift-action-unavailable');
  const log = (actor, reference = null, elapsed = 0) => ({actor, point: shiftPosition(f, actor), elapsed, reference});
  if (op === 'intake-call') {
    await verifyQueue(f, operator);
    s.intake = {number: s.call.number, at: now, by: operator.job.index};
    s.intakeCount++;
    return log(operator, 'intake:' + city + ':' + s.call.number);
  }
  if (op === 'relay-call') {
    demand(atBase(f) && s.intake.number === s.call.number && !s.call.dispatch &&
      (s.intake.by === operator.job.index || s.handover?.pendingNumber === s.call.number &&
       s.handover.acceptedAt <= now), 'intake-or-handover-missing');
    await verifyQueue(f, operator);
    await verifyQueue(f, field);
    // Preserve the legal owner's self-assignment rule. Intake passes the
    // number to an on-site patrol member, who must personally review and
    // accept it. Never replace an existing review.actor or dispatch.actor.
    s.relay = {number: s.call.number, at: now, by: operator.job.index, to: field.job.index};
    return log(operator);
  }
  if (op === 'advance-watch') {
    const to = watchTarget(f), elapsed = Math.min(600000, to - now);
    demand(elapsed > 0 && atBase(f), 'watch-boundary-required');
    if (s.team === 0 && now + elapsed === to) s.nextWatch = true;
    return log(operator, null, elapsed);
  }
  if (op === 'offer-handover') {
    demand(canTransfer(f), 'handover-requires-both-teams');
    s.handover = {offeredAt: now, pendingNumber: s.stage === 'queued' ? s.call.number : null,
      completedPatrols: s.patrols[0], closedCalls: s.serviceCount};
    return log(operator);
  }
  if (op === 'accept-handover') {
    demand(!s.dispatchLink && !s.relay && f.staff.every(p => posted(f,p)) &&
      (s.handover.pendingNumber === null || s.stage === 'queued' &&
        s.call.number === s.handover.pendingNumber && s.intake.number === s.call.number),
      'handover-evidence-changed');
    s.handover.acceptedAt = now;
    s.team = 1;
    // Outgoing unit already walked back to its workstation. The incoming
    // worker's real scene remains at a different signed desk.
    delete s.unit;
    return log(f.staff[1], 'handover:' + city + ':' + now);
  }
  if (op === 'release-watch' || op === 'walk-home') {
    const worker = releasedPerson(f), index = worker.job.index;
    s.departures ??= {};
    if (op === 'release-watch') {
      s.departures[index] = depart(f, worker);
      return log(worker);
    }
    const peers = f.staff.filter(x => x !== worker).map(x => shiftPosition(f,x));
    const v = pilotSceneAdvance(f.map, s.departures[index], [...peers, s.caller].filter(Boolean), h);
    demand(v.waitMs < 240000, 'off-duty-route-obstructed');
    if (v.phase === 'arrived') {
      const home = worker.commute.segments[0];
      demand(v.crossedDoors === 2 && at(v, home.room, home.pts[0]), 'home-unverified');
      delete v.segments;
    }
    s.departures[index] = v;
    return log(worker, null, stepMs);
  }
  if (op === 'review-call' || op === 'dispatch-call') {
    demand(s.relay?.number === s.call.number && s.relay.by === operator.job.index &&
      s.relay.to === field.job.index && atBase(f), 'handoff-to-patrol-required');
  }
  const elapsed = await stepSafety(f, op, requestId);
  if (op === 'log-patrol') {
    s.patrols[s.team]++;
    return log(field, 'patrol:' + city + ':' + s.patrolCount, elapsed);
  }
  if (op === 'sign-return' && s.mission === 'call') {
    // Release the open handoff without replacing the original intake or
    // attributing it to whoever happens to be staffing the current desk.
    s.closedRelay = s.relay;
    delete s.relay;
  }
  return log(field, op === 'resolve-call' ? s.service.reference : null, elapsed);
}
