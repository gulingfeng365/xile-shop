// One bounded frame for command, shifts and the three field services. No
// positions are inferred from the job catalog or yesterday's attendance.
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {city,districtId,responseProfile,sector} from './world63-public-safety-authority.mjs';
import {safetyStation} from './world63-public-safety-planning.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {readShiftFrame} from './world63-public-safety-shifts.mjs';
import {shiftPosition} from './world63-public-safety-shift-operations.mjs';
import {verifySafetySeat} from './world63-public-safety-workplaces.mjs';
import {commandRoster,commandWindows,commandVersion} from './world63-public-safety-command-authority.mjs';
import {guest} from './world63-public-safety-field-authority.mjs';
import {validField} from './world63-public-safety-field-operations.mjs';
import {at,demand} from './world63-public-safety-walk.mjs';

const {epoch,pilotId} = shiftScope;
const check = ok => demand(ok,'command-authority-mismatch');
const okPerson = (i,j) => i?.ok && i.synthetic && !i.formal && i.principalKind === 'npc' &&
  i.localId === j.localId && i.actorIndex === j.actorIndex && i.homePlotId === j.home &&
  i.generation === 1 && i.revision === 1 && i.city === city && i.districtId === districtId;
const config = `SELECT c.initial_vest,c.initial_kit,json_extract(s.body,'$.combined.phase') AS phase
  FROM pop_pilot_safety_shift_command c JOIN pop_pilot_safety_shifts s USING(epoch)
    JOIN pop_pilot_safety_shift_aid g USING(epoch)
  WHERE c.epoch=? AND c.version=?
    AND (json_type(s.body,'$.combined.joint') IS NULL OR EXISTS(
      SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_joint_gate'))
    AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN (
      'pop_pilot_safety_shift_command_gate','pop_pilot_safety_shift_command_fixed',
      'pop_pilot_safety_shift_command_keep','pop_pilot_safety_shift_command_applicant',
      'pop_pilot_safety_shift_command_step','pop_pilot_safety_shift_aid_gate',
      'pop_pilot_safety_shift_step'))=7`;
export async function commandConfig(db) {
  // Avoid returning the long fire route for the morning shift.
  const row = await db.prepare(config).bind(epoch,commandVersion).first();
  return row?.phase ? row : null;
}

