// Optional continuation of the same command watch. The fire post cannot
// start a second case, replenish a kit or create a new identity. Each
// handover uses two different signed shifts and two actual indoor positions.
import {city,insideDoor,reporter,responseProfile} from './world63-public-safety-authority.mjs';
import {commandRoster,availableFor} from './world63-public-safety-command-authority.mjs';
import {auxiliaryPosition,peers} from './world63-public-safety-command-frame.mjs';
import {at,demand,stationary,startWalk} from './world63-public-safety-walk.mjs';
import {pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {postResponseMember,responseCommands,stepResponse} from './world63-public-safety-response.mjs';
import {inspectCommandDispatch} from './world63-public-safety-dispatch.mjs';
import {shiftActivities} from './world63-public-safety-shift-operations.mjs';

export const jointCommands = Object.freeze(['command-stage-watch','command-walk-watch','command-fire-offer',
  'command-fire-accept','command-alert','call-fire','call-flood',
  ...responseCommands.slice(4).map(op => 'command-'+op)]);
export function commandActor(c,op) {
  if (op === 'command-register') return 0;
  return op === 'command-fire-offer' || c.phase === 'relieve' ? c.pending.from : c.index;
}
export function closeDuty(c) {
  const next = commandRoster(c)[c.index+1];
  c.phase = next?.emergency && availableFor(c,next) ? 'stage-watch' : 'relief';
}
export function nextJoint(f) {
  const {state:s} = f, c = s.combined, p = f.crew[c.index];
  if (!c.joint) return null;
  if (c.phase === 'stage-watch') return p.row.hold ? 'command-walk-watch' : 'command-stage-watch';
  if (c.phase === 'handover') return c.pending.offerId ? 'command-fire-accept' : 'command-fire-offer';
  if (c.phase === 'relieve') return f.crew[c.pending.from].row.leave ? 'command-back' : 'command-leave';
  if (c.phase === 'alert') return 'command-alert';
  if (c.phase !== 'emergency') return null;
  const choices = shiftActivities(f);
  if (s.call.number !== c.joint.current)
    return choices.find(op => op === 'call-'+p.job.emergency);
  const next = choices.find(op => op !== 'advance-watch');
  return next?.startsWith('crew-') ? 'command-'+next : next;
}
function stageWatch(f,p) {
  const c = f.state.combined, v = auxiliaryPosition(f,p), r = p.row;
  demand(p.signed && !p.claim.ends && p.receipt && !c.pending && !r.hold && !r.leave &&
    p.job.branch === 'fire' && at(v,p.station.room,p.job.desk),'fire-return-required');
  // Free the service desk by actually walking back to the role's mapped
  // workpoint. The next worker cannot stand on top of this worker.
  r.hold = startWalk(v,[pilotScenePath(f.map,p.station.room,city,v.position,p.job.seat,peers(f,p))]);
  delete c.field;
  delete f.state.response;
}
function walkWatch(f,p) {
  const c = f.state.combined, r = p.row;
  r.hold = pilotSceneAdvance(f.map,r.hold,peers(f,p),f.head);
  demand(r.hold.waitMs < 240000 && r.hold.room === p.station.room,'fire-workpoint-unavailable');
  if (at(r.hold,p.station.room,p.job.seat)) {
    c.pending = {from:c.index,to:c.index+1,readyAt:f.head.worldMs+stepMs};
    c.index++;
    c.phase = 'roster';
    delete r.hold.segments;
  }
}
function transfer(f,offer,id) {
  const {state:s,head:h} = f, c = s.combined, t = c.pending;
  const a = f.crew[t.from], b = f.crew[t.to], room = a.station.room;
  demand(t.to === t.from+1 && c.index === t.to && t.readyAt<=h.worldMs && b.job.emergency &&
    a.actor.cid !== b.actor.cid && a.job.employerId === b.job.employerId && a.receipt &&
    a.signed && b.signed && a.signed.shift_group !== b.signed.shift_group &&
    a.signed.shift_start < b.signed.shift_start && b.shift.scheduled && a.shift.scheduled &&
    !a.claim.ends && !b.claim.ends && a.slot !== b.slot &&
    at(auxiliaryPosition(f,a),room,a.job.seat) && at(auxiliaryPosition(f,b),room,b.job.desk) &&
    a.row.service.payable === false && a.row.service.performedAt < h.worldMs && !s.dispatchLink &&
    !s.response && availableFor(c,b.job),'joint-watch-unverified');
  if (offer) {
    demand(!t.offerId,'duplicate-joint-offer');
    Object.assign(t,{offerId:id,offeredAt:h.worldMs});
    return;
  }
  demand(t.offerId && t.offerId===f.raw.request_id && f.raw.op==='command-fire-offer' &&
    t.offerId!==id && !t.acceptedAt && t.offeredAt<=h.worldMs,'joint-offer-required');
  Object.assign(t,{acceptedAt:h.worldMs,acceptId:id});
  const profile = responseProfile(b.job.roleKey);
  const stock = {fire:0,flood:0,[b.job.emergency]:availableFor(c,b.job)};
  s.response = {stage:'standby',roleKey:profile.key,serviceCount:0,supplied:{...stock},
    stock,used:{fire:0,flood:0}};
  f.response = {...b,profile,commute:b.row.commute};
  postResponseMember(f,b.signed.request_id,b.signed.performed_at);
  c.phase = 'relieve';
}

export function alertStep(f) {
  const {state:s,head:h,map} = f, c = s.combined, emergency = f.response?.job.emergency;
  const evidence = readLocalResidentEvidence({city,localId:reporter});
  const other = peers(f);
  demand(evidence.ok && evidence.home.plotId===f.citizen.homePlotId && c.joint.handoffs.at(-1)?.to===c.index &&
    c.joint.stock[emergency] === 1 && s.response.stage==='standby' && !s.response.incident &&
    s.returnedAt && s.call.dispatch.resolvedAt && !s.dispatchLink,'emergency-readiness-required');
  if (s.caller.phase==='arrived') {
    const home = evidence.home;
    demand(s.caller.room===home.room && s.caller.crossedDoors===2 && s.caller.walked>0,'resident-return-required');
    const origin=stationary(home.room,s.caller.position);
    s.caller=startWalk(origin,[pilotScenePath(map,home.room,city,origin.position,insideDoor,other),
      pilotScenePath(map,'street',city,home.door,home.door,other)]);
  }
  s.caller=pilotSceneAdvance(map,s.caller,other,h);
  demand(s.caller.waitMs<240000,'caller-route-obstructed');
  if (s.caller.phase==='arrived') {
    demand(at(s.caller,'street',evidence.home.door) && s.caller.walked>0 && s.caller.crossedDoors===1,
      'emergency-address-required');
    c.phase='emergency';
    c.joint.current=s.call.number+1;
  }
  return {point:s.caller,elapsed:stepMs};
}

async function crewStep(f,p,op,id,spaces) {
  const s=f.state,c=s.combined,r=s.response,i=r?.incident,kind=p.job.emergency;
  demand(p.signed && !p.claim.ends && p.actor.cid===f.response?.actor.cid && s.stage==='arrived' &&
    c.joint.current===s.call.number && s.call.emergency===kind && i.kind===kind && !s.call.supportedAt,
    'incident-mismatch');
  if (op==='command-crew-dispatch') {
    const admitted=await inspectCommandDispatch(f,spaces,f.crew.map(q=>q.assignment));
    const fire=admitted.units.find(u=>u.kind==='fire');
    demand(admitted.jurisdictionVerified && admitted.dispatchEligible && admitted.dispatchKind==='fire' &&
      admitted.caseNumber===i.number && admitted.incident===kind && fire.available===1 &&
      fire.onSite===1 && fire.signed===1 && fire.supplies===1 && !i.dispatchedAt,
      'no-signed-emergency-unit');
    c.joint.dispatch=i.number;
  }
  const elapsed=stepResponse(f,op.slice(8),id);
  c.joint.stock[kind]=r.stock[kind];
  c.joint.used[kind]=r.used[kind];
  if (op==='command-crew-sign-return') {
    demand(i.completedAt===s.call.supportedAt && i.returnedAt===f.head.worldMs &&
      !i.care.visibleInjury && !i.care.healthChanged && i.care.state==='pending' &&
      r.service.careRequested && !r.service.careProvided && !r.service.payable && !r.service.missionClosed &&
      r.used[kind]===1 && r.stock[kind]===0 && i.reference && !p.receipt,
      'response-return-required');
    p.row.service={...r.service,reference:i.reference};
    p.row.event={kind,number:i.number,dispatchedAt:i.dispatchedAt,issuedAt:i.issuedAt,departedAt:i.departedAt,
      arrivedAt:i.arrivedAt,consumedAt:i.consumedAt,completedAt:i.completedAt,returnedAt:i.returnedAt,
      care:i.care,hazard:i.hazard,branch:i.branch,room:r.unit.room,crossedDoors:r.unit.crossedDoors,
      metres:r.unit.walked/24};
  }
  return elapsed;
}

export async function stepJoint(f,p,op,id,spaces) {
  if (op==='command-stage-watch') stageWatch(f,p);
  else if (op==='command-walk-watch') { walkWatch(f,p); return stepMs; }
  else if (op==='command-fire-offer' || op==='command-fire-accept') transfer(f,op==='command-fire-offer',id);
  else return crewStep(f,p,op,id,spaces);
  return 0;
}
