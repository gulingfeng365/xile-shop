// Server-only candidate, no route, no production migration or public write access.
// Registration is a stable physical unit, not title, allocation, market listing.
// A family assignment requires separate signed lawful public-occupancy evidence.
import {formalPopDurableAuthority as P,readFormalPopMember,formalPopEventProofDescriptor} from './world63-pop-formal-durable.mjs';
import {urbanQuotaAuthority,urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
export const residentialRegistrationAuthority=Symbol('verified residential domain owner, no HTTP authority');
const hex=/^[0-9a-f]{64}$/,sig=/^[0-9a-f]{128}$/,N=n=>Number.isSafeInteger(n)&&n>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(typeof x==='string'?x:canonical(x)),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
const unhex=x=>Uint8Array.from(x.match(/../g).map(h=>parseInt(h,16)));
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const fail=code=>({ok:false,code,writes:0}),get=(db,q,...a)=>db.prepare(q).bind(...a).first(),all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results;
const readUnit=(db,p)=>get(db,'SELECT * FROM world63_residential_unit_registration_v1 WHERE epoch_id=? AND epoch_at=? AND home_id=?',p.epochId,p.epochAt,p.homeId);
const readAssignment=(db,p)=>get(db,'SELECT * FROM world63_residential_family_assignment_v1 WHERE epoch_id=? AND epoch_at=? AND assignment_id=?',p.epochId,p.epochAt,p.assignmentId);
const scopeKeys=['domain','grantId','decisionReceipt','issuerKeyId','batchApprovalId','epochId','epochAt','worldVersion','issuedAt','expiresAt','homeId','geometrySha','catalogueProofSha'];
const regKeys=[...scopeKeys,'basis'],assignKeys=[...scopeKeys,'basis','assignmentId','householdId','memberDigest','publicAvailabilityReceipt','worldMs','settlementClass','cohort','quotaPlanSha','householdSize','district'];
export const residentialGeometryProofSha='5feb0d523d20f50414f9137eacd07460efa5a23f9b994fa8260e771e53eba1e4';
export async function openVerifiedResidentialGeometryCatalogue(raw,authority){
 if(authority!==residentialRegistrationAuthority||typeof raw!=='string'||await hash(raw)!==residentialGeometryProofSha)return null;
 const j=JSON.parse(raw);if(j.definition!=='verified-actual-map-extra-floor001-geometry-candidates-not-rights-v1'||j.rows?.length!==5746)return null;
 const byHome=new Map(),seenFloors=new Set();for(const row of j.rows){const [door,legacyMarketUnit,city,district,floor,entrance,shoulder,access,layoutSha,legacyMarketFloor]=row;
  if(!/^road-\d+$/.test(door)||!N(legacyMarketUnit)||legacyMarketUnit>=1890||!N(city)||city>=63||!key(district)||!N(floor)||floor<1||floor>999||!Array.isArray(entrance)||!Array.isArray(shoulder)||![...entrance,...shoulder].every(Number.isFinite)||!['stairs','elevator'].includes(access)||!hex.test(layoutSha)||!N(legacyMarketFloor)||legacyMarketFloor<1||legacyMarketFloor>999||legacyMarketFloor===floor)return null;
  const room=floor+'01',homeId=door+'#'+room,floorKey=door+':'+floor;if(byHome.has(homeId)||seenFloors.has(floorKey))return null;
  byHome.set(homeId,Object.freeze({door,legacyMarketUnit,city,district,floor,room,homeId,floorKey,entrance,shoulder,access,layoutSha,legacyMarketFloor}));seenFloors.add(floorKey);
 }
 return Object.freeze({proofSha:residentialGeometryProofSha,size:byHome.size,get:async homeId=>{const row=byHome.get(homeId);return row?{...row,geometrySha:await hash(row)}:null}});
}
export const residentialGrantBytes=p=>bytes(p);
const unitView=r=>({homeId:r.home_id,door:r.door_id,floor:r.floor,room:r.room,city:r.city,district:r.district,registeredPhysicalUnit:true,marketListed:false,legalTitle:null,currentVacancy:null,formalResidents:null,roomType:'independent-floor-template-v1',verifiedSleepingPlaces:r.verified_sleeping_places,verifiedAreaM2:null,commercialRentQuote:null});
export function createResidentialRegistrationOwner({db,catalogue,readTrustedIssuer,readLiveGeometry,readLegalDecision,readAdmittedGenerated,quotaOwner,refreshAssignment=null,now=()=>Date.now()}={}){
 if(!db?.prepare||!db?.batch||typeof quotaOwner?.prepareQuotaUse!=='function'||catalogue?.proofSha!==residentialGeometryProofSha||typeof catalogue.get!=='function'||![readTrustedIssuer,readLiveGeometry,readLegalDecision,readAdmittedGenerated,now].every(x=>typeof x==='function')||refreshAssignment!==null&&typeof refreshAssignment!=='function')throw Error('verified residential owner dependencies required');
 const verify=async(p,signature,kind)=>{
  if(!exact(p,kind==='register'?regKeys:assignKeys)||p.domain!==(kind==='register'?'world63-physical-unit-registration-v1':'world63-public-npc-family-occupancy-v1')||p.basis!==(kind==='register'?'formal-address-registration-only':'formally-authorized-public-occupancy-no-title')||![p.grantId,p.decisionReceipt,p.issuerKeyId,p.batchApprovalId,p.epochId,p.homeId].every(key)||!N(p.epochAt)||!N(p.worldVersion)||p.worldVersion<1||!N(p.issuedAt)||!N(p.expiresAt)||p.expiresAt<=p.issuedAt||p.expiresAt-p.issuedAt>3600000||!hex.test(p.geometrySha)||p.catalogueProofSha!==residentialGeometryProofSha||!sig.test(signature))return null;
  const issuer=await readTrustedIssuer(p.issuerKeyId,kind);if(!issuer?.valid||!issuer.publicKey||!await crypto.subtle.verify('Ed25519',issuer.publicKey,unhex(signature),residentialGrantBytes(p)))return null;
  return {fingerprint:await hash([p,signature]),timestamp:now()};
 };
 const active=(p,v)=>N(v.timestamp)&&v.timestamp>=p.issuedAt&&v.timestamp<p.expiresAt;
 const live=async(p,row)=>{const g=await readLiveGeometry({epochId:p.epochId,epochAt:p.epochAt,worldVersion:p.worldVersion,homeId:p.homeId});return g?.verified===true&&g.epochId===p.epochId&&g.epochAt===p.epochAt&&g.worldVersion===p.worldVersion&&g.homeId===row.homeId&&g.geometrySha===row.geometrySha&&N(g.legacyMarketFloor)&&g.legacyMarketFloor===row.legacyMarketFloor&&g.legacyMarketFloor!==row.floor&&g.legacyMarketUnit===row.legacyMarketUnit&&g.independentFloorKey===row.floorKey&&g.currentlyResidential===true&&g.safeDoorAndStairs===true&&N(g.sleepingPlacesVerified)&&g.sleepingPlacesVerified>0?g:null};
 async function register({grant:p,signature}={},authority){
  if(authority!==residentialRegistrationAuthority)return fail('owner-required');
  try{const v=await verify(p,signature,'register');if(!v)return fail('registration-signature-invalid');const prior=await readUnit(db,p);if(prior)return prior.grant_hash===v.fingerprint?{ok:true,replayed:true,writes:0,unit:unitView(prior)}:fail('physical-unit-already-registered');
   if(!active(p,v))return fail('registration-expired');const row=await catalogue.get(p.homeId);if(!row||row.geometrySha!==p.geometrySha)return fail('geometry-unverified');const g=await live(p,row);if(!g)return fail('live-geometry-unverified');
   const d=await readLegalDecision(p,'register');if(d?.valid!==true||d.decisionReceipt!==p.decisionReceipt||d.homeId!==p.homeId||d.basis!==p.basis||d.worldVersion!==p.worldVersion)return fail('legal-registration-not-approved');
   try{await db.prepare('INSERT INTO world63_residential_unit_registration_v1(epoch_id,epoch_at,home_id,door_id,floor,room,floor_key,legacy_market_unit,legacy_market_floor,verified_sleeping_places,city,district,batch_approval_id,world_version,catalogue_proof_sha,geometry_sha,issuer_key_id,decision_receipt,grant_id,issued_at,expires_at,registered_at,signature_hex,grant_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,row.homeId,row.door,row.floor,row.room,row.floorKey,row.legacyMarketUnit,g.legacyMarketFloor,g.sleepingPlacesVerified,row.city,row.district,p.batchApprovalId,p.worldVersion,p.catalogueProofSha,p.geometrySha,p.issuerKeyId,p.decisionReceipt,p.grantId,p.issuedAt,p.expiresAt,v.timestamp,signature,v.fingerprint).run()}catch{}
   const r=await readUnit(db,p);return r?.grant_hash===v.fingerprint?{ok:true,writes:1,unit:unitView(r)}:fail('registration-cas-or-existing-right');
  }catch{return fail('registration-unavailable')}
 }
 async function assign({grant:p,signature}={},authority){
  if(authority!==residentialRegistrationAuthority)return fail('owner-required');
  try{let v=await verify(p,signature,'assign');if(!v||![p.assignmentId,p.householdId,p.publicAvailabilityReceipt].every(key)||!hex.test(p.memberDigest)||!N(p.worldMs)||p.worldMs<p.epochAt||!['main','satellite','town','village','hamlet','dispersed'].includes(p.settlementClass)||!['first','append'].includes(p.cohort)||p.quotaPlanSha!==urbanQuotaPlanSha)return fail('assignment-signature-invalid');
   const prior=await readAssignment(db,p);if(prior)return prior.grant_hash===v.fingerprint?{ok:true,replayed:true,writes:0,homeId:prior.home_id,assignedMembers:prior.member_count,householdKind:prior.member_count===1?'single-person':'multi-person',kinshipVerified:null,currentStateVerified:false,historicalReceipt:true,legalTitle:null}:fail('assignment-replay-conflict');
   if(!active(p,v))return fail('assignment-expired');const r=await readUnit(db,p),row=await catalogue.get(p.homeId);if(!r||!row||r.geometry_sha!==row.geometrySha||p.geometrySha!==row.geometrySha)return fail('registered-live-home-required');const currentGeometry=await live(p,row);if(!currentGeometry)return fail('registered-live-home-required');
   const d=await readLegalDecision(p,'assign');if(d?.valid!==true||d.decisionReceipt!==p.decisionReceipt||d.homeId!==p.homeId||d.basis!==p.basis||d.worldVersion!==p.worldVersion||d.publicAvailabilityReceipt!==p.publicAvailabilityReceipt||d.householdId!==p.householdId||d.publicOccupancyAuthorized!==true)return fail('public-housing-right-unverified');
   const rows=await all(db,"SELECT ordinal,cid,generation,revision,state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND json_extract(current_json,'$.household')=? ORDER BY ordinal LIMIT 5",p.epochId,p.epochAt,p.householdId);if(!rows?.length||rows.length>4||rows.length!==p.householdSize||r.district!==p.district)return fail('household-not-confirmed-or-capacity');if(currentGeometry.sleepingPlacesVerified<rows.length||r.verified_sleeping_places<rows.length)return fail('actual-independent-beds-insufficient');
   const members=rows.map(x=>({ordinal:x.ordinal,cid:x.cid,generation:x.generation,revision:x.revision,stateHash:x.state_hash}));if(await hash(members)!==p.memberDigest)return fail('household-version-changed');
   const memberStates=[];for(const m of members){const q={epochId:p.epochId,epochAt:p.epochAt,ordinal:m.ordinal},member=await readFormalPopMember(db,q,P),admitted=await readAdmittedGenerated(q);
    if(!member?.materialized||member.sourceKind!=='generated-npc'||member.registeredCid!==m.cid||member.registeredGeneration!==m.generation||member.overlayRevision!==m.revision||member.current?.household!==p.householdId||member.current.homeId!=null||admitted?.formalRangeAdmitted!==true||admitted?.registeredCid!==m.cid||admitted?.registeredGeneration!==m.generation||admitted?.alive!==true||(admitted?.admissionSource==='first-batch-range-v1'?'first':admitted?.admissionSource==='append-only-tranche-v1'?'append':null)!==p.cohort||await hash(member.current)!==m.stateHash)return fail('current-member-unverified-or-housed');
    memberStates.push({m,q,member});
   }
   // Existing write guard remains exact. Refresh only an already authorized,
   // identical business grant immediately before forming the final event
   // proofs; no earlier write has taken place. The callback is internal and
   // default-off, never a public or generic authority.
   if(refreshAssignment){
    const z=await refreshAssignment(p,signature);
    if(z){
     const next=z.grant,mutable=new Set(['worldVersion','worldMs','issuedAt','expiresAt']);
     if(!next||!exact(next,assignKeys)||!Object.keys(p).every(k=>mutable.has(k)||canonical(p[k])===canonical(next[k]))||!N(next.worldVersion)||next.worldVersion<p.worldVersion||!N(next.worldMs)||next.worldMs<p.worldMs)return fail('late-assignment-business-scope-changed');
     const nv=await verify(next,z.signature,'assign');if(!nv||!active(next,nv))return fail('late-assignment-signature-invalid');
     const freshGeometry=await live(next,row);if(!freshGeometry||freshGeometry.sleepingPlacesVerified<members.length)return fail('late-assignment-geometry-unverified');
     const freshDecision=await readLegalDecision(next,'assign');if(freshDecision?.valid!==true||freshDecision.decisionReceipt!==next.decisionReceipt||freshDecision.homeId!==next.homeId||freshDecision.basis!==next.basis||freshDecision.worldVersion!==next.worldVersion||freshDecision.publicAvailabilityReceipt!==next.publicAvailabilityReceipt||freshDecision.householdId!==next.householdId||freshDecision.publicOccupancyAuthorized!==true)return fail('late-public-housing-right-unverified');
     p=next;signature=z.signature;v=nv;
    }
   }
   const writes=[];for(const {m,q,member} of memberStates){
    const h=await hash([p.assignmentId,m.ordinal,m.cid,m.generation]),e={...q,populationReference:member.populationReference,cid:m.cid,generation:m.generation,requestId:'residence-'+h,proofId:'residence-proof-'+h,expectedRevision:m.revision,worldMs:p.worldMs,worldVersion:p.worldVersion,type:'residence',data:{district:r.district,homeId:r.home_id}};
    const proof=await formalPopEventProofDescriptor(e,P);if(!proof||await hash(e)!==proof.payloadHash)return fail('residence-proof-unavailable');
    const next={...member.current,reason:'formal-materialized-event-overlay',district:r.district,homeId:r.home_id};
    writes.push(db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,e.proofId,proof.kind,m.ordinal,m.cid,m.generation,m.revision,p.worldVersion,proof.payloadHash,proof.authorityDomain));
    writes.push(db.prepare('INSERT INTO society_pop_events(epoch_id,epoch_at,ordinal,cid,generation,request_id,proof_id,event_type,world_version,world_ms,expected_revision,revision,payload_json,payload_hash,prior_state_hash,next_state_json,next_state_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,m.ordinal,m.cid,m.generation,e.requestId,e.proofId,e.type,p.worldVersion,p.worldMs,m.revision,m.revision+1,canonical(e),proof.payloadHash,m.stateHash,canonical(next),await hash(next)));
   }
   const receipt=db.prepare('INSERT INTO world63_residential_family_assignment_v1(epoch_id,epoch_at,assignment_id,home_id,household_id,member_count,members_json,member_digest,public_availability_receipt,batch_approval_id,issuer_key_id,decision_receipt,grant_id,issued_at,expires_at,assigned_at,world_version,world_ms,signature_hex,grant_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(p.epochId,p.epochAt,p.assignmentId,p.homeId,p.householdId,members.length,canonical(members),p.memberDigest,p.publicAvailabilityReceipt,p.batchApprovalId,p.issuerKeyId,p.decisionReceipt,p.grantId,p.issuedAt,p.expiresAt,v.timestamp,p.worldVersion,p.worldMs,signature,v.fingerprint);
   const quota=quotaOwner.prepareQuotaUse({...p,district:r.district,householdSize:members.length},urbanQuotaAuthority);if(!quota)return fail('residential_settlement_class_or_quota-unverified');
   try{await db.batch([...quota.statements,receipt,...writes])}catch{}
   const saved=await readAssignment(db,p);if(saved?.grant_hash!==v.fingerprint)return fail('assignment-cas-or-right-conflict');
   for(const m of members){const after=await readFormalPopMember(db,{epochId:p.epochId,epochAt:p.epochAt,ordinal:m.ordinal},P);if(after?.registeredCid!==m.cid||after.registeredGeneration!==m.generation||after.current?.homeId!==p.homeId||after.current?.household!==p.householdId||after.overlayRevision!==m.revision+1)return {ok:false,code:'assignment-receipt-saved-readback-unverified',writes:null};}
   return {ok:true,writes:4+2*members.length,homeId:p.homeId,assignedMembers:members.length,householdKind:members.length===1?'single-person':'multi-person',kinshipVerified:null,legalTitle:null,marketListed:false,occupancyType:'public-basic-no-payment',chargedFederationCoins:0,verifiedHouseholdIncome:null,verifiedSleepingPlaces:currentGeometry.sleepingPlacesVerified,verifiedAreaM2:null,commercialRentQuote:null};
  }catch{return fail('assignment-unavailable')}
 }
 return Object.freeze({register,assign});
}
