// Managed, memory-only candidate preview. Never import a production store.
// The HTTP owner supplies the authenticated character scope and verified
// ground position separately from the request. Neither can come from JSON.
import {expectRevision,requireId,requirePin} from '../../../site/city2d-map-contract.js';
import {clockAnchorAccepted,readPublicClock} from '../../../site/city2d-world-calendar.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {createMetroVisit} from '../../../site/city2d-rebuild-metro-trip.js';

const freeze=Object.freeze;
const deny=reason=>freeze({ok:false,reason});
const count=n=>Number.isSafeInteger(n)&&n>0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);

function subject(scope) {
  if (typeof scope==='string') return 'scope/'+requireId(scope);
  if (!count(scope?.epochAt)||!count(scope.generation)) throw Error('invalid scope');
  return 'actor/'+JSON.stringify([requireId(scope.epochId),scope.epochAt,requireId(scope.cid),scope.generation]);
}

function action(request) {
  if (!request||typeof request!=='object'||Array.isArray(request)||
      !Object.hasOwn(request,'id')||!Object.hasOwn(request,'seq')||
      !Number.isSafeInteger(request.seq)||request.seq<0) return false;
  const enter=request.id==='enter';
  const keys=enter?['id','seq','lineId','stationId','exitId']:['id','seq'];
  if (Object.keys(request).some(k=>!keys.includes(k))) return false;
  if (enter) {
    requireId(request.lineId);requireId(request.stationId);
    if (request.exitId!=null) requireId(request.exitId);
    return true;
  }
  return typeof request.id==='string'&&request.id.length<=264&&
    (/^(?:wait|board|alight|exit|ack)$/.test(request.id)||/^(?:choose|exit):.+$/.test(request.id));
}

export function createMetroHost({pin,currentPin=()=>pin,lines,clock}) {
  const fixed=freeze({...requirePin(pin)}),check=()=>expectRevision(currentPin(),fixed);
  const roster=[...lines].map(compileMetroLine),active=new Map();
  if (new Set(roster.map(l=>l.id)).size!==roster.length) throw Error('duplicate metro line');
  let previous=null;
  check();

  // Freeze one server tick per request, including all nested UI and
  // dispatch checks. Only motionMs advances the trains. No client clock is
  // permitted to advance the ledger or influence an acceptance window.
  function sample() {
    const c=clock(),value=readPublicClock(c),receivedAt=performance.now();
    if (value?.epoch!==railMotionProtocol||!clockAnchorAccepted(previous,value,receivedAt)) return null;
    previous={...value,receivedAt};
    const {protocol,revision,worldMs,motionMs,rate,paused}=c;
    return freeze({protocol,revision,worldMs,motionMs,rate,paused});
  }
  function query(scope,request,verifiedFoot,write) {
    let key;
    try { key=subject(scope); } catch { return deny('scope-required'); }
    if (write) {
      try { if (!action(request)) return deny('invalid-request'); }
      catch { return deny('invalid-request'); }
    }
    try { check(); } catch { return deny('map-unavailable'); }
    let tick;
    try { tick=sample(); } catch { return deny('clock-unavailable'); }
    if (!tick) return deny('clock-unavailable');
    try { check(); } catch { return deny('map-unavailable'); }
    const row=active.get(key)??{seq:0,visit:null,settled:false};
    row.clock=tick;
    if (write) {
      if (request.seq!==row.seq) return deny('out-of-date');
      if (tick.paused) return deny('paused');
      const {id}=request;
      if (id==='enter') {
        if (row.visit) return deny('visit-pending');
        if (!point(verifiedFoot)) return deny('foot-required');
        const metro=createRebuildMetro({pin:fixed,currentPin,lines:roster,clock:()=>row.clock});
        const {lineId,stationId,exitId}=request;
        const visit=createMetroVisit({metro,lineId,stationId,exitId,point:[...verifiedFoot]});
        if (!visit) return deny('invalid-entrance');
        row.visit=visit;
        row.settled=false;
      } else if (id==='ack') {
        // Read the *committed* foot from the ground owner after handoff.
        // Keep the sequence even after discarding the entire old visit.
        const end=row.visit?.step();
        if (end?.stage!=='outside'||!point(verifiedFoot)||
            verifiedFoot.some((x,k)=>x!==end.point[k])) return deny('ground-unconfirmed');
        row.visit=null;
        row.settled=true;
      } else if (!row.visit?.act(id)) return deny('action-unavailable');
      row.seq++;
      active.set(key,row);
    }
    const pose=row.visit?.step()??null;
    if (pose?.blocked&&pose.blocked!=='paused') return deny(pose.blocked);
    const saved=row.visit?.save()??null;
    const actions=freeze((row.visit?.actions()??[]).map(freeze));
    try { check(); } catch { return deny('map-unavailable'); }
    return freeze({ok:true,pin:fixed,clock:tick,seq:row.seq,settled:row.settled,saved,pose,actions});
  }
  return freeze({read:scope=>query(scope,null,null,false),
    act:(scope,request,verifiedFoot)=>query(scope,request,verifiedFoot,true)});
}
