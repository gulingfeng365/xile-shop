// Render-only adapter for the #1664 plans. The authoritative viewport and
// map revision travel with every response. Neither mode supplies an actor
// to interactions, movement, witness collection, weapons or the economy.
import {sampleAnonymousCurrentStreetPlan} from './city2d-anonymous-current-street-overlay.js?v=retail-current-model-v1-shopReturn-v1';
import {sameRevision} from './city2d-map-contract.js';

const near=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&Math.hypot(a[0]-b[0],a[1]-b[1])<=420;
// Recenter only near the edge of the existing authenticated 420-unit view.
// The minimum successful-request cadence remains 4.5s/11s, never a frame poll.
const recenterDistance=300;
const fresh=300000,modes=['live-v1','historical-v1','off'];
const validTime=t=>Number.isSafeInteger(t)&&t>=0;
// Reuse only the already evaluated screen decision, never an old pose,
// packet expiry or owner authority. The next real render still decides what
// is drawn. A changed roster, time order, map, viewport or scope resets it.
function sameEvaluatedStreetPacket(a,b){
 const ordered=p=>p?.available===true&&p.source==='anonymous-current-street-scene-v1'&&
  p.modelOnly===true&&p.formalPresence===false&&p.formalWrites===0&&
  validTime(p.scope?.worldMs)&&validTime(p.worldMs)&&validTime(p.sealAsOfWorldMs)&&
  validTime(p.sealSequence)&&p.sealAsOfWorldMs<=p.scope.worldMs&&p.scope.worldMs<=p.worldMs&&p.worldMs-p.sealAsOfWorldMs<=fresh;
 if(!ordered(a)||!ordered(b)||b.scope.worldMs<a.worldMs||
    a.viewerScope!==b.viewerScope||a.mode!==b.mode||a.district!==b.district||a.surface!==b.surface||
    !sameRevision(a.pin,b.pin)||a.rate!==b.rate||a.paused!==b.paused||
    a.samplingPolicy!==b.samplingPolicy||a.sealSequence!==b.sealSequence||a.sealAsOfWorldMs!==b.sealAsOfWorldMs||
    !Array.isArray(a.viewport)||!Array.isArray(b.viewport)||a.viewport.length!==2||b.viewport.length!==2||
    !a.viewport.every(Number.isFinite)||!b.viewport.every(Number.isFinite))return false;
 const {worldMs:oldTime,...oldScope}=a.scope,{worldMs:newTime,...newScope}=b.scope;
 return JSON.stringify(oldScope)===JSON.stringify(newScope)&&JSON.stringify(a.viewport)===JSON.stringify(b.viewport)&&
  JSON.stringify(a.plans)===JSON.stringify(b.plans);
}
export function createStreetPopulation(session,{now=()=>performance.now(),enabled=true}={}){
 let mode=enabled?'live-v1':'off',packet=null,task=null,next=0,until=0,shown=0,hidden=true,screenEvaluated=false,last=null,recenterAt=Infinity;
 let status=enabled?'idle':'not-enabled';
 const listeners=new Set();
 // Existing door-to-door visual walkers are distinct from sealed population
 // plans. If no verified plan is actually in the current canvas, preserve
 // the existing local schedule only in live mode; never turn a frozen
 // snapshot into current presence.
 const liveFallback=()=>enabled&&mode==='live-v1'&&!hidden&&
   (!packet||now()>=until||packet.plans.length===0||screenEvaluated&&shown===0);
 const ambient=()=>!enabled||status==='not-enabled'||liveFallback();
 const snapshot=()=>({mode,status,shown,suspended:hidden,screenEvaluated:!!packet&&screenEvaluated,fallback:liveFallback(),plans:packet?.plans?.length??0,seal:packet?.sealSequence,
   time:packet?.sealAsOfWorldMs,lag:packet?.lagWorldMs,district:packet?.district});
 function notify(){for(const fn of listeners)fn(snapshot())}
 function change(s){if(status!==s){status=s;notify()}}
 function clear(s){
  task?.controller.abort();task=null;packet=null;last=null;next=until=shown=0;screenEvaluated=false;recenterAt=Infinity;
  status=s;notify();
 }
 // A scene may bypass the street renderer entirely (floor, rail or air).
 // Retire the old request/packet synchronously; a late response cannot
 // re-enter the former street scope on return. Do not change selected mode.
 function suspend(){
  if(hidden&&!packet&&!task&&!last)return;
  hidden=true;
  clear(!enabled?'not-enabled':mode==='off'?'off':'idle');
 }
 function setMode(m){
  if(!modes.includes(m))return false;
  mode=m;clear(m==='off'?'off':'idle');return true;
 }
 // A network lapse cannot extend or renew a previously authenticated packet.
 // Recheck the EXACT existing viewer/street/pin/viewport/time and original TTL.
 // Explicit denied/mismatched/empty/new authoritative packets are never masked.
 function retry(job){
  next=now()+12000;recenterAt=Infinity;
  try{if(mode==='live-v1'&&last&&packet&&job.mode===mode&&job.scope===session.scope&&packet.viewerScope===session.scope&&
    session.scene()==='street'&&sameRevision(session.map.view().pin,session.pin)&&sameRevision(packet.pin,session.pin)&&
    last.d===packet.district&&near(last.p,packet.viewport)&&last.t>=packet.sealAsOfWorldMs&&
    last.t-packet.sealAsOfWorldMs<=fresh&&now()<until){
   change('retrying-verified');return;
  }}catch{}
  packet=null;change('projection-unavailable');
 }
 async function read(p,d,stamp){
  const job={controller:new AbortController(),p,d,mode,scope:session.scope,started:stamp};
  recenterAt=Infinity;
  task=job;next=stamp+12000;
  if(!packet)change('reading');
  const timeout=setTimeout(()=>job.controller.abort(),7100);
  try{
   const q=await session.population(mode,job.controller.signal);
   if(task!==job||job.mode!==mode||job.scope!==session.scope)return;
   if(!q?.ok){if(q?.reason==='projection-timeout'){retry(job);return}packet=null;next=now()+12000;change(q?.reason??'unverified');return}
   if(q.viewerScope!==session.scope||q.mode!==mode||q.surface!==undefined&&q.surface!=='street'||!sameRevision(q.pin,session.pin)||
    q.source!=='anonymous-current-street-scene-v1'||q.formalWrites!==0||q.formalPresence!==false||
    q.modelOnly!==true||q.district!==d||!near(q.viewport,p)||!Array.isArray(q.plans)||q.plans.length>8||
    q.available&&(q.scope?.topologyRevision!==parseInt(session.pin.manifestDigest.slice(0,13),16)||
     !validTime(q.worldMs)||!validTime(q.sealAsOfWorldMs)||q.worldMs<q.sealAsOfWorldMs))
      {packet=null;next=now()+12000;change('projection-unavailable');return}
   if(!q.available){
    if(q.reason==='projection-deadline'){retry(job);return}
    packet=null;next=now()+(q.reason==='sealed-model-stale'?30000:12000);
    change(q.reason);return;
   }
   // If the owner has just re-attested the identical still-fresh scene,
   // the last actual empty frame remains the last evaluated frame. Resetting
   // it here briefly drains the existing local schedule and can permanently
   // discard a real door departure falling in that single frame.
   const emptyStillEvaluated=mode==='live-v1'&&screenEvaluated&&shown===0&&now()<until&&last&&
    last.scope===session.scope&&last.d===d&&packet&&near(last.p,packet.viewport)&&
    last.t>=packet.sealAsOfWorldMs&&last.t-packet.sealAsOfWorldMs<=fresh&&sameEvaluatedStreetPacket(packet,q);
   packet=q;screenEvaluated=!!emptyStillEvaluated;until=now()+15000;
   // At high clock speed one seal can expire within six wall seconds.
   // Discard it at its real in-game deadline, regardless of network RTT.
   const cadence=mode==='live-v1'&&q.rate===50&&!q.paused?4500:11000;
   next=now()+cadence;
   if(mode==='live-v1'&&q.plans.length)recenterAt=job.started+cadence;
   status=q.reason;notify();
  }catch(error){
   if(task===job){
    // The actual scene exchange throws HTTP status. A definite 4xx or
    // malformed JSON is an owner refusal/unverified result, not a network
    // lapse. Never leave the previously admitted sealed packet visible.
    if(error?.status>=400&&error.status<500||error instanceof SyntaxError){
     packet=null;until=shown=0;recenterAt=Infinity;next=now()+12000;change('projection-unavailable');
    }else retry(job);
   }
  }finally{clearTimeout(timeout);if(task===job)task=null}
 }
 function sample({active,x,y,worldMs}){
  if(!enabled||mode==='off')return [];
  if(!active||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(worldMs)){
   suspend();return [];
  }
  hidden=false;
  const p=[x,y],view=session.map.view(),d=view.districtAt(x,y),stamp=now();
  if(!d||session.scene()!=='street'||!sameRevision(view.pin,session.pin)){
   if(packet||task)clear('street-required');
   return [];
  }
  const t=Math.floor(worldMs);
  if(last&&(last.scope!==session.scope||mode==='live-v1'&&t<last.t)||
    (task&&(task.scope!==session.scope||task.d!==d||!near(p,task.p)))||
    (packet&&(packet.viewerScope!==session.scope||packet.district!==d||!sameRevision(packet.pin,session.pin)))){
   clear('viewer-changed');next=stamp+400;
  }else if(packet&&!near(p,packet.viewport)){
   // The old packet must disappear immediately beyond the old owner
   // centre. An in-flight refresh has its own independently checked centre;
   // retaining that request cannot authorize or prolong the old packet.
   if(mode==='live-v1'&&task&&near(p,task.p)){
    packet=null;until=shown=0;recenterAt=Infinity;change('reading');
   }else if(status==='retrying-verified'){
    // A failed refresh may leave a valid old packet briefly visible.
    // Leaving that packet's view still cannot shorten failure backoff.
    packet=null;until=shown=0;recenterAt=Infinity;change('projection-unavailable');
   }else{clear('viewer-changed');next=stamp+400;}
  }
  last={scope:session.scope,d,p,t};
  const nearEdge=mode==='live-v1'&&packet&&stamp<until&&t>=packet.sealAsOfWorldMs&&
   t-packet.sealAsOfWorldMs<=fresh&&Math.hypot(p[0]-packet.viewport[0],p[1]-packet.viewport[1])>=recenterDistance;
  // On the ordinary moving approach, start the next scheduled read at
  // its minimum allowed start-to-start cadence, not after extra network RTT.
  // A stationary viewport, an empty packet, a failure and a stale seal
  // retain the old completion-based schedule/backoff.
  if(!task&&(stamp>=next||nearEdge&&stamp>=recenterAt))void read(p,d,stamp);
  if(!packet)return [];
  if(stamp>=until){packet=null;change('projection-expired');return []}
  if(mode==='live-v1'&&t-packet.sealAsOfWorldMs>fresh){
   packet=null;change('sealed-model-stale');return [];
  }
  const result=[];
  for(const plan of packet.plans){
   const q=sampleAnonymousCurrentStreetPlan(plan,packet,t);
   if(q&&Math.hypot(x-q.x,y-q.y)<=1500&&view.districtAt(q.x,q.y)===d&&
      session.world.ground().clear([q.x,q.y],[q.x,q.y]))result.push(q);
  }
  return result;
 }
 function rendered(n){
  // A true nearby route is not an on-camera actor. Only after the actual
  // renderer has evaluated this packet may an empty canvas retain the
  // existing local door-to-door artwork schedule. No additional server
  // request or identity is introduced; a shown genuine plan immediately
  // prevents NEW local departures and existing admitted trips drain.
  const before=liveFallback(),evaluated=!!packet;
  const changed=shown!==n;shown=n;screenEvaluated=evaluated;
  if(changed||before!==liveFallback())notify();
 }
 function watch(fn){listeners.add(fn);fn(snapshot());return ()=>listeners.delete(fn)}
 return {sample,watch,setMode,rendered,snapshot,ambient,suspend,inViewport:anonymousStreetFigureInViewport,
  artworkInViewport:anonymousStreetArtworkInViewport,
  visualContact:anonymousStreetVisualContact,groupContact:groupAnonymousStreetContact,paintContact:paintAnonymousStreetContact,
  historical:()=>mode==='historical-v1',close:()=>clear('idle')};
}
// Same conservative standing-figure envelope as the existing registered
// street actors. Canvas clipping handles partial figures; this does not admit
// any plan outside the owner viewport, route, radius or freshness gates.
export function anonymousStreetFigureInViewport(sx,sy,w,h,scale){
 return [sx,sy,w,h,scale].every(Number.isFinite)&&w>0&&h>0&&scale>0&&
   sx>=-70*scale&&sx<=w+70*scale&&sy>=-10*scale&&sy<=h+80*scale;
}
// The broad original viewport remains the first admission check (including
// contact markers and unrecognised artwork). Precisely retire an ordinary
// sealed standing figure only when its native sprite and rendered label
// are both outside the frame. Upright art cancels the camera yaw but
// the original figure rounds its model footpoint before drawing.
export function anonymousStreetArtworkInViewport(ctx,p,sx,w,scale,angle,historical=false,sy,h){
 const vertical=Number.isFinite(sy)&&Number.isFinite(h)&&h>0;
 if(sx>=0&&sx<=w&&(!vertical||sy>=0&&sy<=h))return true;
 if(p?.source!=='anonymous-sealed-model-visual-only'||p.formalPresence!==false||p.interactable!==false||p.solid!==false||
    p.avatar||p.child||p.bag||p.gesture||p.heldSide||p.groceries||p.commuting||p.umbrella||p.hat||p.nurse||p.downed||p.flinch||p.seated)return true;
 const dx=Math.round(p.x)-p.x,dy=Math.round(p.y)-p.y;
 const body=sx+(dx*Math.cos(angle)-dy*Math.sin(angle))*scale;
 // The shadow and hair of the original .76-size standing sprite supply
 // its widest horizontal bounds. Keep an antialias pixel at both ends.
 // Rounded ground coordinates can shift the foot by less than one world
 // unit on either axis (even at full pitch). Ordinary .76-size figures
 // span at most 49 units up (hair bun) and 5 units down (ground shadow).
 const bodyY=!vertical||sy+(5*.76+1)*scale+2>=0&&sy-(49*.76+1)*scale-2<=h;
 if(bodyY&&body+11.4*scale+1>=0&&body-11.1*scale-1<=w)return true;
 ctx.save();try{
  ctx.font='bold 10px sans-serif';ctx.textAlign='center';
  const m=ctx.measureText(historical?'历史快照':p.activity),left=m.actualBoundingBoxLeft,right=m.actualBoundingBoxRight;
  // An unavailable fallback font can report a width but no drawable glyph.
  if(m.actualBoundingBoxAscent===0&&m.actualBoundingBoxDescent===0)return false;
  const L=Number.isFinite(left)?left:m.width*.5,R=Number.isFinite(right)?right:m.width*.5;
  if(!Number.isFinite(L)||!Number.isFinite(R))return true;
  // The original centred text is stroked 3 world pixels wide; preserve
  // genuine label-only edge visibility, including browser CJK fallback.
  const withinX=sx+(R+1.5)*scale>=0&&sx-(L+1.5)*scale<=w;
  if(!withinX||!vertical)return withinX;
  const ascent=m.actualBoundingBoxAscent,descent=m.actualBoundingBoxDescent;
  if(!Number.isFinite(ascent)||!Number.isFinite(descent))return true;
  // Rendering uses the actual label at -47, with a 3-unit stroke; keep
  // two CSS pixels for antialiasing and large map-coordinate rounding.
  return sy+(-47+descent+1.5)*scale+2>=0&&sy+(-47-ascent-1.5)*scale-2<=h;
 }finally{ctx.restore()}
}
// A previously authorized anonymous model is not the same identity as a
// nearby player, registered resident or ordinary visual actor. At close
// range use a tiny anchored marker instead of overlapping their bodies.
export function anonymousStreetVisualContact(q,viewer,groups,angle=0){
 if(q?.source!=='anonymous-sealed-model-visual-only'||q.formalPresence!==false||
    q.interactable!==false||q.solid!==false)return null;
 const a=Number.isFinite(angle)?angle:0;
 const contact=(p,r)=>{
  if(!p||Math.hypot(p.x-q.x,p.y-q.y)>=r||![p.x,p.y].every(Number.isFinite))return null;
  const u=(p.x-q.x)*Math.cos(a)-(p.y-q.y)*Math.sin(a);
  return {side:u>0?-1:1};
 };
 const own=contact(viewer,26);
 if(own)return own;
 for(const group of groups??[])for(const p of group??[]){
  const near=contact(p,23);if(near)return near;
 }
 return null;
}
// Multiple already-authorized marker sprites on almost the same pixel
// share a label, not an identity. Keep every exact model footpoint and
// count each unique ID once; a different model must not silently vanish.
export function groupAnonymousStreetContact(q,contact,groups){
 const found=groups.find(g=>g.side===contact.side&&Math.hypot(g.anchor.x-q.x,g.anchor.y-q.y)<23);
 if(found){
  if(!found.members.some(m=>m.id===q.id))found.members.push(q);
  return {group:found,first:false};
 }
 const group={side:contact.side,anchor:q,members:[q]};
 groups.push(group);return {group,first:true};
}
// Context is already translated to the original measured footpoint and
// made upright by the existing scene painter. Never move model or player.
export function paintAnonymousStreetContact(ctx,contact,historical=false){
 const side=contact?.side===-1?-1:1,x=side*30,y=-43,count=contact?.members?.length??1;
 const label=(historical?'历史快照':'模型投影')+(count>1?'×'+count:'');
 const points=contact?.anchor&&contact.members?.length?
   contact.members.map(m=>[m.x-contact.anchor.x,m.y-contact.anchor.y]):[[0,0]];
 ctx.save();try{
  ctx.globalAlpha*=.72;
  ctx.strokeStyle='#195d52';ctx.lineWidth=1.5;
  const seen=new Set();
  for(const [u,v] of points){
   const key=u+'|'+v;if(seen.has(key))continue;seen.add(key);
   ctx.beginPath();ctx.ellipse(u,v,5,3,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(x-side*3,y+4);ctx.stroke();
  ctx.textAlign=side>0?'left':'right';ctx.font='bold 10px sans-serif';
  ctx.lineWidth=3;ctx.strokeStyle='#fff8e5';ctx.fillStyle=historical?'#744804':'#195d52';
  ctx.strokeText(label,x,y);ctx.fillText(label,x,y);
 }finally{ctx.restore()}
}
export function streetPopulationText({mode,status,plans,shown,seal,time,fallback,screenEvaluated}){
 if(mode==='off')return '已关闭匿名行人，正式居民照常显示。';
 if(fallback&&screenEvaluated&&plans>0)return '附近有 '+plans+' 条已核实匿名模型路线，当前画面未绘制；显示原街区步行模型（非正式NPC在场记录）。';
 if(fallback)return '当前全国步行记录暂未核实，显示街区步行模型（非正式NPC在场记录）。';
 if(status==='sealed-model-stale')return '最近的全国记录已超过 5 个游戏分钟。可切换到历史快照查看当时的街道。';
 if(status==='retrying-verified')return '连接暂不稳定；仅显示仍在原有效时窗内的已核实模型。';
 if(status==='idle'||status==='reading')return '正在核对这片街区的活动记录…';
 if(status==='not-enabled')return '这里尚未接入全国活动资料。';
 if(status==='street-required'||status==='viewer-changed')return '请在街道上稍作停留。';
 if(!seal)return '暂时无法核实本区记录，已隐藏匿名行人。';
 const s=new Date(time+8*3600000).toISOString().slice(5,16).replace('T',' ');
 if(plans&&screenEvaluated===false)return '第 '+seal+' 轮 · 游戏时间 '+s+' · 附近 '+plans+' 条模型路线，等待当前画面核对。';
 return '第 '+seal+' 轮 · 游戏时间 '+s+' · '+(plans?'附近 '+plans+' 条可走路线，画面内 '+shown+' 个模型。':'附近没有可核实的步行路线。');
}
