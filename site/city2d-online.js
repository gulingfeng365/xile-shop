// Presence is separate from the economic clock and transactions. Hide stale
// peers after loss of connectivity and never render a different room/floor.
export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop){
 let socialAt,cropFrame=null,cropRoom='',cropSeen=-Infinity;
 const clearCrop=()=>{cropFrame=null;cropRoom='';cropSeen=-Infinity};
 const endpoint='/api/world/society/presence',peers=new Map();
 function notifyCourt(active){
  const phone=document.getElementById('streetPhone');
  if(phone&&phone.hasAttribute('data-court')!==active){
   phone.toggleAttribute('data-court',active);
   phone.textContent=active?'手机 · 作证邀请':'手机';
  }
 }
 let active=false,alias='',pending=false,sequence=0,routines={},signals=[],legal=[],legalStage;
 function request(payload,keepalive=false){
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(5000)})
 }
 function leave(){
  clearCrop();if(!active)return;
  sequence++;active=false;peers.clear();signals=[];legal=[];legalStage=undefined;notifyCourt(false);
  request({leave:true},true).catch(()=>{})
 }
 async function refresh(){
  if(document.hidden){leave();return}
  const sample=position();
  const observingCrop=!!observeCrop?.(sample);
  if(!enabled()&&!observingCrop){leave();return}
  if(pending)return;
  pending=true;
  const ticket=sequence;
  try{
   const response=await request(sample);
   if(!response.ok){clearCrop();notifyCourt(false);peers.clear();return}
   const result=await response.json();
   if(ticket!==sequence)return;
   const current=position();
   if(current.room===sample.room){
    if(observingCrop&&observeCrop?.(current)&&result.farmCrop?.plot){
     if(!cropFrame||cropRoom!==sample.room||result.farmCrop.worldMs>=cropFrame.worldMs){
      cropFrame=result.farmCrop;cropRoom=sample.room;cropSeen=performance.now();
     }
    }else clearCrop();
   }else clearCrop();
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
   for(const key of peers.keys())if(!seen.has(key))peers.delete(key)
  }catch{clearCrop();notifyCourt(false);peers.clear()}finally{pending=false}
 }
 addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>document.hidden?leave():refresh());
 setInterval(refresh,1200);
 setInterval(()=>{if(!pending&&!document.hidden&&enabled()){const p=position();if(p.driving||p.directing)refresh()}},240);
 return {
  refresh,farmCrop:room=>{
   // A monotonic client clock limits cache age only. Crop stages still come
   // from the observed shared game clock; never advance a cached plant.
   if(document.hidden||room!==cropRoom||!observeCrop?.(position())||performance.now()-cropSeen>3500)clearCrop();
   return cropFrame
  },routines:()=>routines,alias:()=>alias,signals:()=>signals,legalEvents:()=>legal,legalStage:()=>legalStage,
  nearby(){
   const now=performance.now(),{room}=position();
   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{
    const f=Math.max(0,1-(now-p.last)/950);
    return {...p,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}
   })
  }
 }
}
