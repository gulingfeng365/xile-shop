// #1086 server-only signed bridge to the existing clinic queue. Disabled by
// default. A map, a legacy presence hint or a scheduled NPC is not capacity
// or attendance. No production route, key generation, migration or care call.
import {createFormalClinicQueue} from './world63-formal-clinic-queue.mjs';
export const clinicQueueEvidenceAuthority=Symbol('reserved formal clinic evidence owner');
const nat=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const key=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v===v.trim();
const digestKey=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const primary=v=>nat(v,4,755)&&v%12===4;
const same=(a,b)=>a?.cid===b?.cid&&a?.generation===b?.generation;
const generation=p=>p?.generation===undefined?1:p?.generation;
const living=p=>!!p&&p.health!==0&&!p.deceased&&p.lifeStatus!=='deceased'&&p.incident?.stage!=='dead';
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const fail=reason=>({ok:false,reason});
const equalKeys=(v,list)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===list.length&&list.every(k=>Object.hasOwn(v,k));
const unique=v=>new Set(v).size===v.length;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const xy=p=>point(p)&&nat(p[0],0,839)&&nat(p[1],0,559);
const enc=new TextEncoder();
const capScope='world63-clinic-capacity-signed-v1',posScope='world63-clinic-position-signed-v1';
const shared=['scope','source','formal','epochId','epochAt','firmIndex','worldVersion','worldMs','geometrySha','issuedRealMs','expiresRealMs','proofId'];
const capFields=[...shared,'plotId','room','waitingStationIds','consultations'];
const consultFields=['patientStationId','providerStationId','role','equipmentId','equipmentReceipt'];
const posFields=[...shared,'kind','actorId','cid','generation','actorRevision','employerRevision','sceneRevision','sceneLeaseId','room','stationId','position','role','shiftStart','checkedInAt','attendanceReceipt'];
const shape=p=>p?.formal===true&&key(p.epochId)&&nat(p.epochAt)&&primary(p.firmIndex)&&nat(p.worldVersion,1)&&nat(p.worldMs,p.epochAt)&&
 digestKey(p.geometrySha)&&nat(p.issuedRealMs,1)&&nat(p.expiresRealMs,p.issuedRealMs+1)&&key(p.proofId);
