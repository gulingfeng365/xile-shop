import {sameRevision} from './city2d-map-contract.js';
import {airPin,airSite} from './city2d-rebuild-air-sites.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {projectAirport} from './city2d-rebuild-air-terminal.js';
import {drawAirportView} from './city2d-rebuild-air-terminal-view.js';
import {projectRotor} from './city2d-rebuild-air-trip.js';
import {drawRotorView} from './city2d-rebuild-air-view.js';
import {createAirSimulator} from './city2d-rebuild-air-simulator.js';
import {airControls,airPanel,loadAirStyles} from './city2d-rebuild-air-ui.js';

// Rendering is a bounded mirror of one signed owner reply. No movement,
// training result, boarding fact or ground arrival is released by a frame.
const holdMs=30000,refreshMs=20000,readGap=1000;
const count=n=>Number.isSafeInteger(n)&&n>=0;
function projection(reply,ms){
  if(reply.itinerary?.kind==='helicopter')return projectRotor(reply.itinerary,ms);
  if(reply.itinerary?.kind==='air')return projectAirport(reply.itinerary,ms);
  throw Error('unsupported air journey');
}
function validated(raw,pin,prior){
  if(!raw||!sameRevision(pin,airPin)||!sameRevision(raw.pin,pin)||
    typeof raw.ok!=='boolean'||typeof raw.paused!=='boolean'||!count(raw.nowMs)||
    !count(raw.seq)||!count(raw.revision)||!Array.isArray(raw.actions)||
    !raw.actions.every(q=>typeof q.id==='string'&&typeof q.label==='string')||
    prior&&(raw.seq<prior.seq||raw.nowMs<prior.nowMs||raw.revision<prior.revision))return false;
  if(raw.pose){
    const p=projection(raw,raw.nowMs),q=raw.pose;
    return p.stage===q.stage&&p.phase===q.phase&&p.siteId===q.siteId&&p.from===q.from&&p.to===q.to&&
      p.remainingMs===q.remainingMs&&Math.abs(p.elevationM-q.elevationM)<1e-6&&airGap(p.point,q.point)<1e-6;
  }
  return raw.pose===null&&!raw.itinerary;
}
function sameAction(a,b){
  if(a.id!==b.id||a.disabled)return false;
  if(a.id==='sim-save')return typeof b.fields?.inputs==='string'&&Object.keys(b.fields).length===1;
  return JSON.stringify(a.fields)===JSON.stringify(b.fields);
}