export function auxiliaryPosition(f,p) {
  const c = f.state.combined;
  const response = f.state.response;
  return p.row?.leave ?? p.row?.hold ?? (p.job.n === c.index && c.field?.unit ||
    response?.roleKey === p.job.roleKey && response.unit || p.row?.commute);
}
export function peers(f,exclude) {
  return [...f.staff.map(p => shiftPosition(f,p)),
    ...f.crew.filter(p => p !== exclude).map(p => auxiliaryPosition(f,p)),
    ...(exclude ? [f.state.caller] : [])].filter(Boolean);
}
function verifyJob(f,j,i,a,claims,services,spaces) {
  const c = f.state.combined, station = safetyStation(f.map,city,j.branch), row = c.rows[j.n];
  const signed = f.extraAttendance.find(d => d.actor_index === j.actorIndex);
  const slot = station?.room + ':' + j.seat.join(',');
  const claim = claims.find(k => k.actor_index === j.actorIndex);
  const receipt = services.find(k => k.actor_index === j.actorIndex);
  const now = f.head.worldMs;
  check(okPerson(i,j) && i.certificates.includes(j.certificate) && i.experience >= (j.n === 1 ? 6 : 2) &&
    i.age >= 20 && i.age < 65 && i.education >= 12 && station &&
    verifySafetySeat(f.map,city,{kind:j.branch,key:j.roleKey,desk:j.seat},spaces));
  const p = {job:j,actor:i,assignment:a,station,slot,row,signed,claim,receipt};
  if (!a) {
    check(!row && !claim && !signed && !receipt && c.index === j.n && c.phase === 'roster');
    return p;
  }
  const windows = commandWindows(c,j.branch);
  check(a.active && !a.formal && a.employerOpen && a.generation === i.generation &&
    a.cid === i.cid && a.identityRevision === i.revision && a.localId === i.localId &&
    a.roleKey === j.roleKey && a.employerId === j.employerId && a.city === city && a.districtId === districtId &&
    a.sector === sector && a.wagePerShift === j.wage && a.currency === '联邦币' &&
    a.site?.plotId === station.plotId && a.site.floor === 1 && a.desk?.room === station.room &&
    a.shiftGroup === (j.group ?? 0) && a.shifts?.length === windows.length &&
    windows.every((w,n) => a.shifts[n].startMinute === w.startMinute && a.shifts[n].durationMinutes === w.durationMinutes) && a.assignmentRevision === j.index+1 &&
    a.economyRevision === f.staff[0].assignment.economyRevision);
  p.shift = scheduleIntent(a.shifts,a.shiftGroup,now);
  check(p.shift?.scheduled);
  if (!signed) {
    check(!row?.checkedInAt && !row?.leave && !receipt && !claim && c.index === j.n && c.phase === 'roster');
    return p;
  }
  check(row?.checkedInAt === signed.performed_at && signed.performed_at <= now && signed.shift_start === p.shift.shiftStart &&
    signed.role_key === j.roleKey && signed.cid === i.cid && signed.assignment_id === a.assignmentId &&
    signed.assignment_rev === a.assignmentRevision && signed.employer_id === j.employerId &&
    signed.employer_rev === a.employerContractRevision && signed.actor_id === i.localId &&
    signed.generation === i.generation && signed.identity_rev === i.revision && signed.shift_group === (j.group ?? 0) &&
    signed.origin === 'authorized-local-placement' && claim?.attendance === signed.request_id &&
    claim.cid === i.cid && claim.opens === row.checkedInAt && claim.slot === slot &&
    claim.ends === (row.homeAt ?? null) && row.commute?.walked > 0 && row.commute.crossedDoors === 2 &&
    at(row.commute,station.room,j.desk));
  if (claim.ends) check(claim.ends <= now && row.leave.crossedDoors === 2 && row.leave.walked > 0 &&
    at(row.leave,j.home+':1',row.origin));
  if (row.service) check(row.service.payable === false && receipt?.reference_key === row.service.reference &&
    receipt.performed_at === row.service.performedAt && receipt.performed_at <= now && receipt.cid === i.cid &&
    receipt.role_key === j.roleKey && receipt.assignment_id === a.assignmentId &&
    receipt.assignment_rev === a.assignmentRevision && receipt.shift_start === signed.shift_start &&
    receipt.employer_id === a.employerId && receipt.employer_rev === a.employerContractRevision);
  else check(!receipt && !row.leave);
  return p;
}
export function fieldFrame(f) {
  const {state:{combined:c}} = f, p = f.crew[c.index];
  return {db:f.db,map:f.map,head:f.head,job:p.job,actor:p.actor,assignment:p.assignment,commute:p.row.commute,
    station:p.station,attendance:p.signed,guest:f.guest,survey:f.survey,state:c.field,peers:peers(f,p)};
}

// Only the two acknowledged fire watches are inspected here. The incoming
// member cannot continue after a refresh if either handover signature or
// any prior scene, equipment or service receipt has disappeared.
async function verifyJointLog(f) {
  const {db,state:s} = f, c = s.combined;
  if (c.index < 5) return;
  const rows = (await db.prepare(`SELECT l.*,a.attendance_id FROM pop_pilot_safety_shift_command_log l
    JOIN pop_pilot_safety_shift_actions a USING(epoch,request_id,op,actor_index)
    WHERE l.epoch=? AND l.seq=a.seq AND l.at_ms=a.world_ms AND l.room=a.room AND l.x=a.x AND l.y=a.y
      AND l.op IN ('command-fire-offer','command-fire-accept','command-crew-dispatch','command-crew-issue',
      'command-crew-arrive','command-crew-assist','command-crew-complete','command-crew-sign-return')
    ORDER BY l.seq LIMIT 17`).bind(epoch).all()).results;
  let used = 0;
  const checkStep = (p,op,time,point) => {
    if (time == null) return;
    const entry = rows[used++];
    check(entry?.actor_index===p.job.actorIndex && entry.op===op && entry.at_ms===time &&
      entry.attendance_id===p.signed?.request_id && entry.at_ms<=f.head.worldMs);
    if (point) check(entry.room===p.station.room && entry.x===point[0] && entry.y===point[1]);
    else check(entry.room==='street' && entry.doors===1 && entry.walked>0);
    return entry;
  };
  for (const transfer of [...c.joint.handoffs,c.pending].filter(Boolean)) {
    const from = f.crew[transfer.from], to = f.crew[transfer.to];
    check(from?.signed && to?.job.emergency && transfer.from+1===transfer.to && to.actor.cid!==from.actor.cid);
    const offer = checkStep(from,'command-fire-offer',transfer.offeredAt,from.job.seat);
    const accept = checkStep(to,'command-fire-accept',transfer.acceptedAt,to.job.desk);
    check(offer?.request_id===transfer.offerId && accept?.request_id===transfer.acceptId);
    if (!accept) continue;
    check(offer && accept.seq===offer.seq+1 && from.signed.shift_start<to.signed.shift_start);
    const event = to.row?.event ?? (s.response?.roleKey===to.job.roleKey ? s.response.incident : null);
    if (!event) continue;
    check(event.kind===to.job.emergency && event.number===transfer.to-2);
    checkStep(to,'command-crew-dispatch',event.dispatchedAt,to.job.desk);
    checkStep(to,'command-crew-issue',event.issuedAt,to.job.seat);
    const arrival = checkStep(to,'command-crew-arrive',event.arrivedAt);
    const effort = checkStep(to,'command-crew-assist',event.consumedAt==null ? null : event.consumedAt+120000);
    const completion = checkStep(to,'command-crew-complete',event.completedAt);
    for (const row of [effort,completion].filter(Boolean)) check(arrival && row.x===arrival.x && row.y===arrival.y);
    const back = checkStep(to,'command-crew-sign-return',event.returnedAt,to.job.desk);
    if (back) check(back.doors===2 && back.service_ref===to.receipt?.reference_key &&
      event.care?.state==='pending' && !event.care.visibleInjury && !event.care.healthChanged);
  }
  check(rows.length===used);
}

