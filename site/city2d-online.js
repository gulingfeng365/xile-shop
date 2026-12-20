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

export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null){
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
 let acknowledged=null;
 const sameFooting=p=>acknowledged&&acknowledged.scope===currentScope()&&!p.vehicle&&p.room===acknowledged.room&&
  p.x===acknowledged.x&&p.y===acknowledged.y;
 function confirmedFooting(){
  if(!active||document.hidden||!enabled()||!currentScope()||!sameFooting(position()))return false;
  const age=performance.now()-acknowledged.sent;
  return age>=0&&age<4000;
 }
 let chain=Promise.resolve(),lastWalkingSync=0,lastWalkingVehicle=true;
 function request(payload,keepalive=false){
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(5000)})
 }
 function leave(){
  acknowledged=null;lastWalkingSync=0;lastWalkingVehicle=true;
  if(!active)return;
  sequence++;active=false;peers.clear();signals=[];legal=[];legalStage=undefined;notifyCourt(false);
  request({leave:true},true).catch(()=>{})
 }
 async function refreshOnce(){
  if(document.hidden){cropFrame=null;leave();return}
  const sample=position(),sent=performance.now(),scope=currentScope();
  if(!sameFooting(sample))acknowledged=null;
  const observingCrop=!!observeCrop?.(sample);
  if(!enabled()&&!observingCrop){cropFrame=null;leave();return}
  pending=true;
  const ticket=sequence;
  try{
   const response=await request(sample);
   if(!response.ok){acknowledged=null;notifyCourt(false);peers.clear();return}
   const result=await response.json();
   if(ticket!==sequence)return;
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
   active=!result.paused;alias=result.alias||'';
   lastWalkingVehicle=!!sample.vehicle;
   if(!sample.vehicle)lastWalkingSync=Date.now();
   const now=performance.now(),seen=new Set();
   for(const p of result.nearby){
    const old=peers.get(p.alias);
    if(old&&old.room===sample.room&&Math.hypot(p.x-old.x,p.y-old.y)<900){
     p.dx=old.x-p.x;p.dy=old.y-p.y;p.angle??=Math.atan2(-p.dy,-p.dx)
    }
    peers.set(p.alias,{...p,room:sample.room,last:now});seen.add(p.alias)
   }
   for(const key of peers.keys())if(!seen.has(key))peers.delete(key)
   acknowledged=active&&!sample.vehicle&&ticket===sequence?{room:sample.room,x:sample.x,y:sample.y,sent,scope}:null;
   return true;
  }catch{acknowledged=null;notifyCourt(false);peers.clear()}finally{pending=false}
 }
 function refresh(){
  const run=chain.then(()=>refreshOnce(),()=>refreshOnce());
  chain=run.catch(()=>{});
  return run;
 }
 function walkingFresh(maxAge=4000){
  return !lastWalkingVehicle&&lastWalkingSync>0&&Date.now()-lastWalkingSync<=maxAge;
 }
 addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>document.hidden?leave():refresh());
 // A slow heartbeat must not enqueue more ticks ahead of explicit actions.
 // Each actual request samples the latest position when it starts.
 setInterval(()=>{if(!pending)refresh()},1200);
 setInterval(()=>{if(!pending&&!document.hidden&&enabled()){const p=position();if(p.driving||p.directing)refresh()}},240);
 return {
  refresh,walkingFresh,confirmedFooting,farmCrop:room=>{if(room!==cropRoom)cropFrame=null;return cropFrame},routines:()=>routines,alias:()=>alias,signals:()=>signals,legalEvents:()=>legal,legalStage:()=>legalStage,
  nearby(){
   const now=performance.now(),{room}=position();
   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{
    const f=Math.max(0,1-(now-p.last)/950);
    return {...p,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}
   })
  }
 }
}
