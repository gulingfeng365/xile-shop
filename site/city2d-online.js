// Presence is separate from the economic clock and transactions. Hide stale
// peers after loss of connectivity and never render a different room/floor.
const transientStatuses=new Set([502,503,504]),vehiclePaintGraceMs=2500,vehicleSourceMaxAgeMs=7000;
export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,vehicleView){
 let socialAt,cropFrame=null,cropRoom='';
 const endpoint='/api/world/society/presence',peers=new Map();
 let viewScope=null,lastVehicleView=null,vehiclePaint=null;
 function notifyCourt(active){
  const phone=document.getElementById('streetPhone');
  if(phone&&phone.hasAttribute('data-court')!==active){
   phone.toggleAttribute('data-court',active);
   phone.textContent=active?'手机 · 作证邀请':'手机';
  }
 }
 let active=false,alias='',pending=false,sequence=0,routines={},signals=[],legal=[],legalStage;
 function visibleVehicleArea(sample){
  const view=!document.hidden&&enabled()&&sample.room==='street'?vehicleView?.(sample):null;
  const scope=view?.scope??null,area=scope?view.area:null;
  if(scope!==viewScope){
   viewScope=scope;sequence++;peers.clear();lastVehicleView=vehiclePaint=null;
  }
  if(lastVehicleView?.area!==area)lastVehicleView=null;
  if(vehiclePaint?.area!==area)vehiclePaint=null;
  return area;
 }
 function request(payload,keepalive=false){
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(5000)})
 }
 function leave(){
  if(vehicleView){lastVehicleView=vehiclePaint=null;sequence++;peers.clear()}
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
  const requestArea=visibleVehicleArea(sample),ticket=sequence,requestedAt=performance.now();
  try{
   const response=await request(sample);
   if(!response.ok){
    const area=visibleVehicleArea(position());
    if(ticket!==sequence)return;
    const until=(lastVehicleView?.at??-Infinity)+vehiclePaintGraceMs;
    if(area&&area===requestArea&&lastVehicleView?.area===area&&
       transientStatuses.has(response.status)&&performance.now()<until){
     const cars=[...peers.values()].filter(p=>p.room===sample.room&&p.vehicle===1&&p.style!=='tram'&&vehicleView(p)?.area===area)
      .map(({alias,x,y,angle,style,paint,livery,vehiclePaintUntil})=>({
       until:Math.min(until,vehiclePaintUntil),art:{alias,x,y,angle,style,paint,livery}
      }));
     vehiclePaint={area,until,cars};
    }else vehiclePaint=null;
    // Never pass unverified bodies to nearby(), collisions, or interactions.
    lastVehicleView=null;notifyCourt(false);peers.clear();return
   }
   const result=await response.json();
   const area=visibleVehicleArea(position());
   if(ticket!==sequence)return;
   vehiclePaint=null;
   lastVehicleView=area&&area===requestArea?{area,at:performance.now()}:null;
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
    const {vehiclePaintAgeMs:age,...visual}=p;
    // Request start, not receipt, spends the full round trip from the remaining age budget.
    const vehiclePaintUntil=Number.isSafeInteger(age)&&age>=0&&age<vehicleSourceMaxAgeMs?
     requestedAt+vehicleSourceMaxAgeMs-age:-Infinity;
    peers.set(p.alias,{...visual,room:sample.room,last:now,vehiclePaintUntil});seen.add(p.alias)
   }
   for(const key of peers.keys())if(!seen.has(key))peers.delete(key)
  }catch{if(ticket===sequence){lastVehicleView=vehiclePaint=null;notifyCourt(false);peers.clear()}}finally{pending=false}
 }
 addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>document.hidden?leave():refresh());
 setInterval(refresh,1200);
 setInterval(()=>{if(!pending&&!document.hidden&&enabled()){const p=position();if(p.driving||p.directing)refresh()}},240);
 return {
  refresh,farmCrop:room=>{if(room!==cropRoom)cropFrame=null;return cropFrame},routines:()=>routines,alias:()=>alias,signals:()=>signals,legalEvents:()=>legal,legalStage:()=>legalStage,
  heldVehiclePaint(){
   const area=visibleVehicleArea(position());
   const now=performance.now();
   return area&&vehiclePaint?.area===area&&now<vehiclePaint.until?
    vehiclePaint.cars.filter(p=>now<p.until).map(p=>p.art):[];
  },
  nearby(){
   const now=performance.now(),sample=position(),{room}=sample;
   visibleVehicleArea(sample);
   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{
    const f=Math.max(0,1-(now-p.last)/950);
    const {vehiclePaintUntil,...visible}=p;
    return {...visible,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}
   })
  }
 }
}
