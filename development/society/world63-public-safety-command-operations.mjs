// The dispatcher records an application; only the eligible uniformed officer
// may review and dispatch through legalAction. A third employee audits the
// resulting original attendance, dispatch, field and return receipts.
import {shiftMs} from '../../site/city2d-jobs.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {pilotSceneAdvance,pilotScenePath,stepMs} from './world63-occupation-pilot-scene.mjs';
import {city,insideDoor,reporter} from './world63-public-safety-authority.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {shiftPosition,shiftActivities,stepShift} from './world63-public-safety-shift-operations.mjs';
import {inspectCommandDispatch} from './world63-public-safety-dispatch.mjs';
import {fromResidence,nextFieldAction,stepField,validField} from './world63-public-safety-field-operations.mjs';
import {at,demand,startWalk,stationary} from './world63-public-safety-walk.mjs';
import {alertStep,closeDuty,commandActor,jointCommands,nextJoint,stepJoint} from './world63-public-safety-command-response.mjs';
import {availableFor,commandRoster} from './world63-public-safety-command-authority.mjs';
import {auxiliaryPosition,fieldFrame,peers} from './world63-public-safety-command-frame.mjs';

const second = f => f.state.call?.number === f.state.combined.first.number+1;
const duty = (f,p) => p.signed && !p.claim.ends && !p.row.leave &&
  at(auxiliaryPosition(f,p),p.station.room,p.row.hold ? p.job.seat : p.job.desk);
const signedLeader = f => f.operator.active && at(shiftPosition(f,f.operator),f.station.room,f.operator.desk);
const noon = f => f.staff[0].signed.shift_start + shiftMs;
const prefix = op => op ? 'command-'+op : null;
const blocked = (c,j) => j.n >= 2 && !availableFor(c,j);

export function nextCommand(f) {
  const {state:s,head:h} = f, c = s.combined;
  const p = f.crew?.[c.index], j = commandRoster(c)[c.index];
  if (!signedLeader(f)) return null;
  switch (c.phase) {
    case 'aid': return s.mission === 'call' && s.returnedAt ? 'command-begin' : null;
    case 'release': return h.worldMs < noon(f) ? 'command-watch' :
      shiftActivities(f).find(k => k === 'release-watch' || k === 'walk-home');
    case 'visit': return 'command-visit';
    case 'roster':
      if (blocked(c,j)) return null;
      if (!p.assignment) return 'command-apply';
      if (!p.row) return 'command-start';
      return at(p.row.commute,p.station.room,j.desk) ? 'command-sign' : 'command-commute';
    case 'local':
      if (!duty(f,f.crew[0]) || !duty(f,f.crew[1])) return null;
      if (!second(f)) return shiftActivities(f).find(k => k === 'call-help');
      if (!c.rows[0].service) return 'command-register';
      if (s.stage === 'ready' && s.returnedAt) return 'command-audit';
      return shiftActivities(f).find(k => k !== 'advance-watch');
    case 'home': return 'command-home';
    case 'relief': return p.row.leave ? 'command-back' : 'command-leave';
    case 'field': return prefix(nextFieldAction(fieldFrame(f)));
    default: return nextJoint(f);
  }
}