export function createAirGame({session,context,act,read,navigate,controls,readout,sync,
  now=()=>performance.now()}){
  const {viewport,canvas}=context;
  loadAirStyles(viewport.ownerDocument);
  const pin=session.pin;
  let receivedAt=0,lastRead=-Infinity,requesting=false,disposed=false,uncertain=false;
  let accepted=null,source=null,rendered=null,opening=false,lastUI='',lastMessage=null;
  let insets=null;
  const sim=createAirSimulator({context,controls,readout,send,now});
  const preference={}; // Local airport suggestion only, never a booking.
  const strip=airControls({context,controls,readout,send,preference,sync:()=>exchange(null),simKey:sim.keyDown});
  const lockUI=value=>(sim.active()?sim:strip).lock(value);
  let hitList=null;
  function pick(event){
    if(disposed||requesting||uncertain||!accepted?.pose||accepted.pose.stage!=='departures'||
      !hitList||hitList.seq!==accepted.seq||!canvas.clientWidth||!canvas.clientHeight)return;
    const x=event.offsetX*hitList.width/canvas.clientWidth,y=event.offsetY*hitList.height/canvas.clientHeight;
    const row=hitList.rows.find(q=>x>=q.x&&y>=q.y&&x<q.x+q.w&&y<q.y+q.h);
    if(row&&strip.pickRun(row.runId)){event.preventDefault();event.stopPropagation()}
  }
  canvas.addEventListener?.('click',pick,true);
  const panel=airPanel({context,navigate,send,preference});
  function updateUI(message=null){
    const size=(viewport.clientWidth<540||viewport.clientHeight<390)?'small':'wide';
    const key=size+':'+(accepted?.pose?.stage??'street');
    if(lastUI!==key||message!==lastMessage||accepted?.pose&&accepted.actions.length&&!controls.childElementCount){
      lastUI=key;lastMessage=message;insets=null;
      if(accepted?.pose?.stage==='sim'){
        strip.clear();sim.bind(accepted);
      }else{
        sim.clear();strip.update(accepted,message);
      }
    }
  }
  function accept(value){
    if(disposed||!value)return false;
    try{
      if(!validated(value,pin,accepted))return false;
      const at=now();
      if(!Number.isFinite(at))return false;
      if(value.pose)panel.close();
      receivedAt=at;accepted=value;rendered=null;uncertain=false;lastUI='';
      updateUI();
      return true;
    }catch{return false}
  }
  function observe(){
    if(disposed)return null;
    const value=read();
    if(value&&source!==value){
      source=value;
      // An owner wrapper may hand back a fresh clone of the same receipt
      // on each frame. Never restart interpolation from identical anchors.
      const copy=accepted&&value.seq===accepted.seq&&value.nowMs===accepted.nowMs&&
        value.revision===accepted.revision&&value.paused===accepted.paused&&value.ok===accepted.ok&&
        value.blocked===accepted.blocked&&value.pose?.stage===accepted.pose?.stage&&
        value.pin?.manifestDigest===accepted.pin.manifestDigest&&value.pin?.revision===accepted.pin.revision;
      if(value!==accepted&&!copy&&!accept(value)&&accepted?.pose)uncertain=true;
    }
    return accepted;
  }
  const active=()=>!!observe()?.pose;
  function blocked(){
    uncertain=true;sim.interrupt();
    const message='航空进度待核实，已保留原位置。请稍后同步。';
    if(accepted?.pose)updateUI(message);
    else context.tell(message);
    return false;
  }
  async function exchange(action){
    if(disposed||requesting)return false;
    const current=observe();
    if(action&&(uncertain||!current||current.paused||!current.actions.some(q=>sameAction(q,action))))return false;
    requesting=true;lockUI(true);
    if(!action)lastRead=now();
    try{
      const result=action?await act({id:action.id,...action.fields}):await (sync?sync():act(null));
      if(disposed)return false;
      const raw=typeof result==='object'&&result?result:result===true?read():null;
      if(!raw||!accept(raw))return blocked();
      if(raw===read())source=raw;
      if(!raw.ok&&!raw.pose)context.tell(raw.notice??'本次操作未通过，已保留原位置。');
      if(raw.settled||raw.recoveredLanding===true)context.tell(raw.recoveredLanding===true?'已从核实的航站楼正门回到街道。':raw.notice);
      return raw.ok;
    }catch{if(!disposed)return blocked();return false}
    finally{requesting=false;if(!disposed)lockUI(uncertain)}
  }
  // Never enqueue or retry a write. A timed-out RPC can have committed.
  async function send(action){
    const ok=await exchange(action);
    if((uncertain||!ok&&action.id==='sim-save')&&!disposed&&!requesting)void exchange(null);
    return ok;
  }
  async function open(){
    if(disposed||opening||requesting)return false;
    if(active()){await exchange(null);return active()}
    opening=true;
    try{
      context.hold?.();
      if(session.flush&&!await session.flush())return blocked();
      if(disposed||!await exchange(null))return false;
      const state=observe();
      if(!state?.pose)panel.show(state,session.street());
      return true;
    }finally{opening=false}
  }
  function step(at){
    const reply=observe();
    if(!reply?.pose||!Number.isFinite(at))return false;
    const age=Math.max(0,Math.floor(at-receivedAt));
    const elapsed=reply.paused?0:Math.min(age,holdMs);
    const ms=reply.nowMs+elapsed;
    const expired=age>holdMs,complete=reply.pose.remainingMs>0&&elapsed>=reply.pose.remainingMs;
    const message=uncertain||expired?'等待核对航空进度，已保留上次操作。':
      complete?'正在核对操作结果…':null;
    const refresh=uncertain||complete||age>=(reply.paused?3000:refreshMs);
    if(sim.active())sim.step(at,!expired&&!uncertain,!requesting);
    if(refresh&&!requesting&&at-lastRead>=readGap)void exchange(null);
    if(!rendered||rendered.nowMs!==ms){
      try{rendered={pose:projection(reply,ms),nowMs:ms,grade:reply.grade}}
      catch{return blocked()}
    }
    updateUI(message);
    if(!sim.active()&&canvas.dataset.airStatus!==rendered.pose.phase)canvas.dataset.airStatus=rendered.pose.phase;
    strip.advance(ms);
    const lock=uncertain||expired||complete||requesting;
    if(controls.getAttribute('aria-busy')!==String(lock))lockUI(lock);
    return true;
  }
  function draw(ctx,{width,height,...options}){
    if(disposed||!accepted?.pose)return false;
    if(!rendered&&!step(now()))return false;
    const p=rendered.pose,site=airSite(p.above??p.siteId);
    const district=site?session.map?.view?.()?.cached?.(site.district):null;
    const key=[width,height,controls.childElementCount,readout.textContent].join('/');
    if(insets?.key!==key){
      const ratio=height/(canvas.clientHeight||height);
      const topInset=readout.hidden?0:Math.ceil((readout.offsetTop+readout.offsetHeight+5)*ratio);
      const bottomInset=controls.hidden?0:Math.ceil((canvas.clientHeight-controls.offsetTop+5)*ratio);
      insets={key,topInset,bottomInset};
    }
    const frame={width,height,...context.appearance?.(),...insets,...options,district,...rendered};
    if(p.kind==='air'){
      const {lesson,crew,itinerary,commercial,departures,connection,quote,run,checkin,duty,dutyPlan,staff,proposal}=accepted;
      hitList=departures?{seq:accepted.seq,width,height,rows:[]}:null;
      return drawAirportView(ctx,{...frame,lesson,crew,itinerary,commercial,departures,connection,
        quote,run,checkin,duty,dutyPlan,dutySheet:strip.dutySheet(),staff,proposal,sim:sim.frame(),
        selectedService:strip.selectedService(),
        camera:strip.camera(),selectedRun:strip.selectedRun(),rows:hitList?.rows});
    }
    return drawRotorView(ctx,frame);
  }
  function close(){
    panel.close();strip.closeRoutes();
    if(active())return false;
    strip.clear();return true;
  }
  function dispose(){
    canvas.removeEventListener?.('click',pick,true);
    disposed=true;panel.close();sim.dispose();strip.dispose();accepted=source=rendered=hitList=null;
  }
  return Object.freeze({open,draw,step,close,active,dispose});
}
