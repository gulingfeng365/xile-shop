// A city watch temporarily lends ONE responder for a specified entrance.
// Both agencies pre-authorize the scope. Each request still requires two
// different, signed-in officers, a reserve, handover and legal self-dispatch.
import {pilotSceneAdvance, pilotScenePath, stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {city, deny, districtId, reporter} from './world63-public-safety-authority.mjs';
import {matchShiftScope, shiftScope, unitId} from './world63-public-safety-shift-authority.mjs';
import {commitShift, createShiftPilot, priorShift, projectShift, readShiftFrame}
  from './world63-public-safety-shifts.mjs';
import {shiftPosition, stepShift} from './world63-public-safety-shift-operations.mjs';
import {readAgreement} from './world63-public-safety-aid-authority.mjs';
import {at, demand, startWalk} from './world63-public-safety-walk.mjs';

const dispositions = ['request-aid','approve-aid','withdraw-aid'];
const movements = ['exit-station','depart-call','walk-field','arrive-call','assist-call','resolve-call',
  'return-station','walk-back','sign-return'];
const same = (a,b) => a?.length === 2 && a[0] === b[0] && a[1] === b[1];
const signed = (f,p) => p.active && p.assignment.employerId === unitId &&
  p.assignment.districtId === districtId && p.signed.actor_index === p.job.actorIndex &&
  at(shiftPosition(f,p),f.station.room,p.desk);
const allPresent = f => f.staff.length === 4 && f.staff.every(p => signed(f,p)) &&
  new Set(f.staff.map(p => p.signed.request_id)).size === 4 &&
  new Set(f.staff.map(p => p.desk.join(','))).size === 4;
function ready(f) {
  return f.head.worldMs >= f.agreement.starts && f.agreement.ends - f.head.worldMs >= 1200000 &&
    allPresent(f) && !f.state.dispatchLink && !f.state.call?.dispatch;
}
function verifiedDoor(f) {
  const {agreement:g, state:{caller:v,visit,call:c}, citizen, head:h} = f;
  if (!visit?.arrivedAt || visit.plotId !== g.plotId || visit.departedAt < g.starts ||
      visit.arrivedAt <= visit.departedAt || visit.arrivedAt > h.worldMs ||
      !at(v,'street',g.entrance) || v.crossedDoors !== 1 || v.walked <= visit.walked ||
      !same(v.segments[0].pts[0],visit.origin) || !same(v.segments[0].pts.at(-1),g.entrance)) return false;
  const e = readLocalResidentEvidence({city,localId:reporter});
  if (!e.ok || citizen.homePlotId !== e.home.plotId || citizen.districtId !== districtId ||
      !same(visit.origin,e.home.door) || citizen.homePlotId === g.plotId) return false;
  return !c || (c.kind === 'help' && c.at >= visit.arrivedAt && c.at <= h.worldMs &&
    c.subjectScope?.[0] === citizen.generation && c.subjectScope[1] === citizen.cid &&
    c.location?.room === 'street' && same(g.entrance,[c.location.x,c.location.y]));
}
function walkToIncident(f) {
  const {state:s,head,agreement:g,station,map} = f;
  demand(s.stage === 'ready' && !s.call && ready(f) && !s.visit?.arrivedAt, 'visit-not-approved');
  if (!s.visit) {
    const e = readLocalResidentEvidence({city,localId:reporter});
    demand(e.ok && e.home.plotId === f.citizen.homePlotId && at(s.caller,'street',e.home.door) &&
      s.caller.crossedDoors === 1 && s.caller.walked > 0 && !same(e.home.door,g.entrance) &&
      station.plotId !== g.plotId,'unverified-visit-origin');
    const segment = pilotScenePath(map,'street',city,e.home.door,g.entrance);
    s.visit = {plotId:g.plotId,origin:e.home.door,walked:s.caller.walked,departedAt:head.worldMs};
    s.caller = startWalk(s.caller,[segment]);
  }
  s.caller = pilotSceneAdvance(map,s.caller,f.staff.map(p => shiftPosition(f,p)),head);
  demand(s.caller.room === 'street' && s.caller.crossedDoors === 1 &&
    s.caller.waitMs < 240000,'aid-visit-obstructed');
  if (at(s.caller,'street',g.entrance)) s.visit.arrivedAt = head.worldMs + stepMs;
  return {elapsed:stepMs,point:s.caller};
}
async function verifyLog(f) {
  const {state:s,agreement:g,db} = f, a = s.aid, c = s.call;
  if (c && !verifiedDoor(f)) return false;
  if (!a) return !c?.dispatch && !s.relay && !s.handover;
  if (!c || c.number !== a.number || c.at !== a.at || a.agreement !== g.id ||
      s.intake?.number !== c.number || s.intake.by !== 0 || s.intake.at < c.at ||
      a.requestedAt < s.intake.at || a.requestedAt > f.head.worldMs ||
      !['requested','approved','withdrawn'].includes(a.status) ||
      !Number.isSafeInteger(a.attempt) || a.attempt < 1) return false;
  const receipts = [
    ['request-aid',a.requestId,0,a.requestedAt],
    ...(a.approvalId ? [['approve-aid',a.approvalId,1,a.approvedAt]] : []),
    ...(a.withdrawalId ? [['withdraw-aid',a.withdrawalId,0,a.withdrawnAt]] : [])
  ];
  const actions = (await db.prepare(`SELECT request_id,op,actor_index,attendance_id,world_ms,seq
    FROM pop_pilot_safety_shift_actions WHERE epoch=? AND request_id IN (?,?,?) ORDER BY seq`)
    .bind(shiftScope.epoch,a.requestId,a.approvalId ?? null,a.withdrawalId ?? null).all()).results;
  if (actions.length !== receipts.length || receipts.some(([op,id,j,ms],n) => {
    const r = actions[n], officer = f.staff[j];
    return r.request_id !== id || r.op !== op || r.actor_index !== officer.job.actorIndex ||
      r.attendance_id !== officer.signed?.request_id || r.world_ms !== ms || r.seq > f.raw.revision;
  })) return false;
  if (a.status === 'approved' && (!a.approvalId || a.approvedAt < a.requestedAt) ||
      a.status === 'requested' && a.approvalId || (a.status === 'withdrawn') !== Boolean(a.withdrawalId)) return false;
  const d = c.dispatch;
  if (!d) return s.serviceCount === 0 && !s.dispatchLink;
  return a.status === 'approved' && s.team === 1 && s.handover?.pendingNumber === c.number &&
    s.handover.acceptedAt <= d.dispatchAt && d.dispatchAt >= a.approvedAt && d.dispatchAt + 1200000 <= g.ends &&
    d.actor === f.field.actor.localId && d.actorScope?.[1] === f.field.actor.cid &&
    s.serviceCount === Number(d.resolvedAt != null) && (!s.returnedAt ||
      (s.returnedAt > d.resolvedAt && at(s.unit,f.station.room,f.field.desk) &&
       s.unit.crossedDoors === 2 && !s.dispatchLink));
}
function choices(f,ordinary) {
  const {state:s} = f, c = s.call;
  const keep = (...ops) => ordinary.filter(k => ops.includes(k));
  if (ordinary.some(k => k.startsWith('shift-'))) return ordinary.filter(k => k.startsWith('shift-'));
  if (!s.caller) {
    if (s.stage !== 'quiet') return keep('walk-patrol','log-patrol','walk-back','sign-return');
    if (!s.patrols[0]) return keep('start-patrol');
    return ready(f) ? keep('reporter-walk') : keep('advance-watch');
  }
  if (c?.dispatch) {
    if (s.returnedAt) return [];
    const held = f.staff.filter(p => p !== f.field && signed(f,p)).length;
    // Closing the activity and walking back are always allowed once served.
    if (!c.dispatch.resolvedAt && (held < f.agreement.retained || f.head.worldMs >= f.agreement.ends)) return [];
    return keep(...movements);
  }
  if (!ready(f)) return [];
  if (!c) {
    if (s.stage === 'opening') return keep('reporter-walk');
    if (s.stage !== 'ready') return [];
    return verifiedDoor(f) ? keep('call-help') : ['reporter-walk'];
  }
  if (!s.intake) return keep('intake-call');
  if (!s.aid || s.aid.status === 'withdrawn') return ['request-aid'];
  if (s.aid.status === 'requested') return ['approve-aid','withdraw-aid'];
  const approval = ['withdraw-aid'];
  if (s.team === 0) return [...keep(s.handover ? 'accept-handover' : 'offer-handover'), ...approval];
  if (!s.relay) return [...keep('relay-call'),...approval];
  if (s.stage === 'queued') return [...keep('review-call'),...approval];
  if (s.stage === 'reviewed' && c.review?.actor === f.field.actor.localId &&
      c.review.until > f.head.worldMs && !c.review.finishedAt) return [...keep('dispatch-call'),...approval];
  return approval;
}
function recordDisposition(f, op, id) {
  const {state:s,head:h,agreement:g} = f, c = s.call;
  demand(c && !c.dispatch && ready(f) && verifiedDoor(f) && s.intake.number === c.number && s.intake.by === 0,
    'aid-barrier-not-met');
  // The early operator is delegated to receive this specific external
  // request at the city desk. The other shift's leader releases the unit.
  // Neither actor acquires employment or local jurisdiction in district 2.
  const actor = f.staff[op === 'approve-aid' ? 1 : 0];
  if (op === 'request-aid') {
    s.aid = {status:'requested',requestId:id,agreement:g.id,number:c.number,at:c.at,
      requestedAt:h.worldMs,attempt:(s.aid?.attempt ?? 0) + 1};
  } else if (op === 'approve-aid') {
    demand(s.aid.status === 'requested' && s.aid.requestId !== id &&
      f.staff[0].actor.cid !== actor.actor.cid && actor.job.roleKey === 'base:3','distinct-commander-required');
    Object.assign(s.aid,{status:'approved',approvalId:id,approvedAt:h.worldMs});
  } else {
    demand(op === 'withdraw-aid' && ['requested','approved'].includes(s.aid.status), 'aid-withdrawal-too-late');
    Object.assign(s.aid,{status:'withdrawn',withdrawalId:id,withdrawnAt:h.worldMs});
  }
  return {actor,elapsed:0,point:shiftPosition(f,actor),reference:op + ':' + c.number + ':' + s.aid.attempt};
}
function project(f, replayed = false) {
  const s = f.state, c = s.call, d = c?.dispatch, a = s.aid, g = f.agreement;
  const base = projectShift(f,replayed);
  const status = !c ? (s.visit?.arrivedAt ? 'site' : 'preparing') : !s.intake ? 'pending-intake' :
    !a ? 'pending-request' : s.returnedAt ? 'returned' : d?.resolvedAt ? 'returning' :
    d ? 'deployed' : a.status;
  const active = !!d && !s.returnedAt;
  return {...base,capabilities:choices(f,base.capabilities),aid:{
    from:g.from,to:g.to,place:g.place,starts:g.starts,ends:g.ends,limit:g.max,minimumReserve:g.retained,
    status,attempt:a?.attempt ?? 0,active:Number(active),doorVerified:verifiedDoor(f),
    requestedAt:a?.requestedAt,approvedAt:a?.approvedAt,withdrawnAt:a?.withdrawnAt,
    retained:f.staff.filter(p => signed(f,p) && !(active && p === f.field)).length,
    visit:s.visit && {metres:(s.caller.walked - s.visit.walked)/24,arrivedAt:s.visit.arrivedAt},
    returned:s.mission === 'call' && !!s.returnedAt
  }};
}
export function createMutualAid(db,scope,api) {
  if (!matchShiftScope(scope)) throw TypeError('approved four-seat authority required');
  const owner = createShiftPilot(db,shiftScope,api);
  async function read() {
    try {
      const f = await readShiftFrame(db,shiftScope,api);
      if (!f || !(f.agreement = await readAgreement(f)) || !await verifyLog(f)) return null;
      const check = await f.readHead();
      return ['worldVersion','sceneRevision','worldMs','motionMs'].every(k => check?.[k] === f.head[k]) ? f : null;
    } catch { return null; }
  }
  async function view(replayed = false) {
    const f = await read();
    return f ? project(f,replayed) : deny('aid-evidence-unavailable');
  }
  async function action(op,q) {
    if (!q || Object.keys(q).some(k => k !== 'selection' && k !== 'requestId') ||
        typeof q.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,72}$/.test(q.requestId)) return deny('invalid-command');
    const f = await read();
    if (!f) return deny('aid-evidence-unavailable');
    const prior = await priorShift(db,q.requestId);
    if (prior) return prior.op === op ? view(true) : deny('request-conflict');
    if (q.selection !== f.selection) return deny('snapshot-changed');
    if (!project(f).capabilities.includes(op)) return deny('action-unavailable');
    if (op.startsWith('shift-')) {
      const result = await owner.action(op,q);
      return result.ok ? view(result.replayed) : result;
    }
    try {
      const step = dispositions.includes(op) ? recordDisposition(f,op,q.requestId) :
        op === 'reporter-walk' && f.state.stage === 'ready' ? walkToIncident(f) : await stepShift(f,op,q.requestId);
      if (await commitShift(f,op,q.requestId,step)) return view();
    } catch (err) {
      if (/^[a-z-]{1,74}$/.test(err.message)) return deny(err.message);
    }
    return (await priorShift(db,q.requestId))?.op === op ? view(true) : deny('snapshot-changed');
  }
  return Object.freeze({view:() => view(),action});
}