function movement(f,v,others) {
  const next = pilotSceneAdvance(f.map,v,others,f.head);
  demand(next.waitMs < 240000 && next.walked >= v.walked && next.walked-v.walked <= 256.001,
    'command-route-obstructed');
  return next;
}
function supervisor(f,elapsed=0) {
  demand(signedLeader(f),'supervisor-absent');
  return {actor:f.operator,point:shiftPosition(f,f.operator),elapsed};
}
function citizenStep(f,home) {
  const {state:s,map} = f, c = s.combined, e = readLocalResidentEvidence({city,localId:reporter});
  demand(e.ok && e.home.plotId === f.citizen.homePlotId && s.caller.crossedDoors === 1,'caller-address-changed');
  const other = peers(f);
  if (s.caller.phase === 'arrived') {
    demand(at(s.caller,'street',home ? e.home.door : [s.call.location.x,s.call.location.y]),
      'caller-origin-changed');
    const segments = [pilotScenePath(map,'street',city,s.caller.position,e.home.door,other)];
    if (home) {
      const rest = locate(map,identity(reporter),e.routineProof.sampleWorldMs,[],{},false);
      demand(rest?.room === e.home.room,'caller-home-required');
      segments.push(pilotScenePath(map,rest.room,city,insideDoor,[rest.x,rest.y],other));
    }
    s.caller = startWalk(s.caller,segments);
  }
  s.caller = movement(f,s.caller,other);
  if (s.caller.phase === 'arrived') {
    demand(home ? s.caller.room === e.home.room && s.caller.crossedDoors === 2 :
      at(s.caller,'street',e.home.door) && s.caller.crossedDoors === 1,'caller-destination-changed');
    if (home && c.joint && c.index>=5) {
      closeDuty(c);
    } else {
      c.phase = home ? 'relief' : 'roster';
      c.index = 0;
    }
  }
  return {point:s.caller,elapsed:stepMs};
}
function startWork(f,p) {
  const {state:{combined:c}} = f, j = p.job;
  demand(p.assignment && !p.signed && p.shift.scheduled && !blocked(c,j) &&
    [0,2].every(n => f.state.departures[n].phase === 'arrived') &&
    f.crew.filter(k => k.claim && !k.claim.ends).every(k => k.slot !== p.slot),
    'desk-or-stock-unavailable');
  const commute = fromResidence({map:f.map,station:p.station,peers:peers(f,p)},p.actor,j.desk);
  c.rows[j.n] = p.row = {commute,origin:commute.position,startedAt:f.head.worldMs};
}
function sign(f,p) {
  const c = f.state.combined, j = p.job, v = p.row.commute;
  demand(p.shift.scheduled && at(v,p.station.room,j.desk) && v.walked > 0 && v.crossedDoors === 2 &&
    p.row.startedAt < f.head.worldMs && !p.claim && !blocked(c,j),'unverified-workstation');
  p.row.checkedInAt = f.head.worldMs;
  if (!j.n) c.index++;
  else if (j.n === 1) c.phase = 'local';
  else if (j.emergency) {
    demand(c.pending?.to === j.n && c.joint && f.crew[j.n-1]?.signed,'fire-shift-required');
    c.phase='handover';
  }
  else {
    c.phase = 'field';
    const available = j.branch === 'fire' ? c.kit : c.vest;
    c.field = {stage:'open',available,supplied:available,checkouts:c.checkouts};
  }
}
function leave(f,p) {
  const {map} = f, {station:j,row:r} = p, others = peers(f,p);
  demand(duty(f,p) && p.receipt && r.service?.payable === false,'relief-evidence-required');
  const [home,road] = r.commute.segments;
  const point = auxiliaryPosition(f,p).position;
  r.leave = startWalk(stationary(j.room,point),[
    pilotScenePath(map,j.room,city,point,insideDoor,others),
    pilotScenePath(map,'street',city,j.door,road.pts[0],others),
    pilotScenePath(map,home.room,city,insideDoor,r.origin,others)
  ]);
  // Preserve the actual response return until the home leg takes custody.
  if (f.state.response?.roleKey===p.job.roleKey) delete f.state.response;
  r.relievedAt = f.head.worldMs;
}
function returnHome(f,p) {
  const {state:{combined:c}} = f, r = p.row;
  demand(r.relievedAt && p.receipt && !r.homeAt && !p.claim.ends,'relief-evidence-required');
  r.leave = movement(f,r.leave,peers(f,p));
  if (r.leave.phase !== 'arrived') return;
  demand(r.leave.crossedDoors === 2 && at(r.leave,p.job.home+':1',r.origin),'home-unverified');
  r.homeAt = f.head.worldMs+stepMs;
  delete r.leave.segments;
  delete r.commute.segments;
  delete c.field;
  if (c.phase==='relieve') {
    demand(c.pending.acceptedAt && c.pending.from===p.job.n && c.pending.to===c.index,'fire-handover-required');
    c.joint.handoffs.push({...c.pending,homeAt:r.homeAt});
    delete c.pending;
    c.phase='alert';
    return;
  }
  c.index++;
  if (c.index === commandRoster(c).length) c.phase = 'complete';
  else if (c.index > 1) c.phase = 'roster';
}

