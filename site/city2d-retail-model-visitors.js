// Scoped indoor model projection, NOT customers or actual NPC presence.
import {sameRevision} from './city2d-map-contract.js?v=w63owner3-nation296';
import {isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';
import {projectSealedShopThreshold} from './city2d-sealed-shop-threshold.js?v=retail-foyer-gait-v1';

const validTime=t=>Number.isSafeInteger(t)&&t>=0,MAX=8,LAG=300000;
const keyOf=(session,lot,pose)=>lot&&pose?.level===1&&isRetailStore(lot.spec)?
 session.scope+'|'+session.pin.manifestDigest+'|'+lot.district+'|'+lot.id:null;
// A fresh read of one immutable seal can arrive slightly ahead of the
// client's elapsed clock. Carry the OLD existing verified packet only
// when the new read re-verifies the same physical/viewer scope and each
// retained individual's identical original activity proof. A changed,
// removed or duplicated identity fails closed without erasing other
// independently re-attested residents in the same sealed floor scene.
// The authenticated reader measures scope at the first owner read and
// worldMs at the final owner recheck. They can advance ordinarily while
// reading the seal. Both timestamps must be in the original sealed window.
function verifiedRetailClockPair(p){
 return validTime(p?.scope?.worldMs)&&validTime(p?.worldMs)&&validTime(p?.sealAsOfWorldMs)&&
  p.sealAsOfWorldMs<=p.scope.worldMs&&p.scope.worldMs<=p.worldMs&&p.worldMs-p.sealAsOfWorldMs<=LAG;
}
function sameRetailHandoffScope(a,b){
 if(!verifiedRetailClockPair(a)||!verifiedRetailClockPair(b)||b.scope.worldMs<a.worldMs||
    a.viewerScope!==b.viewerScope||a.venue!==b.venue||a.district!==b.district||
    !sameRevision(a.pin,b.pin)||a.sealSequence!==b.sealSequence||a.sealAsOfWorldMs!==b.sealAsOfWorldMs||
    a.rate!==b.rate||a.paused!==b.paused||a.samplingPolicy!==b.samplingPolicy||
    !Number.isSafeInteger(a.sealSequence)||
    !Array.isArray(a.viewport)||!Array.isArray(b.viewport)||a.viewport.length!==2||b.viewport.length!==2||
    !a.viewport.every(Number.isFinite)||!b.viewport.every(Number.isFinite))return false;
 const {worldMs:oldTime,...oldScope}=a.scope,{worldMs:newTime,...newScope}=b.scope;
 return JSON.stringify(oldScope)===JSON.stringify(newScope)&&JSON.stringify(a.viewport)===JSON.stringify(b.viewport);
}
// Preserve only a proof explicitly returned by both authenticated reads.
// The same ID appearing more than once, a changed/removed proof, or a
// proof not independently renderable at the new owner's real time never
// borrows the old packet's authority. No new position/identity is built.
function uniqueRetailProofs(p,strict=true){
 const rows=new Map(),duplicate=new Set();
 for(const kind of ['retailStays','plans'])for(const plan of p[kind]){
  const id=plan?.modelId;
  if(typeof id!=='string'||!id||duplicate.has(id))continue;
  if(rows.has(id)){
   const old=rows.get(id);
   // Only a current packet at its own admitted time may collapse a
   // completely identical same-kind retransmission. Contradictory
   // proofs cannot choose the first row or re-enter via a third row.
   if(!strict&&old.kind===kind&&JSON.stringify(old.plan)===JSON.stringify(plan))continue;
   rows.delete(id);duplicate.add(id);continue;
  }
  rows.set(id,{kind,plan});
 }
 return rows;
}
function floorView(packet,session,lot,pose,t,plan){
 return {...packet.scope,active:true,mode:'live-v1',scene:'floor',viewerScope:session.scope,
  city:plan.city,district:lot.district,venue:lot.id,pin:session.pin,level:pose.level,worldMs:t,
  sealSequence:packet.sealSequence,sealAsOfWorldMs:packet.sealAsOfWorldMs};
}
function commonRetailHandoff(a,b,session,lot,pose){
 const old=uniqueRetailProofs(a),fresh=uniqueRetailProofs(b),plans=[],retailStays=[];
 for(const [id,{kind,plan}] of old){
  const q=fresh.get(id);
  if(q?.kind!==kind||JSON.stringify(q.plan)!==JSON.stringify(plan)||
     !projectSealedShopThreshold({packet:b,plan:q.plan,lot,floor:pose,view:floorView(b,session,lot,pose,b.worldMs,q.plan)}))continue;
  (kind==='plans'?plans:retailStays).push(plan);
 }
 return plans.length+retailStays.length?{...a,plans,retailStays}:null;
}
export function createRetailModelVisitors(session,{mode=()=> 'off',enabled=false,now=()=>performance.now()}={}){
 let key=null,job=null,packet=null,expires=0,next=0,prior=null,handoff=null,handoffExpires=0;
 function discardHandoff(){handoff=null;handoffExpires=0}
 function discardPackets(){packet=null;expires=0;discardHandoff()}
 function clear(){
  job?.abort();job=null;discardPackets();next=0;key=prior=null;
 }
 const authorized=()=>session.scene()==='floor'&&sameRevision(session.map.view().pin,session.pin)&&!session.fault?.();
 // A failed transport is not an owner denial. Retain only the exact
 // existing still-authorized packet; never renew the original expiry.
 function retry(pending,k){
  next=now()+12000;discardHandoff();
  try{
   if(job===pending&&key===k&&packet&&mode()==='live-v1'&&authorized()&&
      keyOf(session,session.lot(),session.floor()?.pose())===k&&
      packet.viewerScope===session.scope&&packet.venue===session.lot()?.id&&
      packet.district===session.lot()?.district&&sameRevision(packet.pin,session.pin)&&
      validTime(prior)&&prior>=packet.worldMs&&prior-packet.sealAsOfWorldMs<=LAG&&now()<expires)return;
  }catch{}
  discardPackets();
 }
 async function read(k,lot,pose){
  const pending=new AbortController();job=pending;next=now()+12000;
  const timer=setTimeout(()=>pending.abort(),7100);
  let received=false;
  try{
   const q=await session.population('live-v1',pending.signal);received=true;
   if(job!==pending||key!==k||mode()!=='live-v1'||!authorized()||
     keyOf(session,session.lot(),session.floor()?.pose())!==k)return;
   if(q?.ok===false&&q.reason==='projection-timeout'){retry(pending,k);return}
   const sameScope=q?.ok===true&&q.mode==='live-v1'&&q.surface==='retail-floor'&&q.venue===lot.id&&
     q.viewerScope===session.scope&&q.district===lot.district&&sameRevision(q.pin,session.pin)&&
     q.source==='anonymous-current-street-scene-v1'&&q.modelOnly===true&&q.formalPresence===false&&q.formalWrites===0;
   if(sameScope&&q.available===false&&q.reason==='projection-deadline'){retry(pending,k);return}
   const priorPacket=handoff??packet;
   if(!sameScope||q.available!==true||
     !verifiedRetailClockPair(q)||priorPacket&&q.scope.worldMs<priorPacket.worldMs||
     !Array.isArray(q.retailStays)||!Array.isArray(q.plans)||q.plans.length+q.retailStays.length>MAX){
    discardPackets();next=now()+(q?.reason==='sealed-model-stale'?30000:12000);return;
   }
   const receivedAt=now(),deadline=receivedAt+15000;
   const retained=packet&&validTime(prior)&&prior>=packet.worldMs&&prior-packet.sealAsOfWorldMs<=LAG&&receivedAt<expires&&
      q.worldMs>prior&&sameRetailHandoffScope(packet,q)?
      commonRetailHandoff(packet,q,session,session.lot(),session.floor()?.pose()):null;
   if(retained){
    // Old metadata and its absolute deadline remain unchanged. Only the
    // exact individually re-verified intersection is sampled until the
    // new packet's own world time. Never keep a vanished/changed identity.
    packet=retained;handoff=q;handoffExpires=deadline;
   }else{discardHandoff();packet=q;expires=deadline}
   next=receivedAt+(q.rate===50&&!q.paused?4500:11000);
  }catch(error){if(job===pending){
   // A response with malformed authority or a definite 4xx is not a
   // transient connection loss. Fail closed instead of masking denial.
   if(!received&&!(error?.status>=400&&error.status<500)&&!(error instanceof SyntaxError))retry(pending,k);
   else{discardPackets();next=now()+12000}
  }}
  finally{clearTimeout(timer);if(job===pending)job=null}
 }
 function sample({active,worldMs,lot,pose}={}){
  const t=Math.floor(worldMs);
  if(!enabled||!active||mode()!=='live-v1'||!validTime(t)||!authorized()){
   if(key||job||packet||handoff)clear();return [];
  }
  const own=keyOf(session,session.lot(),session.floor()?.pose()),current=keyOf(session,lot,pose);
  if(!current||own!==current){clear();return []}
  if(key!==current||prior!==null&&t<prior){clear();key=current}
  prior=t;
  const stamp=now();
  if(!job&&stamp>=next)void read(key,lot,pose);
  if(handoff){
   if(stamp>=handoffExpires||t-handoff.sealAsOfWorldMs>LAG)discardHandoff();
   else if(t>=handoff.worldMs){packet=handoff;expires=handoffExpires;discardHandoff()}
  }
  if(!packet)return [];
  if(stamp>=expires||t-packet.sealAsOfWorldMs>LAG){packet=null;expires=0;return []}
  if(t<packet.worldMs)return [];
  const out=[];
  for(const {plan} of uniqueRetailProofs(packet,false).values()){
   const q=projectSealedShopThreshold({packet,plan,lot,floor:pose,view:floorView(packet,session,lot,pose,t,plan)});
   if(!q)continue;
   // Keep the lawful model's identity and exact position when the viewer
   // approaches. Overlapping sprites are a paint concern, not a presence or
   // access decision. No room position or visit is invented.
   const nearViewer=Math.hypot(q.x-pose.x,q.y-pose.y)<20;
   out.push({...q,nearViewer,...(nearViewer?{labelSide:pose.x>q.x?-1:1}:{})});
  }
  return out;
 }
 return Object.freeze({sample,clear});
}
// Called in the floor's verified coordinate transform, before the user
// avatar. Distinct translucent figures explicitly labelled as model.
export function paintRetailModelVisitors(c,models){
 // The validated sampler already deduplicates IDs. Cluster near-identical
 // render footprints only, never alter the individual world positions.
 const groups=[];
 for(const p of models){
  const group=groups.find(g=>Math.hypot(g.anchor.x-p.x,g.anchor.y-p.y)<18);
  if(group)group.members.push(p);else groups.push({anchor:p,members:[p]});
 }
 c.save();try{
  for(const {anchor:p,members} of groups){
   c.save();c.translate(p.x,p.y);
   const near=members.find(m=>m.nearViewer),close=!!near,count=members.length;
   const side=near?.labelSide===-1?-1:1;
   c.globalAlpha*=close ? .58 : .8;
   const oval=(color,x,y,rx,ry)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill()};
   // One standing silhouette and exact footprint markers for any other
   // already-validated visible models; a count never claims real customers.
   if(count>1){
    for(const m of members)oval('#387f73',m.x-p.x,m.y-p.y,5,2);
   }
   const step=p.phase==='in-foyer'||!Number.isFinite(p.walkStep)?0:Math.max(-1,Math.min(1,p.walkStep));
   oval('#384e4d',0,0,8,3);
   // Alternate the two feet on the original centreline. This is a pose
   // only: no change to the model's checked position or floor route.
   oval('#354844',-3.1,4*step,2.1,2.8);oval('#354844',3.1,-4*step||0,2.1,2.8);
   oval('#2b776f',0,-9,7,9);oval('#cba78d',0,-21,5.5,6);oval('#463a34',0,-24,5.3,3.2);
   c.globalAlpha=1;
   const label=count>1?'模型×'+count:'模型',lx=close?side*25:0,ly=close?-37:-35;
   if(close){
    // The player paints afterward; the small leader leaves its label
    // outside the player's body while anchoring the same model location.
    c.beginPath();c.moveTo(0,-24);c.lineTo(lx-side*3,ly+3);c.strokeStyle='#195d52';c.lineWidth=1;c.stroke();
   }
   c.textAlign=close?(side>0?'left':'right'):'center';c.font='bold 10px sans-serif';c.lineWidth=2.5;
   c.strokeStyle='#fff8e5';c.fillStyle='#195d52';c.strokeText(label,lx,ly);c.fillText(label,lx,ly);c.restore();
  }
 }finally{c.restore()}
}
