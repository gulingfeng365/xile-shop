// A read-only local mirror of an authenticated host visit. Send intent
// only. A landing is released after the ground owner confirms persistence.
// The host, never this interpolation, decides boarding and alighting.
import {expectRevision,requirePin} from './city2d-map-contract.js';
import {clockAnchorAccepted,readPublicClock} from './city2d-world-calendar.js';
import {railMotionProtocol} from './city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro,metroVisitProof} from './city2d-rebuild-metro.js';
import {compilePassage,isPassage} from './city2d-rebuild-passage.js';
import {createPassageVisit} from './city2d-rebuild-passage-trip.js';
import {resumeMetroVisit} from './city2d-rebuild-metro-trip.js';
import {planItinerary} from './city2d-rebuild-itinerary.js';

const samePoint=(p,q)=>Array.isArray(p)&&p.length===2&&p.every((n,i)=>n===q?.[i]);
const freeze=Object.freeze;
const minimumReadInterval=1000,refreshMs=20000,holdMs=30000;

export function createMetroSession({pin,currentPin=()=>pin,lines,passages=[],read,act,clock,onGroundOwnerChange,verifyActiveGround,
  now=()=>performance.now(),avatar,shirt}) {
  const fixed=freeze({...requirePin(pin)}),check=()=>expectRevision(currentPin(),fixed);
  check();
  const roster=[...lines].map(compileMetroLine);
  const byId=new Map(roster.map(l=>[l.id,l]));
  if (byId.size!==roster.length) throw Error('duplicate metro line');
  const tubes=new Map(passages.map(p=>[p.id,compilePassage(p)]));
  if(tubes.size!==passages.length)throw Error('duplicate passage');
  let mirror=null,landing=null,anchor=null,seq=0,settled=false,error=null;
  let linked=new Set(),confirmedStage=null,fare=null,metered=false,card=null;
  const groundGuard=typeof onGroundOwnerChange==='function',activeGroundGuard=groundGuard&&typeof verifyActiveGround==='function';
  let groundConflict=false;
  let inflight=null,passiveRead=null,lastRead=-Infinity,lastExitRead=-Infinity,deadline=null,expired=false;

  function projected() {
    if (!anchor) return null;
    const {receivedAt,server}=anchor;
    if (clock) {
      const c=clock(),value=readPublicClock(c);
      return value?.epoch===railMotionProtocol&&clockAnchorAccepted(anchor,value,now())?c:null;
    }
    // The 50x or 1.5x rate applies to worldMs only. Motion advances by
    // one millisecond per real millisecond on the dual-phase protocol.
    const dt=server.paused?0:Math.floor(Math.max(0,Math.min(holdMs,now()-receivedAt)));
    return {...server,worldMs:server.worldMs+Math.floor(dt*server.rate),motionMs:server.motionMs+dt};
  }
  function mirrorClock() {
    const c=projected();
    // Keep drawing the last exit step until the server observes completion.
    return c&&deadline!=null&&c.motionMs>=deadline?{...c,motionMs:deadline-1}:c;
  }
  function exterior(pose,clock) {
    if (pose.stage!=='outside'||pose.depthM!==0||pose.proof!=null) return null;
    if(isPassage(pose.lineId)){
      const p=tubes.get(pose.lineId),gate=p?.ends.find(e=>e.id===pose.exitId);
      if(!gate||gate.id!==pose.stationId||!samePoint(gate.point,pose.point)||
        !p.ends.some(e=>e.id!==gate.id&&e.id===pose.fromId)||!Number.isSafeInteger(pose.startMs)||
        pose.startMs<0||clock.motionMs-pose.startMs<p.durationMs)return null;
      return freeze({...pose,point:gate.point});
    }
    const station=byId.get(pose.lineId)?.stations.find(s=>s.id===pose.stationId);
    const gate=pose.exitId===station?.id?station:station?.exits.find(g=>g.id===pose.exitId);
    if (!gate||!samePoint(gate.point,pose.point)) return null;
    return freeze({stage:'outside',status:'outside',lineId:pose.lineId,stationId:station.id,
      exitId:gate.id,point:gate.point,depthM:0,blocked:null,trip:null,proof:null});
  }
  async function accept(raw,write,stillCurrent=()=>true) {
    if(!stillCurrent())return false;
    if (raw?.ok!==true) { error=raw?.reason??'request-denied';return false; }
    const reply=structuredClone(raw);
    check();expectRevision(reply.pin,fixed);
    const receivedAt=now(),value=readPublicClock(reply.clock);
    if (!Number.isSafeInteger(reply.seq)||reply.seq<seq||write&&reply.seq!==seq+1||
        value?.epoch!==railMotionProtocol||!clockAnchorAccepted(anchor,value,receivedAt)) {
      error='stale-response';return false;
    }
    const {saved,pose}=reply;
    if (typeof reply.settled!=='boolean'||!Object.hasOwn(reply,'pose')||!Object.hasOwn(reply,'saved')||
        !pose&&(saved!==null||pose!==null||!reply.settled&&reply.seq!==0))
      throw Error('incomplete metro snapshot');
    // A timetable read can see another tab's completed or newly begun
    // visit. Only a real locally accepted action or the initial combined
    // owner snapshot may switch a managed browser between street and metro.
    // An empty mirror with a newer sequence may also hide a full other-page
    // trip; do not plan movement on an old, unconfirmed ground checkpoint.
    if(!write&&groundGuard&&anchor&&((mirror||landing)?!pose:!!pose||reply.seq!==seq)){
      groundConflict=true;error='ground-owner-changed';onGroundOwnerChange();return false
    }
    // A still-active independent mirror may be a different trip, or an
    // outside snapshot already superseded by another page's real ACK.
    // A genuine new sequence or first exit boundary needs one combined
    // same-ground check; steady projected time remains a single read.
    if(!write&&activeGroundGuard&&anchor&&(mirror||landing)&&pose&&
       (reply.seq>seq||mirror&&pose.stage==='outside')){
      const verified=await verifyActiveGround(reply);
      if(!stillCurrent())return false;
      if(!verified){
        groundConflict=true;error='ground-owner-changed';onGroundOwnerChange();return false
      }
    }
    let visit=null,outside=null;
    if(saved?.stage==='passage'){
      let replay=true;
      const passage=tubes.get(saved.lineId);
      if(!passage||reply.settled)throw Error('unavailable underpass');
      visit=createPassageVisit({passage,pin:fixed,currentPin,clock:()=>replay?reply.clock:mirrorClock(),
        saved,avatar,shirt});
      const p=visit?.pose();
      if(!p||p.stage!=='passage'||p.stage!==pose?.stage||p.lineId!==pose.lineId||p.stationId!==pose.stationId||
        p.toId!==pose.toId||p.exitId!==pose.exitId||!samePoint(p.point,pose.point)||p.depthM!==pose.depthM||
        p.remainingMs!==pose.remainingMs||JSON.stringify(p.proof)!==JSON.stringify(pose.proof))
        throw Error('unverified passage progress');
      replay=false;
    }else if (saved) {
      const proof=metroVisitProof(pose?.proof);
      if (!proof||reply.settled||JSON.stringify(proof)!==JSON.stringify(metroVisitProof(saved.proof)))
        throw Error('mismatched metro receipt');
      let replay=true;
      const metro=createRebuildMetro({pin:fixed,currentPin,lines:roster,
        clock:()=>replay?reply.clock:mirrorClock(),readAccepted:()=>proof});
      visit=await resumeMetroVisit({metro,saved,avatar,shirt});
      if(!stillCurrent())return false;
      const p=visit?.pose();
      if (!p||p.stage!==pose.stage||p.lineId!==pose.lineId||p.stationId!==pose.stationId||
          !samePoint(p.point,pose.point)||p.depthM!==pose.depthM||p.toId!==pose.toId||
          !reply.clock.paused&&p.runId!==pose.runId||
          p.stage==='transfer'&&(p.remainingMs!==pose.remainingMs||p.status!==pose.status))
        throw Error('unverified metro progress');
      replay=false;
    } else if (pose) {
      outside=exterior(pose,reply.clock);
      if (!outside||reply.settled) throw Error('unverified exit');
    }
    if(!stillCurrent())return false;
    check();
    anchor={...value,receivedAt,server:freeze(reply.clock)};
    deadline=saved?.stage==='exit'||saved?.stage==='passage'?saved.proof.readyMs:null;
    // The host additionally checks both real public entrances. Local
    // geometry alone must never re-enable a rejected or blocked change.
    linked=new Set((reply.actions??[]).filter(q=>q.id?.startsWith('transfer:')&&!q.disabled).map(q=>q.id));
    confirmedStage=pose?.stage??null;
    metered=reply.metered===true;fare=reply.fare?freeze(reply.fare):null;card=reply.card?freeze(reply.card):null;
    seq=reply.seq;settled=reply.settled===true;
    mirror=visit;landing=outside;
    expired=false;error=null;
    return true;
  }
  async function exchange(request,refreshDenied=true,readState=null) {
    const stillCurrent=()=>!readState?.cancelled;
    try {
      check();
      lastRead=now();
      const raw=request?await act({...request,seq}):await read(readState?.controller.signal);
      if(!stillCurrent())return false;
      const ok=await accept(raw,!!request,stillCurrent);
      if(!stillCurrent())return false;
      if (!ok&&request&&refreshDenied&&['out-of-date','action-unavailable','paused','fare-changed'].includes(error)) {
        const denied=error;
        await accept(await read(),false);
        error=denied;
      }
      return ok;
    } catch(e) { if(stillCurrent())error=[401,403].includes(e?.status)?'identity-unavailable':'unavailable';return false; }
  }
  function send(request,refreshDenied=true) {
    if(groundConflict)return Promise.resolve(false);
    if (inflight) return request?Promise.resolve(false):inflight;
    const readState=request?null:{controller:new AbortController(),cancelled:false};
    passiveRead=readState;
    const work=exchange(request,refreshDenied,readState).finally(()=>{
      if(inflight===work){inflight=null;passiveRead=null}
    });
    inflight=work;return work;
  }
  function canAlightIntent(){
    const age=anchor?now()-anchor.receivedAt:Infinity;
    return !groundConflict&&!expired&&age>=0&&age<holdMs&&(!inflight||!!passiveRead)&&
      !!mirror?.actions().some(q=>q.id==='alight'&&!q.disabled);
  }
  function cancelPassiveReadForAlight(){
    const state=passiveRead;
    if(!state)return;
    // A user action is not an automatic retry. Detach only the old read;
    // even a transport that ignores abort cannot accept its stale reply.
    state.cancelled=true;passiveRead=null;inflight=null;state.controller.abort();
  }
  const sync=()=>send(null);
  const pose=()=>mirror?.pose()??landing;
  function step() {
    if(groundConflict)return pose();
    if (!mirror) return landing;
    const p=mirror.step(),at=now();
    const age=at-anchor.receivedAt;
    expired=age>=holdMs;
    let ready=false;
    try { ready=deadline!=null&&projected()?.motionMs>=deadline; } catch { expired=true; }
    const landed=p.stage==='platform'&&['enter','transfer'].includes(confirmedStage)&&
      byId.get(p.lineId)?.stations.find(s=>s.id===p.stationId)?.transfers?.length;
    if (!inflight&&(ready||landed)&&at-lastExitRead>=minimumReadInterval) {
      lastExitRead=at;
      void sync();
    } else if (!inflight&&!ready&&(age>=refreshMs||p.blocked)&&
        at-lastRead>=minimumReadInterval) void sync();
    return p;
  }
  // Planning is read-only and uses the same server anchor even while the
  // traveller is outside. A stale anchor cannot book or predict a train.
  function plan({from,to,ground,walkLimitM,walkMps,lineId,entryId,exitId,requireMetro}) {
    check();
    const at=now(),age=anchor?at-anchor.receivedAt:Infinity;
    if (age>=refreshMs&&!inflight&&at-lastRead>=minimumReadInterval) void sync();
    if (age>=holdMs||age<0) { error='clock-expired';return null; }
    const c=projected();
    if (!c||c.paused) { error=c?.paused?'paused':'clock-unavailable';return null; }
    if(lineId!=null&&!byId.has(lineId))return null;
    const lines=lineId==null?roster:[byId.get(lineId)];
    const metro=createRebuildMetro({pin:fixed,currentPin,lines,clock:()=>c});
    return planItinerary({pin:fixed,currentPin,metro,lines,from,to,ground,passages:[...tubes.values()],walkLimitM,walkMps,
      lineId,entryId,exitId,requireMetro});
  }
  function currentFare(){
    const p=pose();
    if(!p||!metered||p.stage!=='platform'||!fare)return null;
    if(!fare.payable)return fare;
    if(fare.from!==p.stationId||fare.to!==p.toId||p.runId&&p.runId!==fare.runId)return null;
    return fare;
  }
  function actions() {
    return (mirror?.actions()??[]).filter(q=>!q.id.startsWith('transfer:')||linked.has(q.id))
      .map(q=>{
        const out={...q,disabled:q.disabled||!!inflight&&!(q.id==='alight'&&canAlightIntent())||expired||groundConflict};
        if(metered&&(q.id==='board'||q.id==='wait')){
          const price=currentFare();
          if(q.id==='board'&&(!price?.payable||!price.offer))out.disabled=true;
          if(price?.payable)out.label+=' · '+(price.amount?price.amount+' 币':'免付');
          else if(price?.notice)out.label=price.notice;
          else if(q.id==='board')out.label='核对票价中';
        }
        return out;
      });
  }
  return freeze({
    sync,step,pose,actions,plan,fare:currentFare,metered:()=>metered,card:()=>card,
    draw:(ctx,view)=>mirror?.draw(ctx,view),
    pending:()=>!!inflight,settled:()=>settled,sequence:()=>seq,lastError:()=>error,
    groundOwnerGuard:()=>groundGuard,
    groundOwnerGuardVersion:()=>activeGroundGuard?3:groundGuard?2:0,
    enter:async({lineId,stationId,exitId})=>!pose()&&send({id:'enter',lineId,stationId,exitId}),
    // The combined ground/metro owner resolves uncertain new entry. Do
    // not silently install a different visit after explicit rejection.
    enterOwned:async({lineId,stationId,exitId})=>!pose()&&send({id:'enter',lineId,stationId,exitId},false),
    // Re-check the original live door, then give this one deliberate
    // action priority over a passive read. No timer or retry submits it.
    canAlightIntent,
    alightOwned:async()=>{
      if(!canAlightIntent()){error='alight-not-sent';return false}
      cancelPassiveReadForAlight();
      return send({id:'alight'},false);
    },
    act:async (id,approval)=>{
      if(!actions().some(q=>q.id===id&&!q.disabled))return false;
      if(metered&&id==='board'){
        const q=currentFare();
        if(!q?.payable||!q.offer||q.offer!==approval)return false;
        return send({id,offer:q.offer});
      }
      return send({id});
    },
    acknowledge:async()=>!!landing&&send({id:'ack'})
  });
}