async function localCheck(f,spaces) {
  const check = await inspectCommandDispatch(f,spaces,f.crew.map(p => p.assignment));
  const unit = check.units.find(u => u.kind === 'police');
  demand(check.jurisdictionVerified && check.caseNumber === f.state.call.number && check.incident === (f.state.call.emergency ?? 'help') &&
    unit.signed === 2 && unit.onSite === 2 && unit.available === 1,'local-evidence-required');
  return check;
}
const record = (service,reference,performedAt) => ({service,reference,performedAt,payable:false,completedShift:false});
async function register(f,p,spaces) {
  const {state:s} = f, event = s.call;
  demand(duty(f,p) && !p.receipt && p.job.roleKey === 'extra:dispatch-operator' &&
    s.stage === 'queued' && second(f) && !s.intake && !event.dispatch && !event.review,'no-local-call');
  const proof = await localCheck(f,spaces);
  demand(!proof.dispatchEligible,'review-required');
  p.row.service = record('dispatch-application','command:register:'+event.number,f.head.worldMs);
}
async function audit(f,p) {
  const {state:s,field,operator} = f, c = s.combined, d = s.call.dispatch;
  demand(duty(f,p) && p.job.roleKey === 'base:4' && !p.receipt && c.localVerified === s.call.number &&
    second(f) && f.crew[0].receipt && s.stage === 'ready' && s.returnedAt > d.resolvedAt &&
    s.service.verified.payable === false && s.service.verified.performedAt === d.resolvedAt &&
    d.actorScope[1] === field.actor.cid && at(s.unit,f.station.room,field.desk) &&
    s.unit.crossedDoors === 2 && !s.dispatchLink,'audit-requires-return');
  const rows = (await f.db.prepare(`SELECT a.op,a.world_ms,a.actor_index,a.attendance_id,a.call_number,
    a.room,a.x,a.y,a.walked,a.doors,a.service_ref,v.reference_key AS verified
    FROM pop_pilot_safety_shift_actions a JOIN pop_pilot_duty_receipt r
      ON r.epoch_id=a.epoch AND r.kind='checkin' AND r.actor_index=a.actor_index AND r.request_id=a.attendance_id
    LEFT JOIN pop_pilot_duty_receipt v ON v.epoch_id=a.epoch AND v.request_id='shift:'||a.request_id
      AND v.actor_index=a.actor_index AND v.kind='service' AND v.reference_key=a.service_ref AND v.performed_at=a.world_ms
    WHERE a.epoch=? AND a.seq>? AND a.op IN ('command-register','intake-call','relay-call','review-call',
      'dispatch-call','depart-call','arrive-call','assist-call','resolve-call','sign-return') ORDER BY a.seq`)
    .bind(shiftScope.epoch,c.first.seq).all()).results;
  const stages = [['command-register',f.crew[0],f.crew[0].receipt.performed_at],
    ['intake-call',operator,s.intake.at],['relay-call',operator,s.closedRelay.at],
    ['review-call',field,s.call.review.at],['dispatch-call',field,d.dispatchAt],['depart-call',field,d.departedAt],
    ['arrive-call',field,d.arrivedAt],['assist-call',field,s.call.assistance.at+120000],
    ['resolve-call',field,d.resolvedAt],['sign-return',field,s.returnedAt]];
  demand(rows.length === stages.length && rows.every((r,n) => {
    const [op,who,time] = stages[n];
    return r.op === op && r.world_ms === time && r.actor_index === who.job.actorIndex &&
      r.attendance_id === who.signed.request_id && (r.call_number == null || r.call_number === s.call.number) &&
      (n < 5 ? r.room === f.station.room && r.x === (who.desk ?? who.job.desk)[0] &&
        r.y === (who.desk ?? who.job.desk)[1] : n < 9 ? r.room === 'street' && r.walked > 0 && r.doors === 1 &&
        r.x === (n === 5 ? f.station.door : s.target)[0] && r.y === (n === 5 ? f.station.door : s.target)[1] :
        r.room === f.station.room && r.doors === 2 && r.x === field.desk[0] && r.y === field.desk[1]);
  }) && rows[8].verified === s.service.reference && rows[0].service_ref === f.crew[0].receipt.reference_key,
    'incomplete-attendance-history');
  p.row.service = record('attendance-audit','command:audit:'+s.call.number,f.head.worldMs);
  c.audit = {caseNumber:s.call.number,checked:stages.length,at:f.head.worldMs,returned:true};
  c.phase = 'home';
}

