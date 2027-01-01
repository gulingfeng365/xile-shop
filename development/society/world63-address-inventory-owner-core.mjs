// Default-disabled private address-only registration owner. No public HTTP
// or signing keys here. Only legitimate external issuer/owner callbacks.
import {addressFramePin,addressFrameMatchesRow,verifyCurrentAddressOnlyGroup} from './world63-address-inventory-current-frame.mjs';
export const addressInventoryOwnerAuthority=Symbol('server-only address registration owner');
export const reviewManifestSha='c1c4e67e047f6046d7b0060ca3ae3f965d0608f35b48ae64f8bad418d8217ee3';
const domain='world63-address-only-inventory-approval-v1',basis='formal-address-registration-only',childDomain='world63-physical-unit-registration-v1';
const mode='owner-approved-address-inventory-v1',H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/;
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const exact=(o,ks)=>!!o&&!Array.isArray(o)&&typeof o==='object'&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(typeof x==='string'?x:canonical(x));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
const unhex=x=>Uint8Array.from(x.match(/../g).map(v=>parseInt(v,16)));
export const addressInventoryScopeBytes=bytes;
const fail=code=>({ok:false,code,registrationWrites:0,assignmentWrites:0});
const fields=['domain','basis','approvalId','issuerKeyId','manifestSha','catalogueProofSha','geometryDigest','packedSha','epochId','epochAt','worldVersion','worldMs','maxHomes','groupCount','issuedAt','expiresAt'];
const childFields=['domain','basis','grantId','decisionReceipt','issuerKeyId','batchApprovalId','epochId','epochAt','worldVersion','issuedAt','expiresAt','homeId','geometrySha','catalogueProofSha'];
const pinFields=['epochId','epochAt','worldVersion','worldMs'];
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
function registrationFailureCategory(error){
 // Bounded labels only. Inspect platform exception locally without copying it
 // to a response or log.
 const m=typeof error==='string'?error:typeof error?.message==='string'?error.message:'';
 return /address_frame_scope_or_geometry_changed/.test(m)?'frame-guard':
 /too many (subrequests|sql|queries|variables)|limit exceeded/i.test(m)?'limit':
 /SQLITE_BUSY|SQLITE_LOCKED|database is (locked|busy|overloaded)|overload/i.test(m)?'busy':
 /string or blob too big|SQLITE_TOOBIG|row size|result size/i.test(m)?'size':
 /D1_TYPE_ERROR|unsupported type|bind.*parameter/i.test(m)?'bind':
 /SQLITE_CONSTRAINT|constraint failed|foreign key|not null/i.test(m)?'constraint':
 /no such (table|column)|SQLITE_SCHEMA/i.test(m)?'schema':
 /CPU time|timed? out|timeout/i.test(m)?'timeout':
 /D1_ERROR|SQLITE_|D1_EXEC_ERROR/i.test(m)?'database':
 error?.name==='TypeError'?'type':error?.name==='ReferenceError'?'reference':'other';
}
const read=(db,q,...a)=>db.prepare(q).bind(...a).first(),all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;
const headSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const readApproval=(db,s)=>read(db,'SELECT * FROM world63_address_inventory_approval_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',s.epochId,s.epochAt,s.approvalId);
const readRevoked=(db,s)=>read(db,'SELECT 1 revoked FROM world63_address_inventory_revocation_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',s.epochId,s.epochAt,s.approvalId);
const readGroup=(db,s,offset)=>read(db,'SELECT * FROM world63_address_inventory_group_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=? AND group_offset=?',s.epochId,s.epochAt,s.approvalId,offset);
const registryFrameColumns='r.*,f.world_version frame_version,f.world_ms frame_ms,f.geometry_digest frame_geometry,f.verified_at frame_verified';
const registryFrameJoin=' LEFT JOIN world63_address_inventory_frame_v1 f ON f.epoch_id=r.epoch_id AND f.epoch_at=r.epoch_at AND f.approval_id=r.batch_approval_id AND f.world_version=r.world_version';
const readRegistry=(db,s,home,frame)=>read(db,frame?'SELECT '+registryFrameColumns+' FROM world63_residential_unit_registration_v1 r'+registryFrameJoin+' WHERE r.epoch_id=? AND r.epoch_at=? AND r.home_id=?':'SELECT * FROM world63_residential_unit_registration_v1 WHERE epoch_id=? AND epoch_at=? AND home_id=?',s.epochId,s.epochAt,home);
const readFrame=(db,s,version)=>read(db,'SELECT * FROM world63_address_inventory_frame_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=? AND world_version=?',s.epochId,s.epochAt,s.approvalId,version);
const currentHead=async(db,s)=>same(await read(db,headSQL),s,pinFields);
const childId=async(s,home)=>sha([s.approvalId,s.manifestSha,home]);
function validScope(s,m,now,currentFrame=false){
 return exact(s,currentFrame?[...fields,'framePolicy']:fields)&&s.domain===(currentFrame?'world63-address-only-inventory-approval-v2':domain)&&(!currentFrame||s.framePolicy==='same-epoch-geometry-monotone-v1')&&s.basis===basis&&K(s.approvalId)&&/^address-inventory-[A-Za-z0-9_.:-]+$/.test(s.approvalId)&&K(s.issuerKeyId)&&
  s.manifestSha===reviewManifestSha&&s.manifestSha===m.manifestSha&&s.catalogueProofSha===m.catalogueSha&&s.geometryDigest===m.geometryDigest&&s.packedSha===m.packedSha&&same(s,m.pin,pinFields)&&
  s.maxHomes===m.clearCandidates&&s.maxHomes===5743&&s.groupCount===m.groups.length&&s.groupCount===90&&N(s.issuedAt)&&N(s.expiresAt)&&s.issuedAt<=now&&now<s.expiresAt&&s.expiresAt-s.issuedAt<=86400000;
}
async function verifySignature(deps,keyId,kind,message,sig){
 if(!K(keyId)||!SIG.test(sig))return false;
 const issuer=await deps.readTrustedIssuer(keyId,kind);
 return issuer?.valid===true&&!!issuer.publicKey&&await crypto.subtle.verify('Ed25519',issuer.publicKey,unhex(sig),message);
}
function scopeMatchesRow(r,s,sig){
 return !!r&&r.epoch_id===s.epochId&&r.epoch_at===s.epochAt&&r.approval_id===s.approvalId&&r.issuer_key_id===s.issuerKeyId&&r.manifest_sha===s.manifestSha&&r.geometry_digest===s.geometryDigest&&r.world_version===s.worldVersion&&r.world_ms===s.worldMs&&r.max_homes===s.maxHomes&&r.group_count===s.groupCount&&r.issued_at===s.issuedAt&&r.expires_at===s.expiresAt&&r.scope_json===canonical(s)&&r.signature_hex===sig;
}
async function existingReceipt(deps,s,row,tuple){
 if(!row)return null;const [homeId,geometrySha,sleep]=tuple,id=await childId(s,homeId);
 if(row.batch_approval_id!==s.approvalId||row.issuer_key_id!==s.issuerKeyId||row.home_id!==homeId||row.geometry_sha!==geometrySha||row.verified_sleeping_places!==sleep||
  (!N(row.world_version)||row.world_version<s.worldVersion)||row.catalogue_proof_sha!==s.catalogueProofSha||row.grant_id!=='address-reg-'+id||row.decision_receipt!=='address-decision-'+id||row.issued_at<s.issuedAt||row.expires_at>s.expiresAt||row.registered_at<row.issued_at||row.registered_at>=row.expires_at)return false;
 if(typeof deps.readFrameWitness==='function'||row.world_version!==s.worldVersion){
  if(typeof deps.readFrameWitness!=='function')return false;
  // The exact immutable frame is joined by epoch/approval/version in
  // the registry SELECT, avoiding a per-receipt query on every later wave.
  if(row.frame_geometry!==s.geometryDigest||row.frame_version!==row.world_version||!N(row.frame_ms)||row.frame_ms<s.worldMs||
   !N(row.frame_verified)||row.frame_verified<s.issuedAt||row.frame_verified>row.issued_at)return false;
 }
 const p={domain:childDomain,basis,grantId:row.grant_id,decisionReceipt:row.decision_receipt,issuerKeyId:row.issuer_key_id,batchApprovalId:row.batch_approval_id,
  epochId:s.epochId,epochAt:s.epochAt,worldVersion:row.world_version,issuedAt:row.issued_at,expiresAt:row.expires_at,homeId,geometrySha,catalogueProofSha:s.catalogueProofSha};
 return await verifySignature(deps,s.issuerKeyId,'register',deps.registrationGrantBytes(p),row.signature_hex)&&row.grant_hash===await sha([p,row.signature_hex]);
}
const tupleFor=r=>[r.homeId,r.geometrySha,r.sleepingPlacesVerified];
const exactTuples=(a,b)=>canonical(a)===canonical(b);
function batchCurrent(current,s,group,pin=s){
 return current?.readOnly===true&&current.scope==='bounded-existing-physical-floor-preflight'&&same(current.pin,pin,pinFields)&&current.geometryDigest===s.geometryDigest&&current.offset===group.offset&&current.stats?.scanned===group.count&&current.registrationOrAssignmentWrites===0&&Array.isArray(current.clearCandidates);
}
export function createAddressInventoryOwner(deps,authority){
 if(authority!==addressInventoryOwnerAuthority||!deps||!['authorizeOwner','readTrustedIssuer','signChildGrant','registrationGrantBytes','createRegistryOwner','readInventoryPreflight','readWorldGeometry','verifyGeometry','verifyGroupReview'].every(k=>typeof deps[k]==='function')||!deps.catalogue?.get)return null;
 const db=deps.db,clock=deps.now??(()=>Date.now()),m=deps.manifest,currentFrame=typeof deps.readFrameWitness==='function';
 async function resolveFrame(s){
  if(!currentFrame)return await currentHead(db,s)?s:null;
  const w=await deps.readFrameWitness(db,s);if(!w||!addressFramePin(s,w)||w.geometryDigest!==s.geometryDigest)return null;
  return w.latestVersion!=null&&(w.worldVersion<w.latestVersion||w.worldMs<w.latestMs||w.worldVersion===w.latestVersion&&w.worldMs!==w.latestMs)?null:w;
 }
 async function verifyReview(s,offset,p,frame){
  return currentFrame?verifyCurrentAddressOnlyGroup(m,offset,p,addressFramePin(s,frame)):deps.verifyGroupReview(m,offset,p);
 }
 async function saveFrame(s,w,onPhase,onInsertFailure){
  if(!currentFrame)return true;
  const t=clock();
  onPhase('save-frame-read-before');
  const prior=await readFrame(db,s,w.worldVersion);
  if(prior)return addressFrameMatchesRow(w,prior,s);
  onPhase('save-frame-insert');
  try{
   const result=await db.prepare('INSERT INTO world63_address_inventory_frame_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(s.epochId,s.epochAt,s.approvalId,w.worldVersion,w.worldMs,s.geometryDigest,w.worksType,w.works,w.developmentType,w.development,w.fronts,t).run();
   // Some adapters resolve a failed write instead of throwing. Never
   // copy a provider-supplied message to the owner response.
   if(result?.success===false){
    const category=registrationFailureCategory(result.error);
    onInsertFailure(category==='other'?'database':category);
   }
  }catch(e){onInsertFailure(registrationFailureCategory(e))}
  // Preserve exactly the original independent readback requirement, including
  // concurrent authentic frame INSERT recovery. Failure is never success.
  onPhase('save-frame-read-after');
  const saved=await readFrame(db,s,w.worldVersion);
  return addressFrameMatchesRow(w,saved,s);
 }
 async function gate(env,context){
  if(env?.WORLD63_ADDRESS_ONLY_MODE!==mode||env.XILE_DB!==db||(await deps.authorizeOwner(env,context))!==true)return false;
  if(!m||m.manifestSha!==reviewManifestSha||m.domain!==childDomain||m.basis!==basis||m.approvalPresent!==false||m.grantReady!==0||m.registrationWrites!==0||m.assignmentWrites!==0||m.catalogueSha!==deps.catalogue.proofSha||m.clearCandidates!==5743||m.groups?.length!==90)return false;
  const {manifestSha,...body}=m;
  return await sha(body)===manifestSha;
 }
 async function verifiedStored(s){
  const r=await readApproval(db,s);if(!r||!validScope(s,m,clock(),currentFrame)||!scopeMatchesRow(r,s,r.signature_hex)||r.scope_hash!==await sha([s,r.signature_hex])||
   !await verifySignature(deps,s.issuerKeyId,'address-inventory-scope',bytes(s),r.signature_hex)||await readRevoked(db,s))return null;
  return r;
 }
 async function activeFence(s,scopeHash,frame=s){
  const t=clock();
  if(!validScope(s,m,t,currentFrame))return false;
  // Signature and manifest were verified once for this immutable scope. A
  // single current durable fence detects revocation/head change on each child;
  // the INSERT trigger repeats these guards atomically.
  if(currentFrame){
   const q=await read(db,`SELECT 1 ok FROM world63_address_inventory_approval_v1 a
   JOIN world63_address_inventory_frame_v1 f USING(epoch_id,epoch_at,approval_id)
   JOIN world63_address_inventory_current_geometry_v1 h ON h.version=f.world_version AND h.processedMs=f.world_ms AND h.epochId=f.epoch_id AND h.epochAt=f.epoch_at
   WHERE a.epoch_id=? AND a.epoch_at=? AND a.approval_id=? AND a.scope_hash=? AND f.world_version=? AND f.world_ms=? AND f.geometry_digest=a.geometry_digest
   AND h.worksType IS f.works_type AND h.works IS f.works_json AND h.developmentType IS f.development_type AND h.development IS f.development_json AND h.fronts IS f.fronts_json
   AND ?>=a.issued_at AND ?<a.expires_at AND NOT EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 r WHERE r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.approval_id=a.approval_id)`,
   s.epochId,s.epochAt,s.approvalId,scopeHash,frame.worldVersion,frame.worldMs,t,t);
   return q?.ok===1;
  }
  const r=await read(db,`WITH head AS (${headSQL}) SELECT 1 ok FROM world63_address_inventory_approval_v1 a,head h
   WHERE a.epoch_id=? AND a.epoch_at=? AND a.approval_id=? AND a.scope_hash=?
   AND h.epochId=a.epoch_id AND h.epochAt=a.epoch_at AND h.worldVersion=a.world_version AND h.worldMs=a.world_ms
   AND ? >=a.issued_at AND ?<a.expires_at
   AND NOT EXISTS(SELECT 1 FROM world63_address_inventory_revocation_v1 r WHERE r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.approval_id=a.approval_id)`,
   s.epochId,s.epochAt,s.approvalId,scopeHash,t,t);
  return r?.ok===1;
 }
 async function activate(env,context,{scope:s,signature}={}){
  try{
   if(!await gate(env,context)||!validScope(s,m,clock(),currentFrame)||!await verifySignature(deps,s.issuerKeyId,'address-inventory-scope',bytes(s),signature))return fail('owner-or-scope-unverified');
   const prior=await readApproval(db,s),scopeHash=await sha([s,signature]);
   if(prior)return scopeMatchesRow(prior,s,signature)&&prior.scope_hash===scopeHash&&!await readRevoked(db,s)?{ok:true,replayed:true,approvalWrites:0,registrationWrites:0,assignmentWrites:0}:fail('scope-conflict-or-revoked');
   const frame=await resolveFrame(s);if(!frame)return fail('world-pin-or-geometry-changed');
   const pin=currentFrame?addressFramePin(s,frame):m.pin,g=m.groups[0],p=await deps.readInventoryPreflight(env,{pin,offset:0,limit:g.count});
   if(!await verifyReview(s,0,p,frame))return fail('first-group-preflight-changed');
   const t=clock(),end=await resolveFrame(s);if(!validScope(s,m,t,currentFrame)||!end||!same(end,frame,pinFields)||currentFrame&&end.geometryDigest!==frame.geometryDigest)return fail('scope-or-world-changed');
   try{await db.prepare('INSERT INTO world63_address_inventory_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(s.epochId,s.epochAt,s.approvalId,s.issuerKeyId,s.manifestSha,s.geometryDigest,s.worldVersion,s.worldMs,s.maxHomes,s.groupCount,s.issuedAt,s.expiresAt,t,canonical(s),signature,scopeHash).run()}catch{}
   const saved=await readApproval(db,s);
   return scopeMatchesRow(saved,s,signature)&&saved.scope_hash===scopeHash?{ok:true,approvalWrites:1,registrationWrites:0,assignmentWrites:0,scopeHomes:s.maxHomes,groups:s.groupCount}:fail('approval-cas-conflict');
  }catch{return fail('scope-unavailable')}
 }
 async function registerGroup(env,context,{scope:s,offset,maxChildren=64}={}){
  let added=0,priorCount=0,phase='gate',insertFailure=null;
  const setPhase=x=>{phase=x},recordInsertFailure=x=>{insertFailure=x};
  const frameFailure=()=>insertFailure?'registration-unavailable-save-frame-insert-'+insertFailure:'scope-or-world-changed';
  const stop=code=>({...fail(code),registrationWrites:added,previouslyRegistered:priorCount,partial:added>0});
  try{
   if(!await gate(env,context)||!N(offset)||offset%64!==0||!N(maxChildren)||maxChildren<1||maxChildren>64)return stop('owner-or-active-scope-unverified');
   phase='stored-scope';const active=await verifiedStored(s);if(!active)return stop('owner-or-active-scope-unverified');
   const group=m.groups.find(g=>g.offset===offset);if(!group||group.count>64||group.candidateCount<1||group.candidateCount>64)return stop('group-outside-scope');
   phase='frame-witness';const frame=await resolveFrame(s);if(!frame)return stop('world-pin-or-geometry-changed');
   const pin=currentFrame?addressFramePin(s,frame):m.pin;
   phase='read-group';let journal=await readGroup(db,s,offset),tuples,frameSaved=false;
   phase='read-preflight';const current=await deps.readInventoryPreflight(env,{pin,offset,limit:group.count});
   if(!batchCurrent(current,s,group,pin))return stop('current-group-unverified');
   if(!journal){
    phase='verify-review';if(!await verifyReview(s,offset,current,frame))return stop('group-digest-or-rights-changed');
    tuples=current.clearCandidates.map(tupleFor);const planHash=await sha([s.manifestSha,offset,tuples]);
    phase='save-frame';if(!await saveFrame(s,frame,setPhase,recordInsertFailure))return stop(frameFailure());
    phase='save-frame-active-fence';if(!await activeFence(s,active.scope_hash,frame))return stop('scope-or-world-changed');frameSaved=true;
    phase='write-group';try{await db.prepare('INSERT INTO world63_address_inventory_group_v1 VALUES(?,?,?,?,?,?,?,?,?)').bind(s.epochId,s.epochAt,s.approvalId,offset,group.candidateDigest,tuples.length,canonical(tuples),planHash,clock()).run()}catch{}
    journal=await readGroup(db,s,offset);
    if(!journal||journal.plan_hash!==planHash||journal.entries_json!==canonical(tuples))return stop('group-plan-cas-conflict');
   }
   phase='verify-journal';tuples=JSON.parse(journal.entries_json);
   if(!Array.isArray(tuples)||journal.group_digest!==group.candidateDigest||journal.candidate_count!==group.candidateCount||tuples.length!==group.candidateCount||
    await sha(tuples)!==group.candidateDigest||journal.plan_hash!==await sha([s.manifestSha,offset,tuples]))return stop('journal-unverified');
   const pending=[];
   phase='prior-receipts';const priorRows=await all(db,currentFrame?'SELECT '+registryFrameColumns+' FROM world63_residential_unit_registration_v1 r'+registryFrameJoin+' WHERE r.epoch_id=? AND r.epoch_at=? AND r.home_id IN (SELECT value FROM json_each(?))':"SELECT * FROM world63_residential_unit_registration_v1 WHERE epoch_id=? AND epoch_at=? AND home_id IN (SELECT value FROM json_each(?))",s.epochId,s.epochAt,JSON.stringify(tuples.map(t=>t[0])));
   const priorByHome=new Map(priorRows.map(r=>[r.home_id,r]));
   for(const tuple of tuples){
    const r=priorByHome.get(tuple[0]);if(r&&r.world_version>pin.worldVersion)return stop('historical-frame-ahead');const checked=await existingReceipt(deps,s,r,tuple);
    if(checked===false)return stop('existing-registration-conflict');
    if(checked===true)priorCount++;else pending.push(tuple);
   }
   if(!exactTuples(current.clearCandidates.map(tupleFor),pending)||current.clearCandidates.some(r=>r.approved!==false||r.legalVacancy!==null))return stop('pending-rights-changed');
   if(!pending.length)return {ok:true,replayed:true,registrationWrites:0,assignmentWrites:0,previouslyRegistered:priorCount,remaining:0};
   phase='read-geometry';const top=await deps.readWorldGeometry(env,pin);
   if(!top||!same(top,pin,pinFields)||top.geometryDigest!==s.geometryDigest)return stop('geometry-or-world-changed');
   phase='verify-geometry';const geometry=new Map(),wave=pending.slice(0,maxChildren);
   for(const [homeId,gsha,sleep] of wave){
    const row=await deps.catalogue.get(homeId);
    if(!row||row.geometrySha!==gsha)return stop('catalogue-changed');
    const live=await deps.verifyGeometry(top.map,row,pin);
    if(!live?.verified||live.homeId!==homeId||live.geometrySha!==gsha||live.sleepingPlacesVerified!==sleep||live.worldVersion!==pin.worldVersion||live.epochId!==s.epochId||live.epochAt!==s.epochAt||live.currentlyResidential!==true||live.safeDoorAndStairs!==true)return stop('geometry-unverified');
    geometry.set(homeId,live);
   }
   phase='fence-before-child';if(!frameSaved&&!await saveFrame(s,frame,setPhase,recordInsertFailure))return stop(frameFailure());
   phase='save-frame-active-fence';if(!await activeFence(s,active.scope_hash,frame))return stop('scope-or-world-changed');
   let authorized=null;
   phase='registry-owner';const registry=deps.createRegistryOwner({
    db,catalogue:deps.catalogue,now:clock,
    quotaOwner:{prepareQuotaUse:()=>null},readAdmittedGenerated:async()=>null,
    readTrustedIssuer:(key,kind)=>key===s.issuerKeyId&&kind==='register'?deps.readTrustedIssuer(key,kind):null,
    readLiveGeometry:async q=>q.epochId===s.epochId&&q.epochAt===s.epochAt&&q.worldVersion===pin.worldVersion?geometry.get(q.homeId)??null:null,
    readLegalDecision:async (p,kind)=>{
     if(kind!=='register'||!authorized||canonical(p)!==canonical(authorized)||!await activeFence(s,active.scope_hash,frame))return null;
     return {valid:true,decisionReceipt:p.decisionReceipt,homeId:p.homeId,basis:p.basis,worldVersion:p.worldVersion};
    }
   });
   for(const tuple of wave){
    const [homeId,gsha]=tuple;
    // New signer itself fences frame+group; original registry legal-decision
    // callback and SQL trigger fence again before writing. Keep old flow's
    // pre-sign fence when the fixed-frame signer is used.
    if(!currentFrame&&!await activeFence(s,active.scope_hash,frame))return stop('scope-or-world-changed');
    phase='child-read-existing';const existing=await existingReceipt(deps,s,await readRegistry(db,s,homeId,currentFrame),tuple);
    if(existing===false)return stop('existing-registration-conflict');if(existing===true){priorCount++;continue;}
    const id=await childId(s,homeId),issuedAt=clock(),expiresAt=Math.min(s.expiresAt,issuedAt+3600000);
    if(issuedAt<s.issuedAt||expiresAt<=issuedAt)return stop('scope-expired');
    const child={domain:childDomain,basis,grantId:'address-reg-'+id,decisionReceipt:'address-decision-'+id,issuerKeyId:s.issuerKeyId,batchApprovalId:s.approvalId,epochId:s.epochId,epochAt:s.epochAt,worldVersion:pin.worldVersion,issuedAt,expiresAt,homeId,geometrySha:gsha,catalogueProofSha:s.catalogueProofSha};
    phase='child-sign';const childBefore=canonical(child);const signed=await deps.signChildGrant(Object.freeze({...s}),Object.freeze({...child}),Object.freeze({...pin}));const signature=signed?.signature??signed;
    if(canonical(child)!==childBefore||!exact(child,childFields)||!await verifySignature(deps,s.issuerKeyId,'register',deps.registrationGrantBytes(child),signature))return stop('child-signature-unverified');
    authorized=child;
    phase='child-register';const result=await registry.register({grant:child,signature},deps.registryAuthority);
    authorized=null;
    phase='child-readback';const saved=await existingReceipt(deps,s,await readRegistry(db,s,homeId,currentFrame),tuple);
    if(saved!==true)return stop(result?.code??'registration-result-unverified');
    if(result?.writes===1)added++;else priorCount++;
   }
   return {ok:true,registrationWrites:added,assignmentWrites:0,previouslyRegistered:priorCount,remaining:pending.length-wave.length,continuation:pending.length>wave.length,offset};
  }catch(error){
   // Only fixed stage/class identifiers reach the existing protected owner API.
   // Never return raw exception, SQL, database data, actor, grant or signature.
   const category=registrationFailureCategory(error);
   return stop('registration-unavailable-'+phase+'-'+category+(phase==='save-frame-read-after'&&insertFailure?'-after-insert-'+insertFailure:''));
  }
 }
 async function revoke(env,context,{scope:s,grant,signature}={}){
  try{
   if(!await gate(env,context)||!await verifiedStored(s)||!exact(grant,['domain','epochId','epochAt','approvalId','issuerKeyId','revokedAt','reason'])||
    grant.domain!=='world63-address-inventory-revocation-v1'||!same(grant,s,['epochId','epochAt','approvalId','issuerKeyId'])||!N(grant.revokedAt)||grant.revokedAt>clock()||!K(grant.reason)||
    !await verifySignature(deps,s.issuerKeyId,'address-inventory-revoke',bytes(grant),signature))return fail('revocation-unverified');
   try{await db.prepare('INSERT INTO world63_address_inventory_revocation_v1 VALUES(?,?,?,?,?,?,?)').bind(s.epochId,s.epochAt,s.approvalId,s.issuerKeyId,grant.revokedAt,canonical(grant),signature).run()}catch{}
   const r=await readRevoked(db,s);return r?{ok:true,revoked:true,existingRegistrationsPreserved:true,registrationWrites:0,assignmentWrites:0}:fail('revocation-unavailable');
  }catch{return fail('revocation-unavailable')}
 }
 return Object.freeze({activate,registerGroup,revoke});
}
