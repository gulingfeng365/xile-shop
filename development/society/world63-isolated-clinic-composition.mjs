// #1086 isolated-only composition. Never mount this in a production Worker.
// Actual per-person interior leases remain formalMutationEligible:false.
import {createClinicQueueEvidenceOwner,clinicQueueEvidenceAuthority,clinicGeometryReference,encodeClinicOwnerEvidence} from './world63-clinic-queue-evidence-owner.mjs';
import {createClinicResourceSigner,clinicResourceSignerAuthority} from './world63-clinic-resource-signer.mjs';
export const isolatedClinicAuthority=Symbol('isolated clinic integration fixture');
const MARK='isolated-formal-interior-owner-v1', CLINIC='isolated-clinic-composition-v1';
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>['epochId','epochAt','worldVersion','worldMs','plotId','room','topologyHash','staticMapRevision'].every(k=>a[k]===b[k]);
// Strict fixture-local resource custody contract; no production migrations.
export const isolatedClinicResourceDDL=`
CREATE TABLE isolated_clinic_resource_head(firm INTEGER PRIMARY KEY,world_version INTEGER NOT NULL,registry_revision INTEGER NOT NULL,receipt TEXT NOT NULL,lease_id TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE isolated_clinic_resource_item(firm INTEGER NOT NULL,resource TEXT PRIMARY KEY,receipt TEXT NOT NULL UNIQUE,kind TEXT NOT NULL,station TEXT NOT NULL,provider_station TEXT,role INTEGER,actor TEXT,operational INTEGER NOT NULL CHECK(operational IN(0,1)),occupied INTEGER NOT NULL CHECK(occupied IN(0,1)),reserved INTEGER NOT NULL CHECK(reserved IN(0,1)));
CREATE TABLE isolated_clinic_attendance(actor TEXT PRIMARY KEY,cid TEXT NOT NULL,generation INTEGER NOT NULL,firm INTEGER NOT NULL,role INTEGER NOT NULL,actor_revision INTEGER NOT NULL,shift_start INTEGER NOT NULL,checked_in INTEGER NOT NULL,receipt TEXT NOT NULL UNIQUE);
`;
export async function createIsolatedClinicComposition({authority,env,db,interiorOwner,patientRequest,providerRequest,getVerifiedMap,workplaceSpace,capacityKeys,positionKeys}={}){
 if(authority!==isolatedClinicAuthority||env?.WORLD63_FORMAL_INTERIOR_FIXTURE!==MARK||env?.WORLD63_ISOLATED_CLINIC_FIXTURE!==CLINIC||
    env?.XILE_DB!==db||!interiorOwner||!capacityKeys||!positionKeys)return null;
 const one=(q,...v)=>db.prepare(q).bind(...v).first(),all=async(q,...v)=>(await db.prepare(q).bind(...v).all()).results;
 let active=null;
 const sign=async(p,k)=>({payload:p,signature:b64(await crypto.subtle.sign('Ed25519',k,encodeClinicOwnerEvidence(p)))});
 async function refresh(){
  const p=await interiorOwner.readOwnEvidence(patientRequest,env),d=await interiorOwner.readOwnEvidence(providerRequest,env);
  if(!p||!d||!same(p,d)||p.scope!==MARK||d.scope!==MARK||p.formalMutationEligible!==false||d.formalMutationEligible!==false||
    p.subjectKey===d.subjectKey||p.cid===d.cid||p.stationId!==p.room+'/service'||d.stationId!==d.room+'/base-0'||
    !await interiorOwner.verifyIsolatedEvidence(p,env)||!await interiorOwner.verifyIsolatedEvidence(d,env))return null;
  const firm=12*Number(p.plotId.split('-')[1])+4;
  if(p.plotId!=='district-'+((firm-4)/12)+'-4')return null;
  const until=Math.min(p.leaseUntilRealMs,d.leaseUntilRealMs),id='isolated-pair:'+await sha([p.ownerLeaseId,d.ownerLeaseId,p.receiptId,d.receiptId]);
  if(until<=Date.now())return null;
  const map=await getVerifiedMap(p),space=workplaceSpace(map.map,p.plotId,1),geo=await clinicGeometryReference(space,firm);
  if(!geo)return null;
  return {p,d,firm,until,id,geo,revision:Math.max(p.sceneRevision,d.sceneRevision)};
 }
 const stamp=a=>({epochId:a.p.epochId,epochAt:a.p.epochAt,worldVersion:a.p.worldVersion,worldMs:a.p.worldMs,firmIndex:a.firm,geometrySha:a.geo.geometrySha});
 async function scene(){
  const a=await refresh();if(!a||!active||a.id!==active.id||a.until!==active.until)return null;
  return {...stamp(a),scope:'authoritative-clinic-scene-head-v1',ownerLeaseId:a.id,ownerLeaseHeld:true,leaseUntilRealMs:a.until,sceneRevision:a.revision};
 }
 async function snapshot(ctx){
  if(!active||ctx.worldVersion!==active.p.worldVersion)return null;
  const h=await one('SELECT * FROM isolated_clinic_resource_head WHERE firm=? AND world_version=?',ctx.firmIndex,ctx.worldVersion);
  if(!h||h.expires<=Date.now()||h.expires>active.until)return null;
  const rows=await all('SELECT * FROM isolated_clinic_resource_item WHERE firm=? ORDER BY resource',ctx.firmIndex);
  const item=r=>({resourceId:r.resource,receiptId:r.receipt,operational:r.operational===1,occupied:r.occupied===1,reserved:r.reserved===1});
  return {...stamp(active),scope:'formal-clinic-resource-registry-snapshot-v1',formal:true,registryReceipt:h.receipt,resourceLeaseId:h.lease_id,leaseHeld:true,revision:h.registry_revision,
    issuedRealMs:h.expires-5000,expiresRealMs:h.expires,waiting:rows.filter(r=>r.kind==='ordinary-waiting-seat').map(r=>({...item(r),stationId:r.station})),
    consultations:rows.filter(r=>r.kind==='ordinary-consultation-equipment').map(r=>({...item(r),patientStationId:r.station,providerStationId:r.provider_station,role:r.role,actorId:r.actor}))};
 }
 async function resourceReceipt(ctx){
  const h=await snapshot(ctx),r=await one('SELECT * FROM isolated_clinic_resource_item WHERE firm=? AND resource=? AND receipt=? AND kind=? AND station=?',ctx.firmIndex,ctx.resourceId,ctx.receiptId,ctx.kind,ctx.stationId);
  if(!h||!r||h.resourceLeaseId!==ctx.resourceLeaseId)return null;
  return {...stamp(active),scope:'formal-clinic-resource-receipt-v1',formal:true,receiptId:r.receipt,resourceId:r.resource,kind:r.kind,stationId:r.station,
    resourceLeaseId:h.resourceLeaseId,registryRevision:h.revision,operational:r.operational===1,occupied:r.occupied===1,reserved:r.reserved===1,issuedRealMs:h.issuedRealMs,expiresRealMs:h.expiresRealMs};
 }
 async function pos(a,provider){
  if(!await interiorOwner.verifyIsolatedEvidence(provider?a.d:a.p,env))return null;
  const p=provider?a.d:a.p,row=await one("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?",p.subjectKey),firm=await one("SELECT revision FROM society_entities WHERE kind='firms' AND entity_id=?",String(a.firm));
  if(!row||!firm)return null;
  let attendance=null;
  if(provider){attendance=await one('SELECT * FROM isolated_clinic_attendance WHERE actor=? AND cid=? AND generation=? AND firm=? AND actor_revision=?',p.subjectKey,p.cid,p.generation,a.firm,row.revision);if(!attendance||attendance.role!==0)return null}
  const at=Date.now();if(at>=a.until)return null;
  return sign({...stamp(a),scope:'world63-clinic-position-signed-v1',source:provider?'authoritative-duty-scene':'authoritative-scene',formal:true,
    issuedRealMs:at,expiresRealMs:a.until,proofId:p.receiptId,kind:provider?'provider':'patient',actorId:p.subjectKey,cid:p.cid,generation:p.generation,actorRevision:row.revision,employerRevision:firm.revision,
    sceneRevision:a.revision,sceneLeaseId:a.id,room:p.room,stationId:p.stationId,position:[...p.position],role:provider?0:null,
    shiftStart:attendance?.shift_start??null,checkedInAt:attendance?.checked_in??null,attendanceReceipt:attendance?.receipt??null},positionKeys.privateKey);
 }
 const signer=createClinicResourceSigner({authority:clinicResourceSignerAuthority,db,capacitySigningKey:capacityKeys.privateKey,positionVerifyKey:positionKeys.publicKey,getVerifiedMap,workplaceSpace,
    readResourceSnapshot:snapshot,readResourceReceipt:resourceReceipt,readDutyEvidence:async()=>active?pos(active,true):null});
 const owner=createClinicQueueEvidenceOwner({db,authority:clinicQueueEvidenceAuthority,capacityKey:capacityKeys.publicKey,positionKey:positionKeys.publicKey,getVerifiedMap,workplaceSpace,readSceneHead:scene,
   readSignedEvidence:async ctx=>{const a=active;if(!a||ctx.sceneLeaseId!==a.id)return null;const capacity=await signer.readCapacity(ctx),provider=await pos(a,true),patient=ctx.actorId===a.p.subjectKey?await pos(a,false):null;return capacity&&provider?{capacity,positions:[...(patient?[patient]:[]),provider]}:null}});
 // Internal operation serialization: no public route and no returned formal evidence.
 let busy=false;
 async function run(fn){if(busy)return {ok:false,reason:'isolated-busy'};busy=true;try{active=await refresh();if(!active)return {ok:false,reason:'isolated-motion-unverified'};return await fn(active)}finally{active=null;busy=false}}
 return {
  command: (which,cmd)=>run(a=>owner.queue.command(which==='patient'?a.p.subjectKey:which==='provider'?a.d.subjectKey:'',{...cmd,firm:a.firm})),
  prepareCare:(ticket,options)=>run(async a=>{
   const prepared=await owner.prepareCare(a.p.subjectKey,a.firm,ticket,options);
   if(!prepared.ok)return prepared;
   const pf=interiorOwner.makeIsolatedFence(a.p,env),df=interiorOwner.makeIsolatedFence(a.d,env),h=await snapshot({...stamp(a)});
   if(!pf||!df||!h)return {ok:false,reason:'isolated-fence-unavailable'};
   const items=await all('SELECT * FROM isolated_clinic_resource_item WHERE firm=? ORDER BY resource',a.firm);
   const l=prepared.lease,resourceFence="EXISTS(SELECT 1 FROM isolated_clinic_resource_head WHERE firm=? AND world_version=? AND registry_revision=? AND receipt=? AND lease_id=? AND expires>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)) AND (SELECT COUNT(*) FROM isolated_clinic_resource_item WHERE firm=?)=?";
   // Preserve exact actual resource rows (not just the head) in the original
   // receipt CAS; both separate actual motion leases must survive same batch.
   const rowSQL=items.map(()=> "EXISTS(SELECT 1 FROM isolated_clinic_resource_item WHERE firm=? AND resource=? AND receipt=? AND kind=? AND station=? AND provider_station IS ? AND role IS ? AND actor IS ? AND operational=? AND occupied=? AND reserved=?)").join(' AND ');
   const rowBind=items.flatMap(r=>[r.firm,r.resource,r.receipt,r.kind,r.station,r.provider_station,r.role,r.actor,r.operational,r.occupied,r.reserved]);
   const at=await one('SELECT * FROM isolated_clinic_attendance WHERE actor=?',a.d.subjectKey);
   if(!at)return {ok:false,reason:'isolated-attendance-unverified'};
   const dutyFence='EXISTS(SELECT 1 FROM isolated_clinic_attendance WHERE actor=? AND cid=? AND generation=? AND firm=? AND role=? AND actor_revision=? AND shift_start=? AND checked_in=? AND receipt=?)';
   return {...prepared,scope:CLINIC,formalMutationEligible:false,lease:{...l,fence:{sql:[l.fence.sql,pf.sql,df.sql,resourceFence,rowSQL,dutyFence].filter(Boolean).map(x=>'('+x+')').join(' AND '),
    bind:[...l.fence.bind,...pf.bind,...df.bind,a.firm,a.p.worldVersion,h.revision,h.registryReceipt,h.resourceLeaseId,a.firm,items.length,...rowBind,at.actor,at.cid,at.generation,at.firm,at.role,at.actor_revision,at.shift_start,at.checked_in,at.receipt]}}};
  })
 };
}
