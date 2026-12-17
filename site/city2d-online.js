// Presence is separate from the economic clock and transactions. Hide stale
// peers after loss of connectivity and never render a different room/floor.
export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop){
 let socialAt,cropFrame=null,cropRoom='';
 const endpoint='/api/world/society/presence',peers=new Map();
 function notifyCourt(active){
  const phone=document.getElementById('streetPhone');
  if(phone&&phone.hasAttribute('data-court')!==active){
   phone.toggleAttribute('data-court',active);
   phone.textContent=active?'手机 · 作证邀请':'手机';
  }
 }
 let active=false,alias='',pending=false,pendingDone=null,sequence=0,routines={},signals=[],legal=[],legalStage;
 function request(payload,keepalive=false){
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(5000)})
 }
 function leave(){
  if(!active)return;
  sequence++;active=false;peers.clear();signals=[];legal=[];legalStage=undefined;notifyCourt(false);
  request({leave:true},true).catch(()=>{})
 }
 async function refresh(){
  if(document.hidden){cropFrame=null;leave();return}
  const sample=position();
  const observingCrop=!!observeCrop?.(sample);
  if(!enabled()&&!observingCrop){cropFrame=null;leave();return}
  if(pending)return;
  pending=true;
  let settle;
  pendingDone=new Promise(resolve=>{settle=resolve});
  const ticket=sequence;
  try{
   const response=await request(sample);
   if(!response.ok){notifyCourt(false);peers.clear();return}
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
   const now=performance.now(),seen=new Set();
   for(const p of result.nearby){
    const old=peers.get(p.alias);
    if(old&&old.room===sample.room&&Math.hypot(p.x-old.x,p.y-old.y)<900){
     p.dx=old.x-p.x;p.dy=old.y-p.y;p.angle??=Math.atan2(-p.dy,-p.dx)
    }
    peers.set(p.alias,{...p,room:sample.room,last:now});seen.add(p.alias)
   }
   for(const key of peers.keys())if(!seen.has(key))peers.delete(key);
   // Acknowledgement of a location report, not independent proof of entry.
   return !result.paused&&typeof result.alias==='string'&&result.alias?sample:null;
  }catch{notifyCourt(false);peers.clear()}finally{pending=false;pendingDone=null;settle()}
 }
 async function confirmCurrent(where){
  if(typeof where!=='function'||document.hidden||!enabled()||!where())return false;
  // Drain the old sample rather than mistaking its response for this door.
  const previous=pendingDone;
  if(previous)await previous;
  if(document.hidden||!enabled()||!where())return false;
  const acknowledged=await refresh();
  if(!acknowledged||document.hidden||!enabled()||!where())return false;
  const actual=position();
  return acknowledged.room===actual.room&&acknowledged.x===actual.x&&acknowledged.y===actual.y&&
   acknowledged.vehicle!==true&&actual.vehicle!==true;
 }
 addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>document.hidden?leave():refresh());
 setInterval(refresh,1200);
 setInterval(()=>{if(!pending&&!document.hidden&&enabled()){const p=position();if(p.driving||p.directing)refresh()}},240);
 return {
  refresh,confirmCurrent,farmCrop:room=>{if(room!==cropRoom)cropFrame=null;return cropFrame},routines:()=>routines,alias:()=>alias,signals:()=>signals,legalEvents:()=>legal,legalStage:()=>legalStage,
  nearby(){
   const now=performance.now(),{room}=position();
   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{
    const f=Math.max(0,1-(now-p.last)/950);
    return {...p,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}
   })
  }
 }
}