function log(f,p,op,elapsed=0) {
  const c = f.state.combined, v = auxiliaryPosition(f,p);
  const visitor = c.field?.visitor;
  const service = ['command-register','command-audit','command-sign-return','command-crew-sign-return'].includes(op) && p.row.service;
  const witnessed = ['command-start','command-commute','command-sign','command-leave','command-back'].includes(op);
  c.last = {actor:p.job.actorIndex,role:p.job.roleKey,slot:p.slot,shiftStart:p.shift.shiftStart,
    room:v.room,position:v.position,walked:v.walked,doors:v.crossedDoors,phase:v.phase,
    visitor:visitor && {room:visitor.room,position:visitor.position,walked:visitor.walked,doors:visitor.crossedDoors},
    performedAt:service ? service.performedAt : undefined};
  // The signed witness remains at the desk. Only the employee's movement
  // journal follows their feet while commuting and returning home.
  if (witnessed) return supervisor(f,elapsed);
  return {actor:p,point:v,elapsed,reference:service ? service.reference : null};
}

export async function stepCommand(f,op,id,spaces) {
  const {state:s,head:h} = f, c = s.combined;
  demand(nextCommand(f) === op,'command-not-due');
  if (op === 'command-begin') {
    demand(s.serviceCount === 1 && s.aid.number === s.call.number && s.service.verified.ok &&
      s.returnedAt === h.worldMs && !s.dispatchLink && f.raw.op === 'sign-return' &&
      f.staff.every(p => p.active && at(shiftPosition(f,p),f.station.room,p.desk)),'aid-incomplete');
    c.phase = 'release';
    c.first = {seq:f.raw.revision,number:s.call.number,service:s.service.reference,
      arrivedAt:s.call.dispatch.arrivedAt,resolvedAt:s.call.dispatch.resolvedAt,returnedAt:s.returnedAt};
    return supervisor(f);
  }
  if (op === 'command-watch') return supervisor(f,Math.min(600000,noon(f)-h.worldMs));
  if (op === 'release-watch' || op === 'walk-home') {
    const step = await stepShift(f,op,id);
    if ([0,2].every(i => s.departures?.[i]?.phase === 'arrived')) c.phase = 'visit';
    return step;
  }
  if (op === 'command-alert') return alertStep(f);
  if (op === 'command-visit' || op === 'command-home') return citizenStep(f,op === 'command-home');
  if (!op.startsWith('command-')) {
    if (op === 'dispatch-call') {
      const status = await localCheck(f,spaces);
      demand(status.dispatchEligible && status.dispatchKind === 'police' && (s.call.emergency ?
        s.intake.number===s.call.number && s.intake.by===f.operator.job.index : f.crew[0].receipt),
        'no-eligible-unit');
      c.localVerified = status.caseNumber;
    }
    const step = await stepShift(f,op,id);
    if (c.phase==='emergency' && op==='sign-return') {
      demand(s.call.supportedAt && s.response?.incident?.returnedAt && s.call.dispatch.resolvedAt &&
        f.crew[c.index].receipt && !s.dispatchLink,'joint-case-not-complete');
      c.phase='home';
    }
    return step;
  }
  const p = f.crew[commandActor(c,op)];
  let elapsed = 0;
  if (op === 'command-start') startWork(f,p);
  else if (op === 'command-commute') {
    p.row.commute = movement(f,p.row.commute,peers(f,p));
    elapsed = stepMs;
  } else if (op === 'command-sign') sign(f,p);
  else if (op === 'command-register') await register(f,p,spaces);
  else if (op === 'command-audit') await audit(f,p);
  else if (op === 'command-leave') leave(f,p);
  else if (op === 'command-back') { returnHome(f,p); elapsed = stepMs; }
  else if (jointCommands.includes(op)) elapsed = await stepJoint(f,p,op,id,spaces);
  else {
    const frame = fieldFrame(f);
    elapsed = stepField(frame,op.slice(8));
    demand(validField(frame),'field-custody-conflict');
    if (p.job.branch === 'fire') c.kit = c.field.available;
    else { c.vest = c.field.available; c.checkouts = c.field.checkouts; }
    if (op === 'command-sign-return') {
      p.row.service = c.field.service;
      p.row.event = c.field.event;
      closeDuty(c);
    }
  }
  return log(f,p,op,elapsed);
}
