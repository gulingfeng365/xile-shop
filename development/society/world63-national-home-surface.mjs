// Internal movement owners only. Regional evidence is an opaque lease, not
// a serialized list of free cells. Stairs, cabins and pedestrian bridges need
// different occupancy checks from the ordinary ground traffic layer.
import {observeRegionalApproach} from './world63-occupation-commute.mjs';
import {sweptFeet,clearHomeFooting,onFootbridge} from './world63-national-home-route.mjs';
import {address} from '../../site/city2d-jobs.js';
import {bakeryCommuteBytes} from './world63-npc-bakery-commute-owner.mjs';

const canonical=x=>new TextDecoder().decode(bakeryCommuteBytes(x));
const key=x=>typeof x==='string'&&x.length>0&&x.length<256;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const area=(room,feet)=>({room,feet});

async function outside(options,q,s,map){
 const {env,regional,observerUid}=options;
 const {epochId,epochAt,worldVersion,worldMs,ordinal,cid,generation,journey:{head:h}}=q;
 const {realMs,topologyHash}=s,city=q.residence.city;
 const scope={epochId,epochAt,worldVersion,worldMs},from=[h.x,h.y];
 const to=s.action==='walk'?s.position:from;
 const swept=sweptFeet(from,to);
 if(!key(observerUid)||!clearHomeFooting(map,city,'street',swept))return null;
 const step={...scope,ordinal,cid,generation,expectedSeq:h.seq,priorMotionReceipt:h.last_request,
  realMs,kind:s.action==='walk'?'walk':'hold',from,to,topologyHash};
 const request={scope,step,city,topologyHash,observerUid};
 const observation=await regional.readRegionalSurface(env,structuredClone(request));
 if(observation?.verified!==true||!key(observation.receiptId))return null;
 const current=async()=>{
  const {sceneRevision,clockRevision,motionMs,fromMotionMs,surface,regional:dynamic}=observation;
  if(!nat(motionMs)||!nat(fromMotionMs)||motionMs-fromMotionMs>2000||
   await regional.verifyRegionalSurface(env,observation,structuredClone(request))!==true)return false;
  const sample={scope:'isolated-occupation-approach-v1',id:String(ordinal),cid,generation,epochId,
   city,worldVersion,sceneRevision,worldMs,motionMs,fromMotionMs,swept};
  return clearHomeFooting(map,city,'street',swept)&&
   observeRegionalApproach(map,sample,{epochAt,clockRevision,surface,regional:dynamic})?.clear===true;
 };
 return {receipt:observation.receiptId,current};
}

function spaces(map,city,s,previous){
 if(s.bridge){
  if(s.action==='bridge'&&!onFootbridge(map,city,s.from,s))return null;
  const points=sweptFeet(s.from,s.position);
  if(!points)return null;
  const result=[area('bridge:'+s.bridge.key,points)];
  // Reserve both ends when the walking surface changes level.
  if(s.bridge.before===0||s.bridge.before===s.bridge.span)result.push(area('street',[s.from]));
  if(s.bridge.offset===0||s.bridge.offset===s.bridge.span)result.push(area('street',[s.position]));
  return result;
 }
 if(s.action==='exit')return [area(address(city,6).id+':1',[s.from])];
 if(s.action==='enter')return [area(s.room,[s.position])];
 if(['stairs','elevator'].includes(s.action))return [
  area(previous.room,[s.from]),area(s.room,[s.position])];
 const sweep=sweptFeet(s.from,s.position);
 return sweep?[area(s.room,sweep)]:null;
}
function structureClear(e,q,now){
 const {lease,bodies}=e;
 if(e.verified!==true||e.clear!==true||e.complete!==true||!key(e.receiptId)||
  canonical(e.request)!==canonical(q)||lease?.exclusive!==true||lease.fencesAllCoveredWrites!==true||
  !key(lease.id)||!nat(lease.expiresRealMs)||lease.expiresRealMs<=now||lease.expiresRealMs-now>2000||
  !Array.isArray(bodies)||bodies.length>256)return false;
 if(q.action==='elevator'){
  const c=e.ride;
  if(!key(c?.carId)||!key(c.boardingReceipt)||!key(c.arrivalReceipt)||c.boardingReceipt===c.arrivalReceipt||
   c.fromFloor!==q.fromFloor||c.toFloor!==q.floor||c.principalKey!==q.principalKey||c.doorId!==q.doorId||
   c.admitted!==true||c.doorsAligned!==true||!nat(c.boardedAt)||!nat(c.arrivedAt)||
   c.boardedAt<q.fromRealMs||c.boardedAt>=c.arrivedAt||c.arrivedAt>q.realMs)return false;
 }
 // Each body describes an enclosing capsule over the whole time window.
 // A single snapshot of a moving obstruction cannot prove a clear sweep.
 for(const b of bodies){
  const sample=q.spaces.find(a=>a.room===b?.room);
  if(!sample||!point(b.from)||!point(b.to)||!Number.isFinite(b.radius)||b.radius<=0)return false;
  const [x,y]=b.from,u=b.to[0]-x,v=b.to[1]-y;
  for(const [a,d] of sample.feet){
   const t=Math.max(0,Math.min(1,((a-x)*u+(d-y)*v)/(u*u+v*v||1)));
   const gap=Math.hypot(a-x-t*u,d-y-t*v);
   if(!Number.isFinite(gap)||gap<=b.radius+11)return false;
  }
 }
 return true;
}
async function structure(options,q,s,map){
 const {env,readInteriorSurface,verifyInteriorSurface,now}=options;
 const {epochId,epochAt,ordinal,cid,generation,worldVersion,worldMs,principalKey,reservationId}=q;
 const prev=q.journey.steps.at(-1),r=q.residence;
 const needed=spaces(map,r.city,s,prev);
 if(!needed)return null;
 const request={epochId,epochAt,ordinal,cid,generation,worldVersion,worldMs,principalKey,reservationId,
  grantDigest:s.grantDigest,homeId:r.homeId,doorId:r.doorId,residenceProof:r.proofId,topologyHash:s.topologyHash,
  fromRealMs:prev?.realMs??q.journey.head.real_ms,realMs:s.realMs,prior:prev?.receiptId??q.journey.head.last_request,
  action:s.action,fromFloor:prev?.floor??1,floor:s.floor,bridge:s.bridge??null,spaces:needed};
 const observation=await readInteriorSurface(env,structuredClone(request));
 if(!observation||!key(observation.receiptId))return null;
 const current=async()=>needed.every(a=>a.room.startsWith('bridge:')||clearHomeFooting(map,r.city,a.room,a.feet))&&
  await verifyInteriorSurface(env,observation,structuredClone(request))===true&&structureClear(observation,request,now());
 return {receipt:observation.receiptId,current};
}

export async function returnSurface(options,q,s,map){
 const parts=[];
 if(!s.bridge&&(s.room==='street'||s.action==='enter'))parts.push(await outside(options,q,s,map));
 if(s.bridge||s.room!=='street'||s.action==='exit')parts.push(await structure(options,q,s,map));
 if(!parts.length||parts.some(p=>!p))return null;
 const current=async()=>{
  for(const part of parts)if(!await part.current())return false;
  return true;
 };
 return {receipts:parts.map(p=>p.receipt),current};
}
