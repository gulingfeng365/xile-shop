// Managed, memory-only candidate preview. Never import a production store.
// The HTTP owner supplies the authenticated character scope and verified
// ground position separately from the request. Neither can come from JSON.
import {expectRevision,requireId,requirePin} from '../../../site/city2d-map-contract.js';
import {clockAnchorAccepted,readPublicClock} from '../../../site/city2d-world-calendar.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {compilePassage,isPassage} from '../../../site/city2d-rebuild-passage.js';
import {createPassageVisit} from '../../../site/city2d-rebuild-passage-trip.js';
import {createMetroVisit} from '../../../site/city2d-rebuild-metro-trip.js';
import {confirmMetroChange,rebindMetroVisit,retainedJourneys,stationChange} from './metro-revision.mjs';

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
  if(typeof request.id==='string'&&request.id.startsWith('transfer:'))
    return request.id.length<=522&&/^transfer:[^:]{1,256}:[^:]{1,256}$/.test(request.id);
  return typeof request.id==='string'&&request.id.length<=264&&
    (/^(?:wait|board|alight|exit|ack)$/.test(request.id)||/^(?:choose|exit):.+$/.test(request.id));
}

export function createMetroHost({pin,currentPin,lines=[],clock,resolveLine,canTransfer}) {
  let fixed=freeze({...requirePin(pin)}),active=new Map(),transition=null;
  currentPin??=()=>fixed;
  const check=()=>expectRevision(currentPin(),fixed);
  const roster=[...lines].map(source=>isPassage(source.id)?compilePassage(source):compileMetroLine(source));
  const compiled=new Map(roster.map(l=>[l.id,l]));
  if(compiled.size!==roster.length)throw Error('duplicate metro line');
  if(resolveLine&&(compiled.size||typeof resolveLine!=='function'))throw Error('multiple metro owners');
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
  function resolve(id,foot){
    if(!resolveLine)return compiled.get(id);
    const source=resolveLine(id,foot);
    if(source?.id!==id)return null;
    return isPassage(id)?compilePassage(source):compileMetroLine(source);
  }
  function links(row){
    return {canTransfer,resolveLine:id=>{
      if(isPassage(id))return null;
      const target=resolve(id,row.foot);
      return target?.district===row.line.district?target:null;
    }};
  }
  // Preserve the original verified street gate through any number of
  // changes. Nothing in a client action may move that outdoor foot.
  function entrance(row,anchor){
    const line=anchor?resolve(anchor.lineId,row.foot):row.line;
    if(!line||line.district!==row.line.district||!line.stations)return null;
    for(const s of line.stations)for(const gate of [s,...s.exits]){
      if(anchor&&(anchor.stationId!==s.id||anchor.exitId!==gate.id))continue;
      if(Math.hypot(gate.point[0]-row.foot[0],gate.point[1]-row.foot[1])<=16)
        return freeze({lineId:line.id,stationId:s.id,exitId:gate.id});
    }
    return null;
  }
  function query(scope,request,verifiedFoot,write) {
    if(transition)return deny('map-update-pending');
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
        const {lineId,stationId,exitId}=request;
        // Pin just this rider's authenticated district line. A browser
        // cannot provide geometry, a timetable or a resident district.
        const line=resolve(lineId,verifiedFoot);
        if(!line)return deny('invalid-entrance');
        row.line=line;row.foot=freeze([...verifiedFoot]);
        const options={pin:fixed,currentPin,clock:()=>row.clock};
        const intent={lineId,stationId,exitId,point:[...verifiedFoot]};
        const visit=isPassage(lineId)?createPassageVisit({...intent,...options,passage:line}):
          createMetroVisit({...intent,metro:createRebuildMetro({...options,lines:[line],...links(row)})});
        if (!visit) return deny('invalid-entrance');
        row.visit=visit;
        row.settled=false;
      } else if (id==='ack') {
        // Read the *committed* foot from the ground owner after handoff.
        // Keep the sequence even after discarding the entire old visit.
        const end=row.visit?.step();
        if (end?.stage!=='outside'||!point(verifiedFoot)||
            verifiedFoot.some((x,k)=>x!==end.point[k])) return deny('ground-unconfirmed');
        row.visit=null;row.exit=null;row.line=null;row.anchor=null;row.foot=null;
        row.settled=true;
      } else if(id.startsWith('transfer:')){
        if(!row.visit||!point(verifiedFoot)||!row.foot.every((n,k)=>n===verifiedFoot[k]))
          return deny('foot-required');
        const anchor=row.anchor??entrance(row);
        if(!anchor||!row.visit.act(id))return deny('action-unavailable');
        row.anchor=anchor;
      } else if (!row.visit?.act(id)) return deny('action-unavailable');
      row.seq++;
      active.set(key,row);
    }
    const pose=row.visit?.step()??null;
    if (pose?.blocked&&pose.blocked!=='paused') return deny(pose.blocked);
    const saved=row.visit?.save()??null;
    if(saved?.stage==='exit'||saved?.stage==='passage')row.exit=saved;
    const actions=freeze((row.visit?.actions()??[]).map(freeze));
    try { check(); } catch { return deny('map-unavailable'); }
    return freeze({ok:true,pin:fixed,clock:tick,seq:row.seq,settled:row.settled,saved,pose,actions});
  }
  // Serialize only a verified in-process visit. A pending exit keeps its
  // last receipt even after the lift is outside, until ground acknowledges.
  function checkpoint(scope){
    const packet=query(scope,null,null,false);
    if(!packet.ok)throw Error('metro unavailable');
    const record=active.get(subject(scope));
    const saved=packet.saved??record?.exit??null;
    if(!!packet.pose!==!!saved)throw Error('lost pending exit');
    return freeze({pin:fixed,seq:packet.seq,settled:packet.settled,clock:packet.clock,saved,
      ...(record?.anchor?{anchor:record.anchor}:{})});
  }
  async function restore(scope,entry,verifiedFoot){
    const key=subject(scope),{pin,seq,settled,clock:prior,saved}=structuredClone(entry);
    check();expectRevision(fixed,pin);
    const tick=sample(),old=readPublicClock(prior);
    if(transition||active.has(key)||!tick||!old||old.epoch!==railMotionProtocol||
       old.worldMs>tick.worldMs||old.phase>tick.motionMs||old.revision>tick.revision||
       !Number.isSafeInteger(seq)||seq<0||typeof settled!=='boolean'||
       (saved===null?settled!==(seq>0):!saved||!seq||settled||!point(verifiedFoot)))
      throw Error('invalid metro checkpoint');
    const row={seq,settled,clock:tick,visit:null};
    if(entry.anchor&&(!saved||isPassage(saved.lineId))||saved?.proof?.kind==='transfer'&&!entry.anchor)
      throw Error('invalid transfer anchor');
    if(saved){
      const line=resolve(saved.lineId,verifiedFoot);
      if(!line)throw Error('missing active line');
      row.foot=freeze([...verifiedFoot]);row.line=line;
      if(entry.anchor){
        row.anchor=entrance(row,entry.anchor);
        if(!row.anchor)throw Error('invalid transfer origin');
      }
      const visit=await rebindMetroVisit({source:saved,lines:[line],previous:fixed,current:fixed,
        row,livePin:currentPin,...links(row)});
      Object.assign(row,visit);
    }
    check();expectRevision(fixed,pin);
    if(transition||active.has(key))throw Error('metro busy');
    active.set(key,row);
  }
  // Private population observation. The population owner authenticates the
  // full subject first. This owner independently checks the same character,
  // map and tick. Scope strings (managed guests) cannot identify a resident.
  // No boarding proof, ticket, seat, chosen action or writable visit escapes.
  function observe(scope,expected) {
    if(!scope||typeof scope!=='object')throw Error('resident scope required');
    expectRevision(fixed,expected);
    const result=query(scope,null,null,false);
    if(!result.ok||result.clock.worldMs!==scope.worldMs)throw Error('journey sample unavailable');
    const {epochId,epochAt,cid,generation}=scope;
    const {pose}=result;
    const state=!pose?'absent':pose.stage==='outside'?'handoff':'present';
    let position=null;
    if(state==='present'){
      const {stage,status,point,depthM,lineId,stationId,toId}=pose;
      position=freeze({stage,status,point:freeze([...point]),depthM,lineId,stationId,toId:toId??null});
    }
    return freeze({verified:true,pin:result.pin,epochId,epochAt,cid,generation,
      worldMs:result.clock.worldMs,state,position});
  }
  // A map switch stages every live visit before exposing the new pointer.
  // Rejected preparations leave the original owner, clock and receipts live.
  // The hook is internal to createNationalMap. It is never an HTTP action.
  async function stageMapChange(change) {
    check();
    expectRevision(change.previous.pin,fixed);
    if(transition)throw Error('map update already pending');
    const token=transition={},next=freeze({...requirePin(change.current.pin)});
    const rows=new Map(),livePin=()=>transition===token?next:currentPin();
    const cancel=()=>{if(transition===token)transition=null};
    try{
      const rail=stationChange(change);
      let retained=null;
      if(rail){
        if(!resolveLine)throw Error('a rail revision requires a verified snapshot resolver');
        retained=await retainedJourneys(change,rail,[...active.values()]);
      }else{
        const serving=resolveLine?[...new Set([...active.values()].map(r=>r.line).filter(Boolean))]:roster;
        await confirmMetroChange(change,serving,{onDemand:!!resolveLine});
      }
      const tick=sample();
      if(!tick||tick.paused)throw Error('no running metro clock');
      for(const [key,old] of active){
        const row={seq:old.seq+1,settled:old.settled,visit:null,clock:tick};
        if(old.visit){
          const source=old.visit.save()??old.exit;
          row.foot=old.foot;row.anchor=old.anchor;
          row.line=retained?retained(source.lineId):source.lineId===old.line.id?old.line:resolve(source.lineId,old.foot);
          if(!row.line||row.line.district!==old.line.district)throw Error('missing transfer line');
          const lines=[row.line];
          if(retained&&source.proof.kind==='transfer')lines.push(retained(source.proof.fromLineId));
          const migrated=await rebindMetroVisit({source,lines,previous:fixed,current:next,row,livePin,...links(row)});
          Object.assign(row,migrated);
        }
        rows.set(key,row);
      }
      check();
      const commit=()=>{
        if(transition!==token)throw Error('map update cancelled');
        check();
        fixed=next;active=rows;transition=null;
      };
      return freeze({commit,cancel});
    }catch(error){cancel();throw error}
  }
  return freeze({stageMapChange,observe,checkpoint,restore,read:scope=>query(scope,null,null,false),
    act:(scope,request,verifiedFoot)=>query(scope,request,verifiedFoot,true)});
}
