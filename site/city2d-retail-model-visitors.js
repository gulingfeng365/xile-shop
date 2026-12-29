// Scoped indoor model projection, NOT customers or actual NPC presence.
import {sameRevision} from './city2d-map-contract.js';
import {isRetailStore} from './city2d-rebuild-services.js';
import {projectSealedShopThreshold} from './city2d-sealed-shop-threshold.js?v=retail-current-model-v1';

const validTime=t=>Number.isSafeInteger(t)&&t>=0,MAX=8,LAG=300000;
const keyOf=(session,lot,pose)=>lot&&pose?.level===1&&isRetailStore(lot.spec)?
 session.scope+'|'+session.pin.manifestDigest+'|'+lot.district+'|'+lot.id:null;
export function createRetailModelVisitors(session,{mode=()=> 'off',enabled=false,now=()=>performance.now()}={}){
 let key=null,job=null,packet=null,expires=0,next=0,prior=null;
 function clear(){
  job?.abort();job=null;packet=null;expires=next=0;key=prior=null;
 }
 const authorized=()=>session.scene()==='floor'&&sameRevision(session.map.view().pin,session.pin)&&!session.fault?.();
 async function read(k,lot,pose){
  const pending=new AbortController();job=pending;next=now()+12000;
  const timer=setTimeout(()=>pending.abort(),7100);
  try{
   const q=await session.population('live-v1',pending.signal);
   if(job!==pending||key!==k||mode()!=='live-v1'||!authorized()||
     keyOf(session,session.lot(),session.floor()?.pose())!==k)return;
   if(q?.ok!==true||q.available!==true||q.mode!=='live-v1'||q.surface!=='retail-floor'||q.venue!==lot.id||
     q.viewerScope!==session.scope||q.district!==lot.district||!sameRevision(q.pin,session.pin)||
     q.source!=='anonymous-current-street-scene-v1'||q.modelOnly!==true||q.formalPresence!==false||q.formalWrites!==0||
     !validTime(q.worldMs)||!validTime(q.sealAsOfWorldMs)||q.worldMs<q.sealAsOfWorldMs||q.worldMs-q.sealAsOfWorldMs>LAG||
     !Array.isArray(q.retailStays)||!Array.isArray(q.plans)||q.plans.length+q.retailStays.length>MAX){
    packet=null;next=now()+(q?.reason==='sealed-model-stale'?30000:12000);return;
   }
   packet=q;expires=now()+15000;next=now()+(q.rate===50&&!q.paused?4500:11000);
  }catch{if(job===pending){packet=null;next=now()+12000}}
  finally{clearTimeout(timer);if(job===pending)job=null}
 }
 function sample({active,worldMs,lot,pose}={}){
  const t=Math.floor(worldMs);
  if(!enabled||!active||mode()!=='live-v1'||!validTime(t)||!authorized()){
   if(key||job||packet)clear();return [];
  }
  const own=keyOf(session,session.lot(),session.floor()?.pose()),current=keyOf(session,lot,pose);
  if(!current||own!==current){clear();return []}
  if(key!==current||prior!==null&&t<prior){clear();key=current}
  prior=t;
  if(!job&&now()>=next)void read(key,lot,pose);
  if(!packet)return [];
  if(now()>=expires||t-packet.sealAsOfWorldMs>LAG){packet=null;return []}
  if(t<packet.worldMs)return [];
  const view={...packet.scope,active:true,mode:'live-v1',scene:'floor',viewerScope:session.scope,city:null,
    district:lot.district,venue:lot.id,pin:session.pin,level:pose.level,worldMs:t,
    sealSequence:packet.sealSequence,sealAsOfWorldMs:packet.sealAsOfWorldMs},seen=new Set(),out=[];
  for(const plan of [...packet.retailStays,...packet.plans]){
   if(seen.has(plan.modelId))continue;
   const q=projectSealedShopThreshold({packet,plan,lot,floor:pose,view:{...view,city:plan.city}});
   if(!q)continue;
   seen.add(q.id);
   // Avoid overlapping the player's own sprite or stacking identical foyer
   // points. This is strictly rendering; it creates no blocking body.
   if(Math.hypot(q.x-pose.x,q.y-pose.y)<20||out.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<18))continue;
   out.push(q);
  }
  return out;
 }
 return Object.freeze({sample,clear});
}
// Called in the floor's verified coordinate transform, before the user
// avatar. Distinct translucent figures explicitly labelled as model.
export function paintRetailModelVisitors(c,models){
 c.save();try{
  for(const p of models){
   c.save();c.translate(p.x,p.y);c.globalAlpha*=.8;
   const oval=(color,x,y,rx,ry)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill()};
   oval('#384e4d',0,0,8,3);oval('#2b776f',0,-9,7,9);oval('#cba78d',0,-21,5.5,6);oval('#463a34',0,-24,5.3,3.2);
   c.globalAlpha=1;c.textAlign='center';c.font='bold 10px sans-serif';c.lineWidth=2.5;
   c.strokeStyle='#fff8e5';c.fillStyle='#195d52';c.strokeText('模型',0,-35);c.fillText('模型',0,-35);c.restore();
  }
 }finally{c.restore()}
}