function commonFields(p){
 if(!shape(p))return null;
 if(p.scope===capScope&&equalKeys(p,capFields)&&p.source==='formal-clinic-resource-owner'&&key(p.plotId)&&key(p.room)&&
    Array.isArray(p.waitingStationIds)&&p.waitingStationIds.length<=128&&p.waitingStationIds.every(key)&&unique(p.waitingStationIds)&&
    Array.isArray(p.consultations)&&p.consultations.length<=32&&p.consultations.every(x=>equalKeys(x,consultFields)&&
     key(x.patientStationId)&&key(x.providerStationId)&&nat(x.role,0,1)&&key(x.equipmentId)&&key(x.equipmentReceipt)))
  return {fields:capFields,ttl:60000};
 if(p.scope===posScope&&equalKeys(p,posFields)&&['patient','provider'].includes(p.kind)&&key(p.actorId)&&key(p.cid)&&nat(p.generation,1)&&
    nat(p.actorRevision,1,p.worldVersion)&&nat(p.employerRevision,1,p.worldVersion)&&nat(p.sceneRevision,1)&&key(p.sceneLeaseId)&&key(p.room)&&key(p.stationId)&&xy(p.position)){
  if(p.kind==='patient'&&p.source==='authoritative-scene'&&p.role===null&&p.shiftStart===null&&p.checkedInAt===null&&p.attendanceReceipt===null)
   return {fields:posFields,ttl:10000};
  if(p.kind==='provider'&&p.source==='authoritative-duty-scene'&&nat(p.role,0,1)&&nat(p.shiftStart,0,p.worldMs)&&
     nat(p.checkedInAt,p.shiftStart,p.worldMs)&&key(p.attendanceReceipt))
   return {fields:posFields,ttl:10000};
 }
 return null;
}
// Fixed canonical field order and explicit nested consultation shape.
// This encoder grants no permission and never signs; authorized owners sign
// independently with their already approved private keys.
export function encodeClinicOwnerEvidence(p){
 const shape=commonFields(p);if(!shape)throw Error('invalid-clinic-evidence');
 const values=shape.fields.map(k=>k==='consultations'?p[k].map(x=>consultFields.map(j=>x[j])):p[k]);
 return enc.encode(JSON.stringify(['xile-formal-clinic-owner-evidence-v1',...values]));
}
const verifyKey=k=>k?.type==='public'&&k.algorithm?.name==='Ed25519'&&k.usages?.includes('verify');
const sigBytes=s=>{
 if(typeof s!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(s))return null;
 try{const v=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'=='),c=>c.charCodeAt(0));return v.length===64?v:null}catch{return null}
};
async function validSigned(envelope,k,expected,now){
 if(!equalKeys(envelope,['payload','signature'])||!verifyKey(k))return null;
 const p=envelope.payload,fields=commonFields(p),sig=sigBytes(envelope.signature);
 if(!fields||!sig||!nat(now,1)||p.issuedRealMs>now||p.expiresRealMs<=now||p.expiresRealMs-p.issuedRealMs>fields.ttl||
    p.epochId!==expected.epochId||p.epochAt!==expected.epochAt||p.firmIndex!==expected.firmIndex||
    p.worldVersion!==expected.worldVersion||p.worldMs!==expected.worldMs||p.geometrySha!==expected.geometrySha)return null;
 try{return await crypto.subtle.verify('Ed25519',k,sig,encodeClinicOwnerEvidence(p))?p:null}catch{return null}
}
async function sha(s){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function geometry(space,firm){
 const city=(firm-4)/12,plot='district-'+city+'-4',room=plot+':1';
 if(!primary(firm)||space?.scope!=='world63-workplace-v1'||space.type!=='district'||space.plotId!==plot||
    space.room!==room||space.city!==city||space.sector!==4||space.floor!==1||space.formalPresence!==false||
    space.entrance?.room!=='street'||!point(space.entrance.position)||!point(space.entrance.approach)||
    !['N','S','E','W'].includes(space.entrance.facing)||!Array.isArray(space.stations)||space.stations.length>64)return null;
 const stations=new Map();
 for(const s of space.stations){
  if(!key(s.id)||s.id!==room+'/'+s.key||s.room!==room||stations.has(s.id)||s.capacity!==1||
     !['staff','service','visitor'].includes(s.kind)||!xy(s.position)||!Array.isArray(s.roles)||
     !s.roles.every(key)||!unique(s.roles))return null;
  stations.set(s.id,s);
 }
 const encoded=[space.scope,plot,room,city,space.sector,space.floor,
  [space.entrance.position,space.entrance.approach,space.entrance.facing],
  [...stations.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(s=>[s.id,s.kind,s.position,[...s.roles].sort(),s.capacity])];
 return {plot,room,stations,geometrySha:await sha(JSON.stringify(encoded))};
}
// For diagnostics/signers only. A valid geometry digest is never a licence,
// worker check-in or equipment assertion.
export async function clinicGeometryReference(space,firm){
 const g=await geometry(space,firm);return g?{plotId:g.plot,room:g.room,geometrySha:g.geometrySha}:null
}
function approvedCapacity(p,g){
 if(p.scope!==capScope||p.plotId!==g.plot||p.room!==g.room)return null;
 if(p.waitingStationIds.some(id=>{const s=g.stations.get(id);return s?.key!=='waiting'||s.kind!=='visitor'}))return null;
 const cs=p.consultations;
 if(!unique(cs.map(x=>x.patientStationId))||!unique(cs.map(x=>x.providerStationId))||
    !unique(cs.map(x=>x.equipmentId))||!unique(cs.map(x=>x.equipmentReceipt)))return null;
 for(const x of cs){
  const a=g.stations.get(x.patientStationId),b=g.stations.get(x.providerStationId);
  // General outpatient only. An ordinary treatment authority may attest the
  // existing service point, but children's/dental seats and staff feet are
  // not interchangeable. No equipment quantity is derived from furniture.
  if(a?.key!=='service'||a.kind!=='service'||b?.key!=='base-'+x.role||b.kind!=='staff'||
     !b.roles.includes('base:'+x.role)||a.id===b.id)return null;
 }
 return {waitingSeats:p.waitingStationIds.length,consultSlots:cs.length,equipmentSlots:cs.length,consultations:cs,receipt:p.proofId};
}
const headMatches=(a,b)=>a?.epochId===b.epochId&&a?.epochAt===b.epochAt&&a?.worldVersion===b.worldVersion&&a?.worldMs===b.worldMs;
function cityFirm(f,firm){return f?.sector===4&&f.city===(firm-4)/12&&f.open===true&&!f.sealed}
function staffValid(p,proof,f,meta){
 const w=p?.work;
 return living(p)&&key(p.cid)&&same(proof,{cid:p.cid,generation:generation(p)})&&
   proof.role===p.role&&p.firm===meta.firmIndex&&!p.suspended&&Array.isArray(f.staff)&&f.staff.includes(proof.actorId)&&
   w&&w.done===false&&w.offSite===false&&nat(w.last,proof.checkedInAt,meta.worldMs)&&meta.worldMs-w.last<=600000&&
   nat(w.elapsed,0,14399999)&&meta.worldMs-proof.shiftStart<14400000;
}
export function createClinicQueueEvidenceOwner({db,authority,capacityKey,positionKey,readSignedEvidence,
 getVerifiedMap,workplaceSpace,readSceneHead,now=Date.now}={}){
 const enabled=authority===clinicQueueEvidenceAuthority&&verifyKey(capacityKey)&&verifyKey(positionKey)&&
  capacityKey!==positionKey&&typeof db?.prepare==='function'&&typeof db?.batch==='function'&&
  [readSignedEvidence,getVerifiedMap,workplaceSpace,readSceneHead,now].every(x=>typeof x==='function');
 const keysDistinct=enabled?Promise.all([crypto.subtle.exportKey('raw',capacityKey),crypto.subtle.exportKey('raw',positionKey)]).then(([a,b])=>new Uint8Array(a).some((x,i)=>x!==new Uint8Array(b)[i])).catch(()=>false):Promise.resolve(false);
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const one=(sql,...args)=>q(sql,...args).first();
 async function readHead(){
  const w=await one("SELECT version,json_extract(body,'$.now') now,json_extract(body,'$.format') format FROM society_world WHERE singleton=1");
  const e=await one("SELECT request_id,command,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1");
  return w?.format===2&&nat(w.version,1)&&nat(w.now)&&e?.command==='initial-national-world'&&nat(e.world_ms,0,w.now)?{epochId:e.request_id,epochAt:e.world_ms,worldVersion:w.version,worldMs:w.now}:null;
 }
 async function entity(kind,id,version){
  const r=await one('SELECT revision,body FROM society_entities WHERE kind=? AND entity_id=?',kind,String(id));
  const v=parse(r?.body);return v&&nat(r.revision,1,version)?{revision:r.revision,data:v}:null;
 }
 async function canonical(uid,firm){
  if(!key(uid)||!primary(firm))return null;
  const head=await readHead();if(!head)return null;
  const actor=await entity('people',uid,head.worldVersion),hospital=await entity('firms',firm,head.worldVersion);
  if(!actor||!hospital||!living(actor.data)||!key(actor.data.cid)||!nat(generation(actor.data),1)||!cityFirm(hospital.data,firm))return null;
  return {...head,firmIndex:firm,actorId:uid,cid:actor.data.cid,generation:generation(actor.data),actor,hospital};
 }
 function sceneMatches(scene,head,wall){return headMatches(scene,head)&&scene.scope==='authoritative-clinic-scene-head-v1'&&
  nat(scene.sceneRevision,1)&&key(scene.ownerLeaseId)&&scene.ownerLeaseHeld===true&&nat(scene.leaseUntilRealMs,wall+1,wall+10000)}
 async function linkedCare(ctx,c){
  if(!['cancel','complete'].includes(ctx.operation)||!nat(ctx.ticket,1))return null;
  const t=await one('SELECT * FROM clinic_queue_tickets WHERE firm=? AND ticket=?',c.firmIndex,ctx.ticket);
  if(!t||!key(t.care_request)||!['called','expired'].includes(t.status))return null;
  if(ctx.operation==='cancel'&&(t.actor!==c.actorId||!same(t,c)))return null;
  if(ctx.operation==='complete'&&(t.provider_actor!==c.actorId||t.provider_cid!==c.cid||t.provider_generation!==c.generation))return null;
  const r=await one('SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?',t.actor,t.care_request);
  const l=await one('SELECT * FROM clinic_queue_care_links WHERE firm=? AND ticket=?',c.firmIndex,t.ticket);
  const base={scope:'official-clinic-queue-care-v1',formal:true,firmIndex:c.firmIndex,worldVersion:c.worldVersion,worldMs:c.worldMs,
   ticket:t.ticket,requestId:t.care_request,actorId:t.actor,cid:t.cid,generation:t.generation,
   providerCid:t.provider_cid,providerGeneration:t.provider_generation,providerRole:t.provider_role};
  if(!r&&!l)return ctx.operation==='cancel'?{...base,committed:false}:null;
  const cmd=parse(r?.command);
  if(!r||!l||r.delta!==-12||!nat(r.version,1,c.worldVersion)||cmd?.type!=='clinic'||cmd.firm!==c.firmIndex||cmd.request!==t.care_request||
     l.actor!==t.actor||!same(l,t)||l.request_id!==t.care_request||l.provider_actor!==t.provider_actor||
     l.provider_cid!==t.provider_cid||l.provider_generation!==t.provider_generation||l.provider_role!==t.provider_role||
     l.world_version!==r.version||l.world_ms!==r.world_ms)return null;
  return {...base,committed:true};
 }
 async function readAuthority(ctx){
  if(!enabled||!await keysDistinct||!ctx||!key(ctx.actorId)||!primary(ctx.firmIndex)||!key(ctx.cid)||!nat(ctx.generation,1)||
     !['register','call','cancel','expire','complete','view','care-lease'].includes(ctx.operation))return null;
  try{
   const c=await canonical(ctx.actorId,ctx.firmIndex);
   if(!c||!same(c,ctx)||c.worldVersion!==ctx.worldVersion||c.worldMs!==ctx.worldMs)return null;
   const readCtx={actorId:c.actorId,cid:c.cid,generation:c.generation,firmIndex:c.firmIndex,epochId:c.epochId,epochAt:c.epochAt,worldVersion:c.worldVersion,worldMs:c.worldMs};
   const scene=await readSceneHead(readCtx);
   if(!sceneMatches(scene,c,now()))return null;
   const map=await getVerifiedMap(readCtx);
   if(!headMatches(map,c)||!map.map)return null;
   const space=workplaceSpace(map.map,'district-'+c.hospital.data.city+'-4',1),g=await geometry(space,c.firmIndex);
   if(!g)return null;
   const expected={...c,geometrySha:g.geometrySha};
   const bundle=await readSignedEvidence(Object.freeze({actorId:c.actorId,cid:c.cid,generation:c.generation,
    firmIndex:c.firmIndex,epochId:c.epochId,epochAt:c.epochAt,worldVersion:c.worldVersion,worldMs:c.worldMs,
    sceneRevision:scene.sceneRevision,sceneLeaseId:scene.ownerLeaseId,geometrySha:g.geometrySha,operation:ctx.operation,ticket:ctx.ticket,
    staff:(c.hospital.data.staff??[]).filter(key).slice(0,64)}));
   if(!bundle||!Array.isArray(bundle.positions)||bundle.positions.length>64)return null;
   const wall=now(),capSigned=await validSigned(bundle.capacity,capacityKey,expected,wall);
   const capacity=capSigned&&approvedCapacity(capSigned,g);
   if(!capacity)return null;
   let patient=null;const duty=[],seen=new Set(),roleSeen=new Set(),proofs=new Set();
   for(const envelope of bundle.positions){
    const p=await validSigned(envelope,positionKey,expected,wall);
    if(!p||p.scope!==posScope||p.room!==g.room||p.sceneRevision!==scene.sceneRevision||p.sceneLeaseId!==scene.ownerLeaseId||proofs.has(p.proofId))return null;
    proofs.add(p.proofId);const station=g.stations.get(p.stationId);
    if(!station||p.position[0]!==station.position[0]||p.position[1]!==station.position[1]||p.employerRevision!==c.hospital.revision)return null;
    if(p.kind==='patient'){
     if(patient||p.actorId!==c.actorId||!same(p,c)||p.actorRevision!==c.actor.revision||station.key!=='service'||station.kind!=='service')return null;
     patient=p;
    }else{
     const a=await entity('people',p.actorId,c.worldVersion);
     if(!a||p.actorRevision!==a.revision||!staffValid(a.data,p,c.hospital.data,c)||station.key!=='base-'+p.role||station.kind!=='staff'||
        !station.roles.includes('base:'+p.role)||seen.has(p.cid)||roleSeen.has(p.role))return null;
     seen.add(p.cid);roleSeen.add(p.role);
     // A checked-in provider at a legitimate workstation still needs an
     // actually confirmed consultation/equipment allocation to count.
     if(capacity.consultations.some(x=>x.providerStationId===station.id&&x.role===p.role))
      duty.push({scope:'official-clinic-duty-v1',formal:true,kind:'player',actorId:p.actorId,cid:p.cid,generation:p.generation,
       role:p.role,firmIndex:c.firmIndex,worldMs:c.worldMs,checkedIn:true});
    }
   }
   const care=await linkedCare(ctx,c),end=await readSceneHead(readCtx),latest=await readHead(),endWall=now();
   if(!sceneMatches(end,c,endWall)||end.sceneRevision!==scene.sceneRevision||end.ownerLeaseId!==scene.ownerLeaseId||end.leaseUntilRealMs!==scene.leaseUntilRealMs||!headMatches(latest,c)||!nat(endWall,wall)||
      endWall>=capSigned.expiresRealMs||bundle.positions.some(x=>endWall>=x.payload.expiresRealMs))return null;
   return {scope:'formal-clinic-queue-owner-v1',formal:true,ownerEvidence:'signed-clinic-evidence-v1',
    checkedRealMs:endWall,validUntilRealMs:Math.min(scene.leaseUntilRealMs,capSigned.expiresRealMs,...bundle.positions.map(x=>x.payload.expiresRealMs)),
    firmIndex:c.firmIndex,worldVersion:c.worldVersion,worldMs:c.worldMs,
    capacity:{scope:'official-clinic-capacity-v1',formal:true,firmIndex:c.firmIndex,worldVersion:c.worldVersion,worldMs:c.worldMs,
     plotId:g.plot,capacityReceipt:capacity.receipt,waitingSeats:capacity.waitingSeats,consultSlots:capacity.consultSlots,equipmentSlots:capacity.equipmentSlots},
    arrival:patient?{scope:'official-clinic-arrival-v1',formal:true,cid:c.cid,generation:c.generation,firmIndex:c.firmIndex,worldMs:c.worldMs,arrivedAt:c.worldMs,atCounter:true}:null,
    patientSpot:patient?{room:patient.room,x:patient.position[0],y:patient.position[1]}:null,duty,care};
  }catch{return null}
 }
 const queue=createFormalClinicQueue({db,readAuthority:enabled?readAuthority:undefined});
 // Internal adapter for the original formal clinic service. The existing
 // service handler supplies recover/atHospital and its same D1 transaction.
 // The returned lease is never a public response or a second care handler.
 async function prepareCare(uid,firm,ticket,{recover,atHospital}={}){
  if(!enabled||typeof recover!=='function'||typeof atHospital!=='function')return fail('clinic-owner-unavailable');
  try{
  const lease=await queue.careLease(uid,firm,ticket);if(!lease.ok)return lease;
  const c=await canonical(uid,firm);
  if(!c||c.worldVersion!==lease.worldVersion||c.worldMs!==lease.worldMs)return fail('world-snapshot-changed');
  const proof=await readAuthority({actorId:uid,cid:c.cid,generation:c.generation,firmIndex:firm,
   worldVersion:c.worldVersion,worldMs:c.worldMs,operation:'care-lease',ticket});
  const expected=lease.expectedProvider;
  const provider=proof?.duty.find(p=>p.actorId===expected.actorId&&same(p,expected)&&p.role===expected.role);
  if(!proof?.arrival||!proof.patientSpot||!provider)return fail('clinic-evidence-changed');
  const stillFresh=()=>{const wall=now();return nat(wall,proof.checkedRealMs,proof.validUntilRealMs-1)};
  if(!stillFresh())return fail('clinic-evidence-expired');
  // This fence uses the DB's real wall clock. It must be evaluated inside
  // the existing canonical receipt batch, not at a client/preflight.
  const fenced={...lease,fence:{sql:"("+lease.fence.sql+") AND CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) BETWEEN ? AND ?",
   bind:[...lease.fence.bind,proof.checkedRealMs-2,proof.validUntilRealMs-1]}};
  return {ok:true,lease:fenced,options:{recover,atHospital,serverSpot:proof.patientSpot,requirePresence:true,requireArrival:true,requireProvider:true,
   readArrival:q=>stillFresh()&&q?.cid===c.cid&&q.generation===c.generation&&q.firmIndex===firm&&q.worldMs===c.worldMs?proof.arrival:null,
   readProvider:q=>stillFresh()&&q?.firmIndex===firm&&q.worldMs===c.worldMs?provider:null}};
  }catch{return fail('clinic-owner-unavailable')}
 }
 return {queue,readAuthority,prepareCare};
}