export async function readCommandFrame(db,api,spaces,admission) {
  const f = await readShiftFrame(db,shiftScope,api,true);
  const c = f?.state.combined;
  check(c && c.phase === admission.phase && f.operator.active && f.field.active &&
    f.state.team === 1 && f.state.aid?.status === 'approved' && f.state.handover?.acceptedAt &&
    f.staff.every(p => p.assignment && p.signed) && Array.isArray(c.rows) && c.rows.length <= commandRoster(c).length &&
    Number.isSafeInteger(c.index) && c.index >= 0 && c.index <= commandRoster(c).length);
  if (c.phase === 'aid') return f;
  const count = Math.max(c.rows.length,c.phase === 'roster' ? c.index + 1 : 0);
  const jobs = commandRoster(c).slice(0,count);
  const identity = j => readPilotLocalIdentity(db,{pilotId,epoch,localId:j.localId});
  const [ids,assignments,batch] = await Promise.all([
    Promise.all([...jobs,guest].map(identity)),
    Promise.all(jobs.map(j => f.owners.economy.readAssignmentForPilot('local-assignment:'+j.localId))),
    db.batch([db.prepare(`SELECT k.* FROM pop_pilot_safety_shift_command_claims k
      JOIN pop_pilot_duty_receipt r ON r.epoch_id=k.epoch AND r.request_id=k.attendance AND r.kind='checkin'
        AND k.actor_index=r.actor_index AND k.cid=r.cid
      JOIN pop_pilot_safety_shift_command_log a ON a.epoch=k.epoch AND a.actor_index=k.actor_index
        AND 'arrival:'||a.request_id=r.proof_key AND a.op='command-commute' AND a.phase='arrived'
        AND a.doors=2 AND a.walked>0 AND a.at_ms=k.opens
      JOIN pop_pilot_safety_shift_command_log m ON m.epoch=k.epoch AND m.seq=a.seq+1 AND m.actor_index=k.actor_index
        AND m.op='command-sign' AND 'join:'||m.request_id=k.attendance AND m.at_ms=k.opens
        AND m.room=a.room AND m.x=a.x AND m.y=a.y AND m.walked=a.walked AND m.doors=a.doors
      WHERE k.epoch=? AND (k.ends IS NULL OR EXISTS (
        SELECT 1 FROM pop_pilot_safety_shift_command_log z WHERE z.epoch=k.epoch AND z.actor_index=k.actor_index
          AND z.op='command-back' AND z.phase='arrived' AND z.doors=2 AND z.at_ms=k.ends))`).bind(epoch),
      db.prepare(`SELECT r.* FROM pop_pilot_duty_receipt r JOIN pop_pilot_safety_shift_command_log a
        ON a.epoch=r.epoch_id AND a.actor_index=r.actor_index AND a.service_ref=r.reference_key
          AND 'activity:'||a.request_id=r.proof_key AND 'task:'||a.request_id=r.request_id
        WHERE r.epoch_id=? AND r.kind='service' AND r.actor_index NOT BETWEEN 4800 AND 4803`).bind(epoch),
      db.prepare(`SELECT * FROM pop_pilot_safety_shift_command_log WHERE epoch=? ORDER BY seq DESC LIMIT 1`).bind(epoch),
      db.prepare(`SELECT json_array_length(body,'$.assignments') AS jobs, json_extract(body,'$.group.revision') AS rev
        FROM pop_pilot_economy_head WHERE epoch=?`).bind(epoch)])
  ]);
  const [claims,services,[last],[economy]] = batch.map(b => b.results);
  f.guest = ids.at(-1);
  check(okPerson(f.guest,guest) && f.guest.employmentStatus === 'otherInactive' && economy.jobs === economy.rev &&
    new Set([...ids,f.citizen,...f.staff.map(p => p.actor)].map(i => i.cid)).size === ids.length+5 &&
    assignments.filter(Boolean).length + f.staff.length === economy.jobs);
  f.crew = jobs.map((j,n) => verifyJob(f,j,ids[n],assignments[n],claims,services,spaces));
  const active = claims.filter(k => k.ends == null);
  check(claims.length === f.extraAttendance.length && f.crew.filter(p => p.signed).length === claims.length &&
    f.crew.filter(p => p.receipt).length === services.length &&
    active.length+f.staff.filter(p => p.active).length <= 4 && new Set(active.map(k => k.slot)).size === active.length);
  const mark = c.last;
  if (last) {
    const person = f.crew.find(p => p.job.actorIndex === last.actor_index);
    const v = person && auxiliaryPosition(f,person);
    check(v && mark?.actor === last.actor_index && mark.role === person.job.roleKey &&
      last.room === v.room && last.x === v.position[0] && last.y === v.position[1] &&
      last.doors === v.crossedDoors && last.walked === v.walked && last.phase === v.phase &&
      last.at_ms <= f.head.worldMs && last.vest === c.vest && last.kit === c.kit && last.checkouts === c.checkouts);
  } else check(!mark && c.vest === admission.initial_vest && c.kit === admission.initial_kit && !c.checkouts);
  if (c.field) {
    const p = f.crew[c.index], fire = p.job.branch === 'fire';
    const row = await db.prepare('SELECT surveys FROM pop_pilot_safety_shift_command WHERE epoch=?').bind(epoch).first();
    f.survey = JSON.parse(row.surveys)[p.job.kind];
    check(p.signed && !p.claim.ends && c.field.supplied === (fire ? admission.initial_kit : admission.initial_vest) &&
      c.field.available === (fire ? c.kit : c.vest) && (fire || c.field.checkouts === c.checkouts) &&
      (!c.field.opener || c.field.opener === p.signed.request_id) && validField(fieldFrame(f)));
  }
  if (c.joint) {
    const r = f.state.response;
    if (r) {
      const p = f.crew[c.index], profile = responseProfile(r.roleKey);
      check(profile && p?.signed && p.job.actorIndex === profile.index && p.job.roleKey === profile.key &&
        profile.certificates.every(k => p.actor.certificates.includes(k)) && !p.claim.ends &&
        p.signed.request_id === r.duty?.requestId && p.signed.shift_start === r.duty.shiftStart &&
        p.signed.performed_at === r.duty.checkedInAt && r.unit &&
        r.stock[p.job.emergency] === c.joint.stock[p.job.emergency] &&
        (!r.incident || (r.incident.number === f.state.call.number && r.incident.reportedAt === f.state.call.at &&
          r.incident.kind === p.job.emergency && r.incident.kind === f.state.call.emergency)));
      f.response = {...p,profile,commute:p.row.commute};
    }
    for (const kind of ['fire','flood']) {
      const issued = Number(r?.incident?.kit === kind && !r?.incident?.consumedAt);
      check([c.joint.stock[kind],c.joint.supplied[kind],c.joint.used[kind]].every(v => [0,1].includes(v)) &&
        c.joint.stock[kind]+c.joint.used[kind]+issued === c.joint.supplied[kind]);
    }
    await verifyJointLog(f);
    check(c.joint.handoffs.length <= 2 && c.joint.handoffs.every((t,n) => t.from === n+4 && t.to === n+5 &&
      t.offeredAt <= t.acceptedAt && t.acceptedAt < t.homeAt && f.crew[t.from]?.row?.homeAt === t.homeAt));
  }
  const current = await f.readHead();
  check(['worldVersion','sceneRevision','worldMs','motionMs'].every(k => f.head[k] === current?.[k]));
  f.selection += '-command-'+economy.rev;
  f.peers.push(...f.crew.map(p => auxiliaryPosition(f,p)).filter(Boolean));
  return f;
}
