// Internal operation for the authorized pilot owner. There is no caller-
// selected actor, dispatch bypass, extra shift, alternate identity or payment.
// The city staffing projection and its hypothetical openings are NOT input.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {occupationScope} from './world63-occupation-roster.mjs';
import {city, districtId, employerId, responseEmployer, atDesk, officer, roleKey, reporter, sector,
  safetyScope, scopeMatches} from './world63-public-safety-authority.mjs';
import {shiftScope, matchShiftScope, unitId} from './world63-public-safety-shift-authority.mjs';
import {createSafetyPilot, readSafetyFrame} from './world63-public-safety-pilot.mjs';
import {createShiftPilot, readShiftFrame} from './world63-public-safety-shifts.mjs';
import {shiftPosition, shiftActivities} from './world63-public-safety-shift-operations.mjs';
import {safetyActions} from './world63-public-safety-duty.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';
import {at} from './world63-public-safety-walk.mjs';
import {verifySafetySeat} from './world63-public-safety-workplaces.mjs';

const exact = (q,keys) => q && Object.keys(q).length === keys.length && keys.every(k=>Object.hasOwn(q,k));
const approved = q => exact(q,['city','districtId']) && q.city === city && q.districtId === districtId;
const whole = (x,min=0,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x>=min && x<=max;
const denied = reason => ({ok:false,formal:false,synthetic:true,reason,dispatchEligible:false});
const guard = condition => { if (!condition) throw Error('unverified-safety-evidence'); };
const police = 'police', fire = 'fire';
const evidence = `SELECT 1 AS valid FROM pop_pilot_scene_receipts m JOIN pop_pilot_duty_binding b
  ON b.epoch_id=m.epoch AND b.actor_id=m.local_id AND b.actor_index=m.actor_index
    AND b.cid=m.cid AND b.generation=m.generation AND b.identity_rev=m.identity_rev
  JOIN pop_pilot_duty_receipt r USING(epoch_id,actor_index,cid,generation,assignment_id,
    assignment_rev,employer_id,employer_rev,role_key)
  JOIN pop_pilot_identity_attested i ON i.epoch=m.epoch AND i.pilot_id=m.pilot_id AND i.local_id=m.local_id
    AND i.actor_index=m.actor_index AND i.cid=m.cid AND i.generation=m.generation AND i.revision=m.identity_rev
  WHERE m.pilot_id=? AND m.epoch=? AND m.request_id=? AND m.op='advance-commute'
    AND b.origin='authorized-local-placement' AND b.shift_group=?
    AND b.actor_id=? AND b.cid=? AND b.generation=? AND b.identity_rev=?
    AND b.assignment_id=? AND b.assignment_rev=? AND b.employer_id=? AND b.employer_rev=? AND b.role_key=?
    AND r.kind='checkin' AND r.request_id=? AND r.shift_start=? AND r.performed_at=?
    AND m.next_ms<=r.performed_at AND json_extract(m.body,'$.phase')='arrived'
    AND json_extract(m.body,'$.room')=? AND json_extract(m.body,'$.position[0]')=?
    AND json_extract(m.body,'$.position[1]')=? AND json_extract(m.body,'$.crossedDoors')=2
    AND json_extract(m.body,'$.walked')=? AND json_extract(m.body,'$.employerId')=b.employer_id
    AND json_extract(m.body,'$.roleKey')=b.role_key AND json_extract(m.body,'$.assignmentId')=b.assignment_id
    AND json_extract(m.body,'$.assignmentRevision')=b.assignment_rev
    AND json_extract(m.body,'$.employerRevision')=b.employer_rev`;

// This pilot admits the one attested caller's home entrance, not arbitrary
// coordinates in the same city. Streets have no canonical 296-district
// polygon yet. Do not treat a caller's residence alone as jurisdiction.
function verifiedScene(f) {
  const {citizen, state:{caller, call}, head} = f;
  if (!call) return false;
  const home = readLocalResidentEvidence({city,localId:reporter})?.home;
  const p = call.location;
  if (!home || citizen.localId !== reporter || citizen.homePlotId !== home.plotId ||
      citizen.districtId !== districtId || citizen.city !== city ||
      !at(caller,'street',home.door) || caller.crossedDoors !== 1 || !(caller.walked > 0) ||
      p?.room !== 'street' || home.door[0] !== p.x || home.door[1] !== p.y ||
      !whole(call.at,0,head.worldMs) || !whole(call.number,1) ||
      call.subjectScope?.[1] !== citizen.cid || call.subjectScope[0] !== citizen.generation) return false;
  const t = f.map.at(p.x,p.y);
  return (t?.place?.area?.city ?? t?.place?.city ?? t?.urbanCity) === city;
}
function people(f, multi) {
  const s = f.state;
  if (multi) {
    const rows = f.staff.map(p=>({kind:police,employer:unitId,key:p.job.roleKey,
    certificates:[p.job.certificate],actor:p.actor,localId:p.job.localId,a:p.assignment,receipt:p.signed,
    v:p.commute,at:shiftPosition(f,p),desk:p.desk,field:p === f.field,operator:p === f.operator,
    busy:p === f.field && !['quiet','opening','ready','queued','reviewed'].includes(s.stage)}));
    const x = f.response, r = s.response;
    if (s.combined?.joint && x && r) rows.push({kind:fire,employer:x.assignment.employerId,key:x.profile.key,
      localId:x.profile.localId,certificates:x.profile.certificates,actor:x.actor,a:x.assignment,v:x.commute,
      receipt:x.signed,at:r.unit,desk:atDesk,field:true,busy:r.stage !== 'requested',released:!!x.claim.ends,joint:true});
    return rows;
  }
  const rows = [{kind:police,employer:employerId,key:roleKey,localId:officer,certificates:['pilot-police-duty'],
    actor:f.employee,a:f.assignment,receipt:f.attendance,v:f.commuteState,at:s.unit ?? f.commuteState,
    desk:atDesk,field:true,operator:true,busy:!['quiet','opening','ready','queued','reviewed'].includes(s.stage)}];
  if (f.response) {
    const x=f.response, r=s.response, d=r.duty;
    rows.push({kind:fire,employer:responseEmployer,key:x.profile.key,localId:x.profile.localId,
      certificates:x.profile.certificates,actor:x.actor,a:x.assignment,v:x.commute,at:r.unit ?? x.commute,
      receipt:d && {request_id:d.requestId,shift_start:d.shiftStart,performed_at:d.checkedInAt},
      desk:atDesk,field:true,busy:!['standby','requested'].includes(r.stage)});
  }
  return rows;
}
async function verifyMember(f, scope, economic, p) {
  const {a,actor:i,receipt:r,v,desk} = p;
  const station = safetyStation(f.map,city,p.kind);
  const role = safetyRole(p.key);
  const q = economic.quote(p.employer,p.key), e = q?.evidence;
  guard(station && role && q?.formal === false && e?.scope === occupationScope &&
    e.employerVerified === true && e.employerId === p.employer && e.roleKey === p.key &&
    e.currency === '联邦币' && whole(e.wagePerShift,1) && e.city === city && e.districtId === districtId &&
    e.sector === sector && q.verifiedIncumbents === 0 && whole(q.vacancies,0,1) &&
    q.plannedPlacements + q.vacancies === 1 && q.plannedPlacements === q.namedRehearsalAssignments &&
    q.namedRehearsalAssignments === Number(!!a) && whole(q.affordableShifts));
  const summary = {kind:p.kind,role:role.title,assigned:!!a,scheduled:false,signed:false,atDesk:false,
    fundedVacancy:q.vacancies === 1 && q.affordableShifts >= 1,eligibleOffer:false,
    available:false,reason:'no-appointment'};
  if (!a) {
    if (summary.fundedVacancy) {
      const offer = await f.owners.coordinator.careerOptions(f.db,scope,p.localId);
      summary.eligibleOffer = offer.ok && offer.formal === false && offer.state === 'eligible-offer' &&
        offer.offer?.role === role.title && offer.offer.wagePerShift === e.wagePerShift;
    }
    return summary;
  }
  guard(i?.synthetic === true && i.formal === false && i.principalKind === 'npc' &&
    i.localId === p.localId && whole(i.age,20,64) && whole(i.education,12) && whole(i.experience,2) &&
    p.certificates.every(c => i.certificates.includes(c)) && a.formal === false && a.active && a.employerOpen &&
    a.epoch === scope.epoch && a.localId === i.localId && a.cid === i.cid && a.generation === i.generation &&
    a.identityRevision === i.revision && a.roleKey === p.key && a.employerId === p.employer &&
    a.site.plotId === station.plotId && a.site.floor === 1 && a.site.city === city && a.sector === sector &&
    a.districtId === districtId && a.wagePerShift === e.wagePerShift && a.currency === e.currency &&
    a.economyRevision === economic.revision && a.employerRevision === q.employerRevision &&
    a.employerContractRevision === q.employerContractRevision);
  const shift = scheduleIntent(a.shifts,a.shiftGroup,f.head.worldMs,a.calendar);
  if (!shift?.scheduled) return {...summary,reason:'off-shift'};
  summary.scheduled=true;
  if (!r) return {...summary,reason:'no-attendance'};
  guard(r.shift_start === shift.shiftStart && whole(r.performed_at,shift.shiftStart,f.head.worldMs) &&
    v?.walked > 0 && v.crossedDoors === 2 && at(v,station.room,desk));
  // The physically separate fire branch uses the same movement evidence
  // as the command desk. Its receipt is signed after an actual handover,
  // never through a second employment or scene row for this worker.
  const valid = p.joint ? await f.db.prepare(`SELECT 1 AS valid FROM pop_pilot_safety_shift_command_claims k
      JOIN pop_pilot_duty_receipt r ON k.epoch=r.epoch_id AND r.actor_index=k.actor_index
        AND k.attendance=r.request_id AND r.cid=k.cid AND r.performed_at=k.opens
      JOIN pop_pilot_safety_shift_command_log m ON m.epoch=k.epoch AND m.actor_index=k.actor_index
        AND 'arrival:'||m.request_id=r.proof_key AND m.op='command-commute' AND m.phase='arrived'
      JOIN pop_pilot_safety_shift_command_log t ON t.epoch=k.epoch AND t.actor_index=k.actor_index
        AND t.op='command-fire-accept' AND t.at_ms>=k.opens AND t.seq>m.seq
      WHERE k.epoch=? AND k.ends IS NULL AND k.cid=? AND k.actor_index=? AND k.attendance=?
        AND r.kind='checkin' AND r.role_key=? AND r.employer_id=? AND r.assignment_id=?
        AND r.assignment_rev=? AND r.shift_start=? AND m.at_ms=k.opens AND t.at_ms<=?
        AND m.doors=2 AND m.room=? AND m.x=? AND m.y=? AND m.walked=?
        AND t.room=m.room AND t.x=m.x AND t.y=m.y`).bind(scope.epoch,i.cid,i.actorIndex,r.request_id,p.key,
      p.employer,a.assignmentId,a.assignmentRevision,r.shift_start,f.head.worldMs,station.room,...desk,v.walked).first()
    : await f.db.prepare(evidence).bind(scope.pilotId,scope.epoch,v.lastReceipt,a.shiftGroup,
    i.localId,i.cid,i.generation,i.revision,a.assignmentId,a.assignmentRevision,p.employer,a.employerContractRevision,
    p.key,r.request_id,r.shift_start,r.performed_at,station.room,...desk,v.walked).first();
  guard(valid?.valid === 1 && !p.released);
  summary.signed=true;
  summary.atDesk=at(p.at,station.room,desk);
  summary.available=summary.atDesk && p.field && !p.busy;
  summary.reason=p.busy ? 'already-assigned' : !summary.atDesk ? 'away-from-desk' :
    !p.field ? 'not-current-response-post' : 'standing-by';
  return summary;
}

async function inspect(f, scope, multi, workplaces, verifiedOtherAssignments = []) {
  const eco = await f.owners.economy.careerSnapshot(), group = eco?.population(city,districtId);
  const members = people(f,multi), s = f.state;
  guard(eco?.formal === false && group?.scope === occupationScope && group.formal === false &&
    group.city === city && group.districtId === districtId &&
    new Set(members.map(p=>p.localId)).size === members.length);
  if (workplaces != null) guard(members.every(p=>verifySafetySeat(f.map,city,p,workplaces)));
  const staff = await Promise.all(members.map(p=>verifyMember(f,scope,eco,p)));
  const named = staff.filter(p=>p.assigned).length;
  guard(group.counts['employed:1'] - group.pinned['employed:1'] === named + verifiedOtherAssignments.length &&
    verifiedOtherAssignments.every(a => a.active && !a.formal && a.economyRevision === eco.revision &&
      a.city === city && a.districtId === districtId && a.sector === sector) &&
    new Set([...members.filter(m => m.a).map(m => m.actor.cid), ...verifiedOtherAssignments.map(a => a.cid)]).size ===
      named + verifiedOtherAssignments.length);
  const current = await f.readHead();
  guard(['epochId','worldVersion','sceneRevision','worldMs','motionMs'].every(k=>current?.[k] === f.head[k]));
  const actions = multi ? shiftActivities(f) : safetyActions(f);
  const local = verifiedScene(f);
  const operator = staff[members.findIndex(p=>p.operator)];
  const call = s.call;
  const reviewer = members.find(p=>p.kind === police && p.field);
  const validReview = local && call.review?.actor === reviewer?.localId &&
    whole(call.review?.at,call.at,f.head.worldMs) && whole(call.review.until,f.head.worldMs+1) &&
    call.review.finishedAt == null;
  const wanted = local && (s.stage === 'reviewed' && validReview && !s.dispatchLink && !call.dispatch ? police :
    s.stage === 'arrived' && call.emergency && !call.supportedAt ? fire : null);
  const units = [police,fire].map(kind=>{
    const rows = staff.filter(p=>p.kind===kind);
    const site = safetyStation(f.map,city,kind);
    const field = rows.find(p=>p.available);
    const supplies = kind === fire && wanted === fire ? s.response?.stock[call.emergency] ?? 0 : null;
    const op = kind === fire ? 'crew-dispatch' : 'dispatch-call';
    const ready = Boolean(site && field && wanted === kind && (kind===fire ? supplies>0 : operator?.atDesk) &&
      actions.includes(op));
    return {kind,station:site?.name ?? null,approvedSeats:rows.length,registered:rows.filter(p=>p.assigned).length,
      signed:rows.filter(p=>p.signed).length,onSite:rows.filter(p=>p.atDesk).length,available:rows.filter(p=>p.available).length,
      eligibleOffers:rows.filter(p=>p.eligibleOffer).length,supplies,dispatchEligible:ready,roles:rows};
  });
  const admitted = units.find(u=>u.dispatchEligible);
  return {ok:true,formal:false,synthetic:true,city,districtId,worldMs:f.head.worldMs,selection:f.selection,
    namedAssignments:named,caseNumber:local ? call.number : null,incident:local ? call.emergency ?? call.kind : null,
    jurisdictionVerified:local,dispatchEligible:!!admitted,dispatchKind:admitted?.kind ?? null,units};
}

// This check never confers field authority on a second occupation.
export const inspectCommandDispatch = (frame,spaces,others) =>
  inspect(frame,shiftScope,true,spaces,others.filter(a => a.assignmentId !== frame.response?.assignment?.assignmentId));

export function createSafetyDispatch(db,scope,scene,workplaces) {
  const multi = matchShiftScope(scope);
  if (!multi && !scopeMatches(scope)) throw TypeError('dedicated pilot required');
  const mode = multi ? shiftScope : safetyScope;
  const owner = multi ? createShiftPilot(db,mode,scene) : createSafetyPilot(db,mode);
  const read = () => multi ? readShiftFrame(db,mode,scene) : readSafetyFrame(db,mode);
  const receipt = async id => db.prepare('SELECT op,call_number,world_ms FROM ' +
    (multi ? 'pop_pilot_safety_shift_actions' : 'pop_pilot_safety_actions') +
    ' WHERE epoch=? AND request_id=?').bind(mode.epoch,id).first();
  async function view(q) {
    if (!approved(q)) return denied('outside-jurisdiction');
    try {
      const f = await read();
      return f ? await inspect(f,mode,multi,workplaces) : denied('duty-unavailable');
    } catch { return denied('unverified-safety-evidence'); }
  }
  async function dispatch(q,request) {
    if (!approved(q)) return denied('outside-jurisdiction');
    const {selection,requestId,caseNumber,kind} = request ?? {};
    if (!exact(request,['selection','requestId','caseNumber','kind']) || typeof selection !== 'string' ||
        !whole(caseNumber,1) || ![police,fire].includes(kind) || multi && kind === fire ||
        typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,72}$/.test(requestId)) return denied('invalid-dispatch');
    try {
      const f = await read();
      if (!f) return denied('duty-unavailable');
      const op = kind === police ? 'dispatch-call' : 'crew-dispatch';
      const acknowledge = (v,replayed) => v?.op === op && v.call_number === caseNumber ?
        {ok:true,formal:false,synthetic:true,caseNumber,kind,recordedAt:v.world_ms,replayed} : denied('request-conflict');
      const prior = await receipt(requestId);
      if (prior) return acknowledge(prior,true);
      if (selection !== f.selection) return denied('snapshot-changed');
      const result = await inspect(f,mode,multi,workplaces);
      if (result.dispatchKind !== kind || result.caseNumber !== caseNumber) return denied('no-eligible-unit');
      // The owning service repeats legal review, movement, appointment and
      // scene checks, then CAS commits its original single dispatch receipt.
      const next = await owner.action(op,{selection,requestId});
      if (!next.ok) return denied(next.reason);
      return acknowledge(await receipt(requestId),next.replayed);
    } catch { return denied('dispatch-unavailable'); }
  }
  return Object.freeze({view,dispatch});
}
