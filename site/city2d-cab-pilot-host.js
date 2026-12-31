import {cabMapFrame,cabExitPath} from './city2d-cab-map-frame.js';
import {mountCab} from './city2d-cab-panel.js';
import {cabLegs} from './city2d-cab-route.js';
import {cabDoorGeometry} from './city2d-cab-physical.js';
import {clearPilotCabExit,hasPilotCabExit,rememberPilotCabExit,pendingPilotCabExit,pilotCabRecoveryOrigin} from './city2d-cab-pilot-exit.js';
const path='/api/world/world63/cab-pilot';
// Map entry is only present after a real same-origin pilot GET proves the
// exact live scope. The caller supplies all physical/rendering guards.
export function installCabPilotMap({travel,scope,clock,feet,recoveryFeet=feet,canFollow,canExit,follow,onExit,onClaim,onRelease,onStatus,storage=()=>sessionStorage,fetcher=(...args)=>globalThis.fetch(...args)}){
 let data=null,frame=null,busy=false,loading=false,claimed=false,disposed=false,button,modal,disposePanel,exiting=null,exitId=null,lastTick=null,justStarted=null,landingId=null;
 let epoch=0,landingActive=null,observedScope=null,readScope=null,verifyAfterWrite=false;
 const response=async command=>{
   const actor=scope(),ticket=++epoch;
   if(!actor||disposed)return null;
   const current=()=>!disposed&&epoch===ticket&&scope()===actor;
   const controller=command?null:new AbortController();
   let timer;
   const receive=async()=>{
     const r=await fetcher(path,{credentials:'same-origin',cache:'no-store',...(command?
       {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{signal:controller.signal})});
     if(!current())return null;
     if(!r.ok){
       if([401,403,404].includes(r.status)){
         if(r.status!==401&&hasPilotCabExit(storage,actor))clearPilotCabExit(storage);
         reset();return null
       }
       const d=await r.json().catch(()=>null);throw Error(d?.error||'独立叫车服务暂不可用')
     }
     const d=await r.json();
     // A poll can finish parsing after a newer arrival or a role change.
     if(!current())return null;
     if(d?.pilot!==true||d.scope!==actor||!Number.isSafeInteger(d.generation))throw Error('角色已变更');
     data=d;if(!command)verifyAfterWrite=false;return d
   };
   // Only GET may be aborted. A late POST cannot replace newer data, and
   // losing the response grants no permission to send a second command.
   try{return await Promise.race([receive(),new Promise((_,reject)=>{
     timer=setTimeout(()=>{
       if(epoch===ticket)epoch++;
       reject(Error('叫车服务响应较慢，等待核对行程'));controller?.abort();
     },command?12000:8000)
   })])}finally{clearTimeout(timer)}
 };
 const read=()=>({balance:data?.balance,journey:data?.journey,receipt:data?.receipt,arrival:data?.arrival,generation:data?.generation});
 const origin=()=>{const xy=feet();return xy?cabLegs.findIndex(p=>Math.hypot(xy[0]-p.point.x,xy[1]-p.point.y)<29):-1};
 function reset(){
  epoch++;landingActive=null;verifyAfterWrite=false;data=null;frame=null;exiting=null;exitId=null;lastTick=null;justStarted=null;landingId=null;
  if(claimed)onRelease?.();claimed=false;button?.remove();if(modal?.open)modal.close()
 }
 const atDoor=q=>{const xy=feet();return !!xy&&cabDoorGeometry(q.index,{x:xy[0],y:xy[1]})};
 function clearRole(){
  const current=scope();
  if(observedScope!==current){
   observedScope=current;readScope=null;epoch++;
  }
  if(data&&data.scope!==current){
   if(current&&hasPilotCabExit(storage,data.scope))clearPilotCabExit(storage);
   reset()
  }
 }
 function provedExit(){
  const local=clock()?.motionMs,owner=data?.clock?.motionMs;
  const times=[local,owner].filter(Number.isSafeInteger);
  return pendingPilotCabExit(storage,scope(),data,times.length?Math.max(...times):null)
 }
 function recoverExit(){
  const proof=provedExit();if(!proof)return false;
  const at=recoveryFeet();
  if(at&&Math.hypot(at[0]-proof.door.x,at[1]-proof.door.y)<=1){
   clearPilotCabExit(storage);landingActive=null;landingId=null;exiting=null;exitId=null;
   if(claimed)onRelease?.();claimed=false;frame=null;return true
  }
  if(landingId===proof.id){
   if(!at||!landingActive||landingActive())return true;
   // Manual input or a collision cancelled the local connector. The owner
   // already confirmed arrival. Never pull a walking player back to the car.
   clearPilotCabExit(storage);landingId=null;landingActive=null;return true;
  }
  if(!pilotCabRecoveryOrigin(proof,at)){
   if(claimed)onRelease?.();
   claimed=false;frame=null;return false;
  }
  const previous=frame;
  frame=proof.frame; // canExit excludes the exact original registered vehicle
  const path=cabExitPath(frame,canExit);
  if(!path||!canFollow?.(null,frame.vehicle,frame.vehicle)){
   frame=previous;onStatus?.('已核验到站回执，等待实际下车侧门畅通');return false
  }
  if(!claimed){if(!onClaim?.(frame)){frame=previous;return false}claimed=true}
  // The latest private arrival confirms this exact final vehicle sample.
  // Restore it first on cold start; never walk a direct line from origin.
  if(typeof onExit!=='function'){frame=previous;return false}
  follow?.(frame.passenger);
  const active=onExit(path);
  landingActive=typeof active==='function'?active:null;
  landingId=proof.id;exiting=null;exitId=null;claimed=false;frame=null;
  if(modal?.open)modal.close();
  return true
 }
 function tick(){
  clearRole();
  if(!data?.journey){
   if(!busy&&!document.hidden&&recoverExit())return frame;
   if(data&&hasPilotCabExit(storage,scope()))return frame; // pending exact owner proof
   if(claimed)onRelease?.();claimed=false;return frame=null
  }
  let current=clock();const q=data.journey,t=performance.now(),dt=lastTick===null?0:Math.max(0,Math.min(250,t-lastTick));lastTick=t;
  if(!current)return frame;
  // After a local blockage continue at ordinary speed, not a catch-up jump.
  // A fresh page restores the authoritative accepted position, while a newly
  // confirmed board starts at its physical pickup sample.
  if(justStarted===q.state){current={...current,motionMs:q.plan.depart}}
  else if(frame?.id===q.id&&frame.state===q.state)
   current={...current,motionMs:Math.min(current.motionMs,frame.motionMs+Math.floor(dt))};
  const fresh=cabMapFrame({journey:q,receipt:data.receipt,generation:data.generation,scope:data.scope,currentScope:scope(),clock:current,previous:frame?.id===q.id&&frame.state===q.state?frame:null});
  if(!fresh)return frame;
  if(fresh.passenger&&!claimed){if(!onClaim?.(fresh))return frame;claimed=true}
  const prior=frame?.vehicleId===fresh.vehicleId&&frame?.state===fresh.state?frame.vehicle:null;
  if(!canFollow?.(prior,fresh.vehicle,fresh.vehicle)){onStatus?.('车流或道路冲突，暂停画面并核对');return frame}
  if(fresh.passenger)follow?.(fresh.passenger);
  justStarted=null;frame=fresh;return frame
 }
 async function reload(){
  clearRole();
  if(loading||busy||disposed||document.hidden||!observedScope)return;
  readScope=observedScope;loading=true;
  try{if(await response())showButton()}catch{}
  finally{loading=false}
 }
 function showButton(){
  if(!data||!travel.open)return;
  if(!button){
   button=document.createElement('button');button.type='button';button.textContent='独立叫车试点 · 银杏路 / 大学路';button.onclick=show;
  }
  if(!button.isConnected)travel.prepend(button);
 }
 async function show(){
  if(modal?.open||busy)return;
  await reload();if(!data)return;
  if(!modal){
   modal=document.createElement('dialog');const body=document.createElement('section'),close=document.createElement('button');
   close.textContent='返回地图';close.type='button';close.onclick=()=>{if(!busy)modal.close()};
   modal.append(body,close);document.body.append(modal);
   modal.oncancel=e=>{if(busy)e.preventDefault()};
   modal.onclose=()=>disposePanel?.();
   modal.cabBody=body;
  }
  modal.showModal();
  disposePanel=mountCab(modal.cabBody,{load:async()=>read(),now:()=>clock()?.motionMs??data?.clock?.motionMs,
   visualTime:q=>frame?.id===q?.id&&frame?.state===q?.state?frame.motionMs:null,
   isReady:q=>!!frame&&frame.id===q?.id&&frame.state===q?.state&&frame.ready&&(q.state!=='waiting'||atDoor(q)),origin,
   async send(a){
    if(!data||busy||data.scope!==scope())throw Error('角色或行程已变化');
    if(verifyAfterWrite){void reload();throw Error('正在核对原叫车请求，请稍候')}
    if(!data.journey&&hasPilotCabExit(storage,scope()))throw Error('请先恢复已确认的原下车侧门');
    let request=crypto.randomUUID();
    if(a.op==='board'){
     tick();if(frame?.id!==a.id||frame.state!=='waiting'||!frame.ready||!atDoor(data.journey))throw Error('车辆尚未安全到达，或你还未走到实际侧门');
    }
    if(a.op==='arrive'){
     tick();exiting=cabExitPath(frame,canExit);exitId=frame?.id;
     if(!exiting)throw Error('尚未安全到达下车点');
     request=rememberPilotCabExit(storage,scope(),data,frame,request);
     if(!request)throw Error('无法保存下车恢复凭据，请保留当前行程后重试');
    }
    const passenger=scope();
    busy=true;
    try{
     const d=await response({...a,request});
     if(!d)throw Error('试点已关闭');if(a.op==='call')justStarted='waiting';if(a.op==='board'){justStarted='riding';modal.close();}
     return read()
    }catch(error){
     if(data&&passenger===scope()&&data.scope===passenger)verifyAfterWrite=true;
     throw error
    }finally{
     busy=false;
     if(verifyAfterWrite)void reload();
    }
   },
   land(arrival){
    if(!data?.arrival||arrival.id!==data.arrival.id||data.scope!==scope()||
       data.arrival.generation!==data.generation||!recoverExit())throw Error('实际下车侧门凭据须核验，保留已付费回执等待恢复');
   }
  })
 }
 const observe=new MutationObserver(()=>{if(travel.open)void reload()});observe.observe(travel,{attributes:true,attributeFilter:['open']});
 const timer=setInterval(()=>{clearRole();if(verifyAfterWrite||travel.open||data?.journey||hasPilotCabExit(storage,scope()))void reload()},2000);
 // Restore accepted ride across refresh even when transport menu is closed.
 return {tick(){
  // Invalidate the previous passenger before scheduling the next GET.
  // A busy or hidden first frame must not consume the new role's read.
  clearRole();
  if(observedScope&&observedScope!==readScope)void reload();
  return tick()
 },leaving:()=>!!landingId&&!!landingActive?.(),
 riding:()=>!!data&&data.scope===scope()&&(data.journey?.state==='riding'||!data.journey&&claimed&&!landingId&&hasPilotCabExit(storage,scope())),frame:()=>frame,
 dispose(){disposed=true;reset();clearInterval(timer);observe.disconnect();disposePanel?.();button?.remove();modal?.remove()}};
}
