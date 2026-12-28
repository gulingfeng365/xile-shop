// Source-only #1086 capacity signer. The legacy hospital stock is real,
// but neither it nor the map establishes equipment or occupancy. No route,
// registry creation, signing-key provisioning or formal write here.
import {clinicGeometryReference,encodeClinicOwnerEvidence} from './world63-clinic-queue-evidence-owner.mjs';
export const clinicResourceSignerAuthority=Symbol('formal clinic resource signer');
const n=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x===x.trim();
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const stamp=['epochId','epochAt','worldVersion','worldMs','firmIndex','geometrySha'];
const match=(a,b)=>a&&b&&stamp.every(k=>a[k]===b[k]);
const uniq=a=>new Set(a).size===a.length;
const bytes=x=>Uint8Array.from(atob(x.replaceAll('-','+').replaceAll('_','/')+'=='),c=>c.charCodeAt(0));
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export function createClinicResourceSigner({authority,db,capacitySigningKey,positionVerifyKey,getVerifiedMap,workplaceSpace,
 readResourceSnapshot,readResourceReceipt,readDutyEvidence,now=Date.now}={}){
 const enabled=authority===clinicResourceSignerAuthority&&capacitySigningKey?.type==='private'&&capacitySigningKey.algorithm?.name==='Ed25519'&&
 capacitySigningKey.usages?.includes('sign')&&positionVerifyKey?.type==='public'&&positionVerifyKey.algorithm?.name==='Ed25519'&&
 positionVerifyKey.usages?.includes('verify')&&typeof db?.prepare==='function'&&
 [getVerifiedMap,workplaceSpace,readResourceSnapshot,readResourceReceipt,readDutyEvidence,now].every(f=>typeof f==='function');
 const one=(sql,...args)=>db.prepare(sql).bind(...args).first();
 async function canonical(ctx){
  const w=await one("SELECT version,json_extract(body,'$.now') now,json_extract(body,'$.format') format FROM society_world WHERE singleton=1");
  const e=await one("SELECT request_id,command,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1");
  const f=await one("SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",String(ctx.firmIndex));
  const h=parse(f?.body);
  if(w?.format!==2||w.version!==ctx.worldVersion||w.now!==ctx.worldMs||e?.command!=='initial-national-world'||e.request_id!==ctx.epochId||
   e.world_ms!==ctx.epochAt||!n(f?.revision,1,w.version)||h?.sector!==4||h.city!==(ctx.firmIndex-4)/12||h.open!==true||h.sealed||
   !n(h.stock)||!Array.isArray(h.staff)||!h.staff.every(key)||!uniq(h.staff))return null;
  return {revision:f.revision,h};
 }
 const fresh=(v,wall,max=10000)=>n(v?.issuedRealMs,1,wall)&&n(v.expiresRealMs,wall+1)&&v.expiresRealMs-v.issuedRealMs<=max;
 function validSnapshot(s,ctx,wall){
  return match(s,ctx)&&s.scope==='formal-clinic-resource-registry-snapshot-v1'&&s.formal===true&&key(s.registryReceipt)&&
    key(s.resourceLeaseId)&&s.leaseHeld===true&&n(s.revision,1)&&fresh(s,wall)&&
    Array.isArray(s.waiting)&&s.waiting.length<=64&&Array.isArray(s.consultations)&&s.consultations.length<=32;
 }
 async function receipt(entry,s,ctx,wall,kind,stationId){
  if(!key(entry?.resourceId)||!key(entry.receiptId)||entry.operational!==true||entry.occupied!==false||entry.reserved!==false)return false;
  const r=await readResourceReceipt({receiptId:entry.receiptId,resourceId:entry.resourceId,kind,stationId,...ctx,resourceLeaseId:s.resourceLeaseId});
  const observed=now();
  return n(observed,wall)&&match(r,ctx)&&r.scope==='formal-clinic-resource-receipt-v1'&&r.formal===true&&r.receiptId===entry.receiptId&&r.resourceId===entry.resourceId&&
   r.kind===kind&&r.stationId===stationId&&r.resourceLeaseId===s.resourceLeaseId&&r.registryRevision===s.revision&&
   r.operational===true&&r.occupied===false&&r.reserved===false&&fresh(r,observed)&&r.expiresRealMs>=s.expiresRealMs;
 }
 async function staff(c,ctx,h,station,wall,expiry){
  const env=await readDutyEvidence({actorId:c.actorId,stationId:station.id,...ctx});
  // Evidence may be issued during its asynchronous owner lookup; check at
  // observation rather than the pre-read timestamp, without extending expiry.
  const observed=now(),p=env?.payload;if(!n(observed,wall,expiry-1))return false;
  if(!p||!match(p,ctx)||p.scope!=='world63-clinic-position-signed-v1'||p.source!=='authoritative-duty-scene'||p.kind!=='provider'||
   p.actorId!==c.actorId||p.role!==c.role||p.stationId!==station.id||p.room!==station.room||
   p.position?.[0]!==station.position[0]||p.position?.[1]!==station.position[1]||p.sceneRevision!==ctx.sceneRevision||
   p.sceneLeaseId!==ctx.sceneLeaseId||p.employerRevision!==h.revision||!fresh(p,observed)||p.expiresRealMs<expiry||
   !h.h.staff.includes(p.actorId)||!key(p.attendanceReceipt)||!n(p.shiftStart,0,ctx.worldMs)||!n(p.checkedInAt,p.shiftStart,ctx.worldMs)||
   ctx.worldMs-p.shiftStart>=14400000||typeof env.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(env.signature))return false;
  try{if(!await crypto.subtle.verify('Ed25519',positionVerifyKey,bytes(env.signature),encodeClinicOwnerEvidence(p)))return false}catch{return false}
  const row=await one("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?",p.actorId);
  const a=parse(row?.body),w=a?.work;
  return row?.revision===p.actorRevision&&a?.cid===p.cid&&(a.generation??1)===p.generation&&a.firm===ctx.firmIndex&&a.role===p.role&&
   a.health!==0&&!a.deceased&&a.lifeStatus!=='deceased'&&a.incident?.stage!=='dead'&&!a.suspended&&
   w?.done===false&&w.offSite===false&&n(w.last,p.checkedInAt,ctx.worldMs)&&ctx.worldMs-w.last<=600000&&n(w.elapsed,0,14399999);
 }
 async function readCapacity(ctx){
  if(!enabled||!ctx||!n(ctx.firmIndex,4,755)||ctx.firmIndex%12!==4||!n(ctx.worldVersion,1)||!n(ctx.worldMs)||!key(ctx.sceneLeaseId)||!n(ctx.sceneRevision,1))return null;
  try{
   const wall=now(),h=await canonical(ctx);if(!h)return null;
   const map=await getVerifiedMap(ctx);if(!map?.map||!['epochId','epochAt','worldVersion','worldMs'].every(k=>map[k]===ctx[k]))return null;
   const space=workplaceSpace(map.map,'district-'+h.h.city+'-4',1),g=await clinicGeometryReference(space,ctx.firmIndex);
   if(!g||g.geometrySha!==ctx.geometrySha)return null;
   const stations=new Map(space.stations.map(s=>[s.id,s]));
   const s=await readResourceSnapshot(ctx),observed=now();if(!n(observed,wall)||!validSnapshot(s,ctx,observed))return null;
   const waiting=[],consultations=[],ids=[],receipts=[];
   for(const w of s.waiting){
    const st=stations.get(w.stationId);if(st?.key!=='waiting'||st.kind!=='visitor')return null;
    if(w.occupied===true||w.reserved===true||w.operational===false)continue;
    if(!await receipt(w,s,ctx,observed,'ordinary-waiting-seat',st.id))return null;
    waiting.push(st.id);ids.push(w.resourceId);receipts.push(w.receiptId);
   }
   for(const c of s.consultations){
    const p=stations.get(c.patientStationId),st=stations.get(c.providerStationId);
    if(!n(c.role,0,1)||p?.key!=='service'||p.kind!=='service'||st?.key!=='base-'+c.role||st.kind!=='staff'||!st.roles.includes('base:'+c.role))return null;
    if(c.occupied===true||c.reserved===true||c.operational===false||h.h.stock===0)continue;
    if(!await receipt(c,s,ctx,observed,'ordinary-consultation-equipment',p.id))return null;
    if(!await staff(c,ctx,h,st,observed,s.expiresRealMs))continue;
    consultations.push({patientStationId:p.id,providerStationId:st.id,role:c.role,equipmentId:c.resourceId,equipmentReceipt:c.receiptId});
    ids.push(c.resourceId);receipts.push(c.receiptId);
   }
   if(!uniq(waiting)||!uniq(ids)||!uniq(receipts)||!uniq(consultations.map(c=>c.patientStationId))||
     !uniq(consultations.map(c=>c.providerStationId))||consultations.length>h.h.stock)return null;
   const end=await readResourceSnapshot(ctx),latest=await canonical(ctx),t=now();
   if(!validSnapshot(end,ctx,t)||JSON.stringify(end)!==JSON.stringify(s)||!latest||latest.revision!==h.revision||!n(t,wall,s.expiresRealMs-1))return null;
   const payload={scope:'world63-clinic-capacity-signed-v1',source:'formal-clinic-resource-owner',formal:true,
    epochId:ctx.epochId,epochAt:ctx.epochAt,firmIndex:ctx.firmIndex,worldVersion:ctx.worldVersion,worldMs:ctx.worldMs,geometrySha:ctx.geometrySha,
    issuedRealMs:t,expiresRealMs:s.expiresRealMs,proofId:s.registryReceipt,plotId:g.plotId,room:g.room,waitingStationIds:waiting,consultations};
   return {payload,signature:b64(await crypto.subtle.sign('Ed25519',capacitySigningKey,encodeClinicOwnerEvidence(payload)))};
  }catch{return null}
 }
 return {readCapacity};
}
