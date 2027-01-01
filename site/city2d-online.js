// Presence is separate from the economic clock and transactions. Hide stale
// peers after loss of connectivity and never render a different room/floor.

const gearResumeKey='xile.world63.super-walk.resume.v1';

export function closeDialog(dialog){
 if(!dialog)return false;
 try{if(dialog.open)dialog.close()}catch{/* Already closed. */}
 dialog.removeAttribute?.('open');
 return dialog.open!==true;
}

export function bindDialogDismiss(dialog,{closeOnBackdrop=true}={}){
 if(!dialog||dialog.dataset?.dismissBound==='1')return dialog;
 if(dialog.dataset)dialog.dataset.dismissBound='1';
 const dismiss=()=>closeDialog(dialog);
 for(const control of dialog.querySelectorAll?.('button[aria-label="关闭"],button[aria-label^="关闭"],[data-dialog-close],form[method="dialog"] button')??[]){
  control.addEventListener('click',()=>{if(dialog.open)dismiss()});
 }
 dialog.addEventListener?.('cancel',event=>{event.preventDefault?.();dismiss()});
 if(closeOnBackdrop){
  dialog.addEventListener?.('click',event=>{if(event.target===dialog)dismiss()});
 }
 return dialog;
}

export function closeMapDialogs(root=typeof document==='undefined'?null:document,ids=null){
 if(!root?.querySelectorAll)return 0;
 let closed=0;
 for(const dialog of root.querySelectorAll('dialog[open]')){
  if(ids&&!ids.includes(dialog.id))continue;
  if(closeDialog(dialog))closed++;
 }
 return closed;
}

export function createGearResumeCache({storage=()=>null,now=()=>Date.now()}={}){
 let memory=null;
 const read=()=>{
  if(memory)return memory;
  try{
   const value=JSON.parse(storage()?.getItem(gearResumeKey)??'null');
   if(value&&typeof value.scope==='string'&&typeof value.equipped==='boolean')memory=value;
  }catch{/* Storage blocked. */}
  return memory;
 };
 return {
  save(scope,equipped){
   if(typeof scope!=='string'||!scope)return false;
   memory={scope,equipped:equipped===true,at:now()};
   try{storage()?.setItem(gearResumeKey,JSON.stringify(memory))}catch{/* Keep the in-memory copy. */}
   return true;
  },
  load(scope){
   const value=read();
   return value&&value.scope===scope?value:null;
  },
  equipped(scope){
   return this.load(scope)?.equipped===true;
  },
  clear(){
   memory=null;
   try{storage()?.removeItem(gearResumeKey)}catch{/* Ignore */}
  }
 };
}

