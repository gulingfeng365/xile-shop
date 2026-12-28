import {cabMapFrame,cabExitPath} from './city2d-cab-map-frame.js';
import {mountCab} from './city2d-cab-panel.js';
import {cabLegs} from './city2d-cab-route.js';
import {cabDoorGeometry} from './city2d-cab-physical.js';
const path='/api/world/world63/cab-pilot';
// Map entry is only present after a real same-origin pilot GET proves the
// exact live scope. The caller supplies all physical/rendering guards.
export function installCabPilotMap({travel,scope,clock,feet,canFollow,canExit,follow,onExit,onClaim,onRelease,onStatus,fetcher=(...args)=>globalThis.fetch(...args)}){
 let data=null,frame=null,busy=false,loading=false,claimed=false,disposed=false,button,modal,disposePanel,exiting=null,exitId=null,lastTick=null,justStarted=null;
 const response=async(command)=>{
   const r=await fetcher(path,{credentials:'same-origin',cache:'no-store',...(command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{})});
   if(!r.ok){if(r.status===403||r.status===404){reset();return null}const d=await r.json().catch(()=>null);throw Error(d?.error||'独立叫车服务暂不可用')}
   const d=await r.json();
   if(d?.pilot!==true||!d.scope||d.scope!==scope()||!Number.isSafeInteger(d.generation))throw Error('角色已变更');
   data=d;return d
 };
 const read=()=>({balance:data?.balance,journey:data?.journey,receipt:data?.receipt,arrival:data?.arrival,generation:data?.generation});
 const origin=()=>{const xy=feet();return xy?cabLegs.findIndex(p=>Math.hypot(xy[0]-p.point.x,xy[1]-p.point.y)<29):-1};
 function reset(){
  data=null;frame=null;exiting=null;exitId=null;lastTick=null;justStarted=null;
  if(claimed)onRelease?.();claimed=false;button?.remove();if(modal?.open)modal.close()
 }
 const atDoor=q=>{const xy=feet();return !!xy&&cabDoorGeometry(q.index,{x:xy[0],y:xy[1]})};
 function clearRole(){if(data&&data.scope!==scope())reset()}
 function tick(){
  clearRole();
  if(!data?.journey){if(claimed)onRelease?.();claimed=false;return frame=null}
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
  if(loading||busy||disposed||document.hidden||!scope())return;
  loading=true;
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
    if(a.op==='board'){
     tick();if(frame?.id!==a.id||frame.state!=='waiting'||!frame.ready||!atDoor(data.journey))throw Error('车辆尚未安全到达，或你还未走到实际侧门');
    }
    if(a.op==='arrive'){
     tick();exiting=cabExitPath(frame,canExit);exitId=frame?.id;
     if(!exiting)throw Error('尚未安全到达下车点');
    }
    busy=true;
    try{
     const d=await response({...a,request:crypto.randomUUID()});
     if(!d)throw Error('试点已关闭');if(a.op==='call')justStarted='waiting';if(a.op==='board'){justStarted='riding';modal.close();}
     return read()
    }finally{busy=false}
   },
   land(arrival){
    const target=exiting?.at(-1);
    if(!target||!data?.arrival||arrival.id!==data.arrival.id||exitId!==arrival.id||data.scope!==scope()||
       data.arrival.generation!==data.generation||arrival.point?.x!==target[0]||arrival.point?.y!==target[1])throw Error('实际下车侧门凭据须核验');
    const path=exiting;exiting=null;exitId=null;claimed=false;frame=null;onExit?.(path);modal.close();
   }
  })
 }
 const observe=new MutationObserver(()=>{if(travel.open)void reload()});observe.observe(travel,{attributes:true,attributeFilter:['open']});
 const timer=setInterval(()=>{clearRole();if(travel.open||data?.journey)void reload()},2000);
 // Restore accepted ride across refresh even when transport menu is closed.
 let seenScope=null;
 return {tick(){
  const current=scope();
  if(current&&current!==seenScope){seenScope=current;void reload()}
  return tick()
 },riding:()=>!!data?.journey&&data.scope===scope()&&data.journey.state==='riding',frame:()=>frame,
 dispose(){disposed=true;reset();clearInterval(timer);observe.disconnect();disposePanel?.();button?.remove();modal?.remove()}};
}
