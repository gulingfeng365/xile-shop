// Presence is separate from the economic clock and transactions. Hide stale
// peers after loss of connectivity and never render a different room/floor.
export function neighborhood(position,enabled){
 const endpoint='/api/world/society/presence',peers=new Map();
 let active=false,alias='',pending=false,sequence=0,signals=[],legal=[],legalStage;
 function request(payload,keepalive=false){
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(5000)})
 }
 function leave(){
  if(!active)return;
  sequence++;active=false;peers.clear();signals=[];legal=[];legalStage=undefined;
  request({leave:true},true).catch(()=>{})
 }
 async function refresh(){
  if(document.hidden||!enabled()){leave();return}
  if(pending)return;
  pending=true;
  const sample=position(),ticket=sequence;
  try{
   const response=await request(sample);
   if(!response.ok){peers.clear();return}
   const result=await response.json();
   if(ticket!==sequence)return;
   signals=(result.signals||[]).filter(e=>e.room===sample.room);
   legal=(result.legalEvents||[]).filter(e=>e.room===sample.room);
   legalStage=result.legalStage;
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
  }catch{peers.clear()}finally{pending=false}
 }
 addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>document.hidden?leave():refresh());
 setInterval(refresh,1200);
 return {
  refresh,alias:()=>alias,signals:()=>signals,legalEvents:()=>legal,legalStage:()=>legalStage,
  nearby(){
   const now=performance.now(),{room}=position();
   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{
    const f=Math.max(0,1-(now-p.last)/950);
    return {...p,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}
   })
  }
 }
}
