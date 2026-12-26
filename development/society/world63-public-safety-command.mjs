// One owner and one snapshot selector from morning recruitment to the
// afternoon returns. Only bounded, anonymous summaries leave this module.
import {stationOccupancy} from './world63-public-safety-command-viewport.mjs';
import {deny} from './world63-public-safety-authority.mjs';
import {safetyRole} from './world63-public-safety-planning.mjs';
import {matchShiftScope,shiftScope} from './world63-public-safety-shift-authority.mjs';
import {projectShift,commitShift,priorShift} from './world63-public-safety-shifts.mjs';
import {createMutualAid} from './world63-public-safety-mutual-aid.mjs';
import {commandRoster,nominate} from './world63-public-safety-command-authority.mjs';
import {auxiliaryPosition,commandConfig,readCommandFrame} from './world63-public-safety-command-frame.mjs';
import {commandActor} from './world63-public-safety-command-response.mjs';
import {nextCommand,stepCommand} from './world63-public-safety-command-operations.mjs';

function morning(s) {
  if (!s.ok) return s;
  return {...s,command:{phase:'aid'},capabilities:s.aid.returned ? ['command-begin'] : s.capabilities};
}
function project(f,replayed=false) {
  const c = f.state.combined, due = nextCommand(f), base = projectShift(f,replayed);
  const staff = commandRoster(c).map(j => {
    const p = f.crew[j.n], v = p && auxiliaryPosition(f,p), r = p?.row;
    const role = safetyRole(j.roleKey);
    return {role:role.title,duty:role.duty,hired:!!p?.assignment,checkedInAt:r?.checkedInAt,
      leavingAt:r?.relievedAt,homeAt:r?.homeAt,active:!!p?.signed && !p.claim.ends && !r.leave,
      location:v && {room:v.room.startsWith('road-') ? 'home' : v.room,phase:v.phase,
        position:v.room.startsWith('road-') ? undefined : v.position,metres:v.walked/24,doors:v.crossedDoors},
      service:r?.service && {kind:r.service.service,at:r.service.performedAt,payable:false},
      event:r?.event && {ticket:r.event.ticket,restored:r.event.restored,kind:r.event.kind,
        number:r.event.number,care:r.event.care,hazard:r.event.hazard,branch:r.event.branch,
        arrivedAt:r.event.arrivedAt,consumedAt:r.event.consumedAt,completedAt:r.event.completedAt,
        metres:r.event.metres,crossedDoors:r.event.crossedDoors,
        issuedAt:r.event.issuedAt,restockedAt:r.event.restockedAt,returnedAt:r.event.returnedAt,
        recoveredAt:r.event.recoveredAt,progress:r.event.progress,districtClosed:r.event.districtClosed}};
  });
  const index = commandActor(c,due);
  return {...base,capabilities:due ? [due] : [],command:{...stationOccupancy(f),phase:c.phase,role:staff[index]?.role,staff,
    active:base.staff.filter(p => p.active).length + staff.filter(p => p.active).length,
    first:{number:c.first.number,arrivedAt:c.first.arrivedAt,resolvedAt:c.first.resolvedAt,returnedAt:c.first.returnedAt},
    audit:c.audit,localVerified:c.localVerified,recorded:staff.filter(p => p.service).length,
    vest:c.vest,kit:c.kit,checkouts:c.checkouts,field:c.field?.stage,
    joint:c.joint && {stock:c.joint.stock,used:c.joint.used,dispatch:c.joint.dispatch,
      handoffs:c.joint.handoffs.map(t=>({from:staff[t.from].role,to:staff[t.to].role,offeredAt:t.offeredAt,
        acceptedAt:t.acceptedAt,homeAt:t.homeAt})),
      pending:c.pending && {from:staff[c.pending.from].role,to:staff[c.pending.to].role,
        offeredAt:c.pending.offeredAt,acceptedAt:c.pending.acceptedAt},
      status:f.state.response?.stage,kind:f.state.response?.incident?.kind},
    shortage:!due && c.phase === 'roster' ? commandRoster(c)[c.index]?.emergency ??
      (c.index === 4 ? 'inspection-kit' : 'vest') : null}};
}
const denied = () => deny('command-evidence-unavailable');
export function createSafetyCommand(db,scope,api,spaces) {
  if (!matchShiftScope(scope) || typeof spaces?.workplaceSpace !== 'function')
    throw TypeError('signed multiscene and workplace owners required');
  const aid = createMutualAid(db,scope,api);
  async function view(replayed=false) {
    try {
      const mode = await commandConfig(db);
      if (!mode) return denied();
      if (mode.phase === 'aid') return morning({...await aid.view(),replayed});
      return project(await readCommandFrame(db,api,spaces,mode),replayed);
    } catch { return denied(); }
  }
  async function action(op,q) {
    if (typeof op !== 'string' || !q || Object.keys(q).some(k => !['selection','requestId'].includes(k)) ||
        typeof q.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,72}$/.test(q.requestId)) return deny('invalid-command');
    try {
      const mode = await commandConfig(db);
      if (!mode) return denied();
      if (mode.phase === 'aid' && op !== 'command-begin') return morning(await aid.action(op,q));
      const old = await priorShift(db,q.requestId);
      if (old) return old.op === op ? view(true) : deny('request-conflict');
      if (mode.phase === 'aid' && !(await aid.view()).aid?.returned) return deny('aid-incomplete');
      const f = await readCommandFrame(db,api,spaces,mode);
      if (q.selection !== f.selection) return deny('snapshot-changed');
      if (nextCommand(f) !== op) return deny('action-unavailable');
      if (op === 'command-apply') {
        const c = f.state.combined, j = commandRoster(c)[c.index];
        const result = await nominate(db,j,c).seekWork(db,shiftScope,{requestId:q.requestId,selection:j.localId});
        return result.ok && result.state === 'employed-in-pilot' && result.moneyMoved === 0 ?
          view(result.replay) : deny(result.reason ?? 'assignment-not-confirmed');
      }
      const step = await stepCommand(f,op,q.requestId,spaces);
      if (await commitShift(f,op,q.requestId,step)) return view();
      return (await priorShift(db,q.requestId))?.op === op ? view(true) : deny('snapshot-changed');
    } catch (err) {
      return /^[a-z-]{1,78}$/.test(err.message) ? deny(err.message) : denied();
    }
  }
  return Object.freeze({view:() => view(),action});
}