// Transport continuity only, not a vehicle-position receipt. The original
// owner accepts at most a five-second moving sample interval. Stop new
// movement before that limit and keep an interrupted interval sticky even
// when a delayed HTTP success cannot prove that registeredMotion advanced.
export function createRegisteredVehicleTransport(now=()=>performance.now(),limit=3500){
 let last=null;
 const age=(scope,at)=>last?.scope===scope&&Number.isFinite(at)&&at>=last.sent?at-last.sent:Infinity;
 return {
  accepted(scope,sent){
   const at=now();
   if(!scope||!Number.isFinite(sent)||!Number.isFinite(at)||at<sent||last?.scope===scope&&sent<last.sent)return;
   const interrupted=at-sent>=limit||last?.scope===scope&&(last.interrupted||sent-last.sent>=limit);
   last={scope,sent,interrupted:!!interrupted};
  },
  interrupted(scope){
   if(age(scope,now())>=limit){if(last?.scope===scope)last.interrupted=true;return true}
   return last.interrupted;
  },
  // Only called after the existing original owner has already been checked
  // and the same-position transport anchor has been requested successfully.
  clear(scope){
   if(age(scope,now())>=limit)return false;
   last.interrupted=false;return true
  }
 };
}
export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){
 const registeredVehicleTransport=createRegisteredVehicleTransport();
 let socialAt,cropFrame=null,cropRoom='';
 const endpoint='/api/world/society/presence',peers=new Map();
 function notifyCourt(active){
  const phone=document.getElementById('streetPhone');
  if(phone&&phone.hasAttribute('data-court')!==active){
   phone.toggleAttribute('data-court',active);
   phone.textContent=active?'手机 · 作证邀请':'手机';
  }
 }
 let active=false,alias='',pending=false,sequence=0,routines={},signals=[],legal=[],legalStage;
 // A nearby frame is valid for one observed role and room only. This is
 // an HTTP fallback display/interaction cache, not movement authority.
 let peerContext=null,peerEpoch=0;
 function discardPeers(){peers.clear();peerEpoch++}
 function observePeerContext(sample=position(),scope=currentScope()){
  const visible=!document.hidden&&!!enabled();
  if(!peerContext||peerContext.scope!==scope||peerContext.room!==sample.room||peerContext.visible!==visible){
   discardPeers();peerContext={scope,room:sample.room,visible};
  }
  return peerContext;
 }
 // A vehicle response can save an extra position round trip only on
 // this same mounted platform, unchanged since the accepted request.
 let driveAck=null;
 function sameMount(p,key){
  return driveAck&&key&&driveAck.key===key&&driveAck.scope===currentScope()&&
   p.room==='street'&&p.vehicle&&p.driving&&p.style===driveAck.style&&
   p.x===driveAck.x&&p.y===driveAck.y&&p.angle===driveAck.angle;
 }
 function confirmedMount(){
  if(!active||leaveRequested||document.hidden||!enabled()||!currentScope()||
     !sameMount(position(),gunPlatform()))return false;
  const age=performance.now()-driveAck.sent;
  return age>=0&&age<4000;
 }
 let acknowledged=null;
 const sameFooting=p=>acknowledged&&acknowledged.scope===currentScope()&&!p.vehicle&&p.room===acknowledged.room&&
  p.x===acknowledged.x&&p.y===acknowledged.y;
 function confirmedFooting(){
  if(!active||document.hidden||!enabled()||!currentScope()||!sameFooting(position()))return false;
  const age=performance.now()-acknowledged.sent;
  return age>=0&&age<4000;
 }
 let chain=Promise.resolve(),scheduled=null,leaveRequested=false,lastWalkingSync=0,lastWalkingVehicle=true;
 // The last successful heartbeat belongs to this document only. A late
 // keepalive must not withdraw the next document's presence.
 let leaveReceipt=null;
 function releasePresence(){
  const receipt=leaveReceipt;
  leaveReceipt=null;
  if(!receipt||receipt.scope!==currentScope())return;
  void request({leave:true,leaveIf:receipt.leaveIf},true).catch(()=>{});
 }
 function diagnostic(state,http){
  const el=document.getElementById('game');if(!el?.dataset)return;
  el.dataset.presenceSync=state;if(Number.isInteger(http))el.dataset.presenceHttp=String(http);else delete el.dataset.presenceHttp;
 }
 function clearFresh(){driveAck=null;acknowledged=null;lastWalkingSync=0;lastWalkingVehicle=true;}

 function request(payload,keepalive=false){
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(5000)})
 }
 function leave(reason='inactive',unloading=false){
  clearFresh();diagnostic(reason);discardPeers();peerContext=null;
  if(!active&&!pending)return;
  sequence++;active=false;signals=[];legal=[];legalStage=undefined;notifyCourt(false);
  if(unloading){releasePresence();return}
  leaveRequested=true;void refresh();
 }
 function drainLeave(){
  leaveRequested=false;releasePresence()
 }
 async function refreshOnce(){
  if(leaveRequested)drainLeave();
  if(document.hidden){cropFrame=null;leave('hidden');return false}
  const sample=position(),sent=performance.now(),scope=currentScope();
  observePeerContext(sample,scope);const frameEpoch=peerEpoch;
  const platform=sample.vehicle&&sample.driving&&gunPlatform();
  if(!sameMount(sample,platform))driveAck=null;
  if(!sameFooting(sample))acknowledged=null;
  const observingCrop=!!observeCrop?.(sample);
  if(!enabled()&&!observingCrop){cropFrame=null;leave('disabled');return false}
  pending=true;
  const ticket=sequence;
  try{
   const response=await request(sample);
   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);peers.clear();return false}
   const result=await response.json();
   // A response completing just after visibilitychange can retire its
   // own sample. It never becomes a fresh position or a peer frame.
   if(currentScope()===scope&&(ticket===sequence||leaveRequested&&ticket+1===sequence)){
    leaveReceipt=typeof result.leaveIf==='string'&&/^[0-9a-f]{64}$/.test(result.leaveIf)&&!result.paused?
     {scope,leaveIf:result.leaveIf}:null;
   }
   if(ticket!==sequence||document.hidden||currentScope()!==scope){observePeerContext();clearFresh();diagnostic('stale');return false;}
   if(position().room===sample.room){
    if(observingCrop&&result.farmCrop){
     if(!cropFrame||result.farmCrop.worldMs>=cropFrame.worldMs){cropFrame=result.farmCrop;cropRoom=sample.room}
    }else cropFrame=null;
   }
   onTraffic?.(result);
   if(result.socialAt!=null&&result.socialAt!==socialAt){
    socialAt=result.socialAt;
    onSocial?.(result.invitation)
   }
   signals=(result.signals||[]).filter(e=>e.room===sample.room);
   legal=(result.legalEvents||[]).filter(e=>e.room===sample.room);
   routines=result.routines||{};
   legalStage=result.legalStage;notifyCourt(!!result.courtNotice);
   const nextAlias=result.alias||'';
   const changedAlias=alias!==nextAlias;
   active=!result.paused;alias=nextAlias;
   if(active&&sample.vehicle&&sample.parkingDriving===true)registeredVehicleTransport.accepted(scope,sent);
   lastWalkingVehicle=!!sample.vehicle;
   if(!sample.vehicle&&active)lastWalkingSync=Date.now();else lastWalkingSync=0;
   const currentPeerContext=observePeerContext();
   const freshPeers=active&&!!alias&&currentPeerContext.visible&&currentPeerContext.scope===scope&&
    currentPeerContext.room===sample.room&&frameEpoch===peerEpoch;
   if(changedAlias||!freshPeers)discardPeers();
   const now=performance.now(),seen=new Set();
   for(const p of freshPeers?result.nearby:[]){
    const old=peers.get(p.alias);
    if(old&&old.room===sample.room&&Math.hypot(p.x-old.x,p.y-old.y)<900){
     p.dx=old.x-p.x;p.dy=old.y-p.y;p.angle??=Math.atan2(-p.dy,-p.dx)
    }
    peers.set(p.alias,{...p,room:sample.room,last:now});seen.add(p.alias)
   }
   for(const key of peers.keys())if(!seen.has(key))peers.delete(key)
   const latest=position(),current=latest.room===sample.room&&latest.x===sample.x&&latest.y===sample.y&&!latest.vehicle;
   acknowledged=active&&!sample.vehicle&&current&&ticket===sequence?{room:sample.room,x:sample.x,y:sample.y,sent,scope}:null;
   driveAck=active&&platform&&scope&&ticket===sequence?
    {key:platform,scope,sent,x:sample.x,y:sample.y,angle:sample.angle,style:sample.style}:null;
   if(!sameMount(latest,gunPlatform()))driveAck=null;
   diagnostic(!active?'paused':sample.vehicle?'vehicle-ack':current?'foot-current':'foot-changed');
   return active;
  }catch(e){clearFresh();diagnostic(e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'network-or-response');notifyCourt(false);peers.clear();return false}finally{pending=false}
 }
 function refresh(){
  if(scheduled)return scheduled;
  const start=()=>{scheduled=null;return refreshOnce()};
  const run=chain.then(start,start);scheduled=run;chain=run.catch(()=>{});
  return run;
 }
 function walkingFresh(maxAge=4000){
  return !lastWalkingVehicle&&lastWalkingSync>0&&Date.now()-lastWalkingSync<=maxAge;
 }
 addEventListener('pagehide',()=>leave('unloading',true));
 document.addEventListener('visibilitychange',()=>document.hidden?leave('hidden'):refresh());
 // A slow heartbeat must not enqueue more ticks ahead of explicit actions.
 // Each actual request samples the latest position when it starts.
 setInterval(()=>{if(!pending)refresh()},1200);
 setInterval(()=>{if(!pending&&!document.hidden&&enabled()){const p=position();if(p.driving||p.directing||p.vehicle&&reverseMoving())refresh()}},240);
 return {
  refresh,walkingFresh,confirmedFooting,confirmedMount,registeredVehicleTransportInterrupted:()=>registeredVehicleTransport.interrupted(currentScope()),clearRegisteredVehicleTransportGap:()=>registeredVehicleTransport.clear(currentScope()),farmCrop:room=>{if(room!==cropRoom)cropFrame=null;return cropFrame},routines:()=>routines,alias:()=>alias,signals:()=>signals,legalEvents:()=>legal,legalStage:()=>legalStage,
  nearby(){
   const {room,visible}=observePeerContext();
   if(!visible||!active||!alias)return [];
   const now=performance.now();
   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{
    const f=Math.max(0,1-(now-p.last)/950);
    return {...p,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}
   })
  }
 }
}
