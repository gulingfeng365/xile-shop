// Future ORIGINAL commercial legal registrar source adapter for #2426.
// No mounted route, signing key, grant/registration, advertising, tenancy,
// financial action, or migration. The real current site has no such issuer
// or registered legal event source; cannot be used until explicitly authorized.
import {requirePin,sameRevision} from '../../site/city2d-map-contract.js';

export const commercialRegistryReadAuthority=Symbol('original commercial legal registrar read capability');
export const commercialLegalDomain='commercial-property-registry-event-v1';
const cursorDomain='commercial-property-private-page-cursor-v1';
const receiptCommand='commercial-property-registry.commit.v1'; // Future approved original receipt type; does NOT exist today.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v&&!/[\u0000-\u001f\u007f]/.test(v);
const ref=v=>typeof v==='string'&&v.length>0&&v.length<=256&&v.trim()===v&&!/[\u0000-\u001f\u007f]/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const hexSignature=v=>typeof v==='string'&&/^[a-f0-9]{128}$/.test(v);
const offerId=v=>id(v)&&/^[A-Za-z0-9_.:/-]+$/.test(v);
const publicId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(v);
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const pos=v=>nat(v)&&v>0;
const utf=x=>new TextEncoder().encode(x);
const hex=v=>Uint8Array.from(v.match(/../g),x=>parseInt(x,16));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?utf(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const sourceFields=Object.freeze(['namespace','revision','sequence','headDigest']);
const scopeFields=Object.freeze(['district','worldVersion','worldMs','elapsedMs','epoch','epochAt','elapsedAuthorityAnchor','worldBodyDigest','viewerScope']);
const pinFields=Object.freeze(['world','major','minor','frame','unitsPerMetre','revision','manifestDigest']);
const copy=(o,keys)=>Object.freeze(Object.fromEntries(keys.map(k=>[k,o[k]])));
const sameFields=(a,b,k)=>a&&b&&k.every(x=>Object.hasOwn(a,x)&&Object.hasOwn(b,x)&&a[x]===b[x]);
const validScope=s=>s&&id(s.district)&&pos(s.worldVersion)&&nat(s.worldMs)&&nat(s.elapsedMs)&&id(s.epoch)&&nat(s.epochAt)&&
 digest(s.elapsedAuthorityAnchor)&&digest(s.worldBodyDigest)&&digest(s.viewerScope);
const sameScope=(a,b)=>validScope(a)&&validScope(b)&&sameFields(a,b,scopeFields)&&sameRevision(a.pin,b.pin);
const scopeCopy=s=>Object.freeze({...copy(s,scopeFields),pin:copy(requirePin(s.pin),pinFields)});
const validSource=s=>s&&id(s.namespace)&&digest(s.revision)&&pos(s.sequence)&&digest(s.headDigest);
const sameSource=(a,b)=>validSource(a)&&validSource(b)&&sameFields(a,b,sourceFields);
const fixedSource=(s,namespace)=>validSource(s)&&s.namespace===namespace?copy(s,sourceFields):null;
const failed=()=>null;
const receiptType='commercial-property-legal-registry-commit-v1';
// Future original finance-owner receipt commands. Not implemented or mounted.
const leaseReceiptCommands=Object.freeze({active:'commercial-lease.accept.v1',ended:'commercial-lease.end.v1'});

// Reuse the exact actual official initial-national-world epoch authority;
// no interpretation of calendar labels as cumulative elapsed settlement.
// Actual raw body digest is checked by #2426's original PAGE/HEADER reader;
// this adapter additionally rechecks the real current world/epoch metadata.
const WORLD=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,epoch.request_id epoch,epoch.world_ms epochAt
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) epoch WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const actualWorld=(r,s)=>r&&r.worldVersion===s.worldVersion&&r.worldMs===s.worldMs&&r.epoch===s.epoch&&r.epochAt===s.epochAt;
const rowFields=`e.legal_namespace namespace,e.sequence,e.revision,e.head_digest headDigest,
 e.previous_revision previousRevision,e.previous_head_digest previousHeadDigest,e.legal_building_id legalBuildingId,e.district,
 e.legal_land_id legalLandId,e.current_building_id currentBuildingId,e.title_right_id titleRightId,e.title_state titleState,e.decision_ref decisionRef,e.decision_digest decisionDigest,
 e.event_kind eventKind,e.right_id rightId,e.unit_id unitId,e.offer_id offerId,e.occupancy_revision occupancyRevision,
 e.lease_state leaseState,e.lease_id leaseId,e.lease_receipt_actor leaseReceiptActor,e.lease_receipt_request_id leaseReceiptRequestId,
 e.epoch_id epoch,e.epoch_at epochAt,e.committed_world_version worldVersion,e.committed_world_ms worldMs,
 e.committed_elapsed_ms elapsedMs,e.world_body_digest worldBodyDigest,e.elapsed_authority_anchor elapsedAuthorityAnchor,
 e.map_revision mapRevision,e.map_manifest_digest mapManifestDigest,e.issuer_key_id issuerKeyId,
 e.signed_json signedJson,e.signature_hex signature,e.receipt_actor receiptActor,e.receipt_request_id receiptRequestId,
 receipt.command receiptCommand,receipt.delta receiptDelta,receipt.version receiptVersion,receipt.world_ms receiptWorldMs,
 lease_receipt.command leaseReceiptCommand,lease_receipt.version leaseReceiptVersion,
 prev.revision priorRevision,prev.head_digest priorHeadDigest`;
const joins=`JOIN society_receipts receipt ON receipt.actor=e.receipt_actor AND receipt.request_id=e.receipt_request_id
 LEFT JOIN society_receipts lease_receipt ON lease_receipt.actor=e.lease_receipt_actor AND lease_receipt.request_id=e.lease_receipt_request_id
 LEFT JOIN world63_commercial_legal_event_v1 prev ON prev.legal_namespace=e.legal_namespace AND prev.sequence=e.sequence-1`;
const HEAD=`WITH world AS (${WORLD})
 SELECT ${rowFields},world.worldVersion liveWorldVersion,world.worldMs liveWorldMs,world.epoch liveEpoch,world.epochAt liveEpochAt
 FROM world63_commercial_legal_head_v1 h JOIN world63_commercial_legal_event_v1 e
 ON e.legal_namespace=h.legal_namespace AND e.sequence=h.sequence AND e.revision=h.revision AND e.head_digest=h.head_digest
 ${joins} CROSS JOIN world WHERE h.legal_namespace=?1`;
const requestedKeys=['rightId','unitId','offerId','occupancyRevision'];
const EVIDENCE=`WITH world AS (${WORLD}), wanted AS (
 SELECT json_extract(value,'$.rightId') rightId,json_extract(value,'$.unitId') unitId,
 json_extract(value,'$.offerId') offerId,json_extract(value,'$.occupancyRevision') occupancyRevision FROM json_each(?2)
 ), current_head AS (SELECT * FROM world63_commercial_legal_head_v1 WHERE legal_namespace=?1 AND sequence=?3 AND revision=?4 AND head_digest=?5)
 SELECT ${rowFields},world.worldVersion liveWorldVersion,world.worldMs liveWorldMs,world.epoch liveEpoch,world.epochAt liveEpochAt,
   pu.key_kind publicUnitKind,pu.subject_id publicUnitSubject,pu.subject_revision publicUnitSubjectRevision,pu.allocated_sequence publicUnitAllocated,pu_event.legal_building_id publicUnitAllocatedBuilding,
   po.key_kind publicOfferKind,po.subject_id publicOfferSubject,po.subject_revision publicOfferSubjectRevision,po.allocated_sequence publicOfferAllocated,po_event.legal_building_id publicOfferAllocatedBuilding,
   pv.key_kind publicRevisionKind,pv.subject_id publicRevisionSubject,pv.subject_revision publicRevisionSubjectRevision,pv.allocated_sequence publicRevisionAllocated,pv_event.legal_building_id publicRevisionAllocatedBuilding,
   EXISTS(SELECT 1 FROM world63_commercial_legal_event_v1 prior_lease INDEXED BY world63_commercial_legal_lease_history_v1
     WHERE prior_lease.legal_namespace=e.legal_namespace AND prior_lease.legal_building_id=e.legal_building_id AND prior_lease.lease_state='active' AND prior_lease.sequence<=h.sequence
       AND NOT EXISTS(SELECT 1 FROM world63_commercial_legal_event_v1 closed INDEXED BY world63_commercial_legal_lease_closure_v1
         JOIN society_receipts close_receipt ON close_receipt.actor=closed.lease_receipt_actor AND close_receipt.request_id=closed.lease_receipt_request_id
           AND close_receipt.command='commercial-lease.end.v1' AND close_receipt.version<=closed.committed_world_version
         WHERE closed.legal_namespace=prior_lease.legal_namespace AND closed.legal_building_id=prior_lease.legal_building_id AND closed.lease_id=prior_lease.lease_id
          AND closed.lease_state='ended' AND closed.sequence>prior_lease.sequence AND closed.sequence<=h.sequence)) unresolvedLegalLease
 FROM wanted w JOIN world63_commercial_legal_event_v1 e INDEXED BY world63_commercial_legal_event_offer_v1
 ON e.legal_namespace=?1 AND e.offer_id=w.offerId AND e.unit_id=w.unitId AND e.right_id=w.rightId AND e.occupancy_revision=w.occupancyRevision
 JOIN current_head h ON e.legal_namespace=h.legal_namespace AND e.sequence<=h.sequence
 ${joins}
 LEFT JOIN world63_commercial_public_key_v1 pu ON pu.public_key=json_extract(e.signed_json,'$.assertion.publicUnitId') AND pu.legal_namespace=e.legal_namespace
 LEFT JOIN world63_commercial_public_key_v1 po ON po.public_key=json_extract(e.signed_json,'$.assertion.publicOfferId') AND po.legal_namespace=e.legal_namespace
 LEFT JOIN world63_commercial_public_key_v1 pv ON pv.public_key=json_extract(e.signed_json,'$.assertion.publicOfferRevision') AND pv.legal_namespace=e.legal_namespace
 LEFT JOIN world63_commercial_legal_event_v1 pu_event ON pu_event.legal_namespace=pu.legal_namespace AND pu_event.sequence=pu.allocated_sequence
 LEFT JOIN world63_commercial_legal_event_v1 po_event ON po_event.legal_namespace=po.legal_namespace AND po_event.sequence=po.allocated_sequence
 LEFT JOIN world63_commercial_legal_event_v1 pv_event ON pv_event.legal_namespace=pv.legal_namespace AND pv_event.sequence=pv.allocated_sequence
 CROSS JOIN world
 WHERE e.district=?6 AND NOT EXISTS(SELECT 1 FROM world63_commercial_legal_event_v1 newer INDEXED BY world63_commercial_legal_event_property_v1
   WHERE newer.legal_namespace=e.legal_namespace AND newer.legal_building_id=e.legal_building_id AND newer.sequence>e.sequence AND newer.sequence<=h.sequence)
 LIMIT 129`;

const eventKinds=Object.freeze(['register-title','transition-title','transition-unit','transition-vacancy','transition-offer','transition-lease','revoke-right','attest-epoch-continuity','register-public-key']);
const eventFields=Object.freeze(['domain','namespace','sequence','previousRevision','previousHeadDigest','eventKind',
 'legalBuildingId','district','epoch','epochAt','worldVersion','worldMs','elapsedMs','worldBodyDigest','elapsedAuthorityAnchor',
 'mapRevision','mapManifestDigest','issuerKeyId','receiptType','receiptActor','receiptRequestId','leaseState','leaseId','leaseReceiptActor','leaseReceiptRequestId','decision','assertion']);
const eventRowFields=Object.freeze(['namespace','sequence','previousRevision','previousHeadDigest','eventKind','legalBuildingId','district','epoch','epochAt',
 'worldVersion','worldMs','elapsedMs','worldBodyDigest','elapsedAuthorityAnchor','mapRevision','mapManifestDigest','issuerKeyId','receiptActor','receiptRequestId','leaseState','leaseId','leaseReceiptActor','leaseReceiptRequestId']);
const decisionFields=Object.freeze(['legalNamespace','legalBuildingId','landId','buildingId','district','rightId',
 'holderKind','holderId','rightState','canLet','registeredEpoch','registeredEpochAt','attestedEpoch','attestedEpochAt',
 'continuityRef','continuityDigest','sourceRef','sourceDigest','sourceRevision','rightStartsAt','rightEndsAt','decisionRef','decisionDigest']);
const assertionBase=Object.freeze([
 'offerId','offerRevision','publicOfferId','publicOfferRevision','approvalRef','approvalDigest','rent','deposit','currency','periodMs','startsAt','endsAt',
 'unitId','publicUnitId','rightId','landId','buildingId','district','mapRevision','mapManifestDigest','subdivision','usableMilliM2',
 'occupancy','occupancyRevision','vacancySourceRef','vacancySourceDigest','legalNamespace','legalBuildingId','registeredEpoch','registeredEpochAt','attestedEpoch','attestedEpochAt','continuityRef','continuityDigest','holderKind','holderId',
 'sourceRef','sourceDigest','sourceRevision','rightStartsAt','rightEndsAt'
]);
const assertionFlags=Object.freeze(['canLet','rightState','unitState','offerState','leaseConflict','allHistoricalLeaseConflict','noConflictingTitle',
 'authoritativeStableMapping','epochContinuityVerified','publicationApproved','publicKeyNamespaceDisjoint']);
const assertionFields=Object.freeze([...assertionBase,...assertionFlags]);
const publicFields=Object.freeze(['publicOfferId','publicOfferRevision','publicUnitId']);
const signedPrivateFields=Object.freeze(['offerId','offerRevision','unitId','rightId','landId','buildingId','legalNamespace','legalBuildingId','holderId','sourceRevision','occupancyRevision',
 'vacancySourceRef','vacancySourceDigest','approvalRef','approvalDigest','sourceRef','sourceDigest','continuityRef','continuityDigest','registeredEpoch','attestedEpoch','mapManifestDigest']);

function validDecision(d,p){
 return exact(d,decisionFields)&&d.legalNamespace===p.namespace&&d.legalBuildingId===p.legalBuildingId&&d.district===p.district&&
 [d.landId,d.buildingId,d.rightId,d.holderId,d.sourceRevision,d.registeredEpoch].every(id)&&
 ['person','legal-entity','public-body'].includes(d.holderKind)&&['active','revoked'].includes(d.rightState)&&
 typeof d.canLet==='boolean'&&(d.rightState==='active'||d.canLet===false)&&
 nat(d.registeredEpochAt)&&d.attestedEpoch===p.epoch&&d.attestedEpochAt===p.epochAt&&
 [d.continuityRef,d.sourceRef,d.decisionRef].every(ref)&&[d.continuityDigest,d.sourceDigest,d.decisionDigest].every(digest)&&
 nat(d.rightStartsAt)&&(d.rightEndsAt===null||pos(d.rightEndsAt)&&d.rightStartsAt<d.rightEndsAt);
}
function validAssertion(a,p){
 return exact(a,assertionFields)&&['none','ended'].includes(p.leaseState)&&p.decision.rightState==='active'&&p.decision.canLet===true&&
 decisionFields.filter(k=>Object.hasOwn(a,k)).every(k=>a[k]===p.decision[k])&&
 a.legalNamespace===p.namespace&&a.legalBuildingId===p.legalBuildingId&&a.district===p.district&&
 a.mapRevision===p.mapRevision&&a.mapManifestDigest===p.mapManifestDigest&&a.subdivision==='whole-building'&&pos(a.usableMilliM2)&&
 offerId(a.offerId)&&[a.offerRevision,a.unitId,a.occupancyRevision].every(id)&&publicFields.every(k=>publicId(a[k]))&&
 new Set(publicFields.map(k=>a[k])).size===publicFields.length&&
 publicFields.every(k=>!signedPrivateFields.some(q=>a[q]===a[k])&&a[k]!==p.decision.decisionRef&&a[k]!==p.decision.decisionDigest)&&
 [a.approvalRef,a.vacancySourceRef].every(ref)&&[a.approvalDigest,a.vacancySourceDigest].every(digest)&&
 a.canLet===true&&a.occupancy==='vacant'&&a.rightState==='active'&&a.unitState==='active'&&a.offerState==='active'&&
 a.leaseConflict===false&&a.allHistoricalLeaseConflict===false&&a.noConflictingTitle===true&&a.authoritativeStableMapping===true&&
 a.epochContinuityVerified===true&&a.publicationApproved===true&&a.publicKeyNamespaceDisjoint===true&&a.currency==='联邦币'&&
 nat(a.rent)&&nat(a.deposit)&&pos(a.periodMs)&&nat(a.startsAt)&&pos(a.endsAt)&&a.startsAt<a.endsAt&&
 a.rightStartsAt<=p.elapsedMs&&(a.rightEndsAt===null||p.elapsedMs<a.rightEndsAt&&a.endsAt<=a.rightEndsAt);
}
const isCryptoKey=(k,algorithm,type,usage)=>k&&k.type===type&&k.algorithm?.name===algorithm&&Array.isArray(k.usages)&&k.usages.includes(usage);
const live=(r,s)=>actualWorld({worldVersion:r.liveWorldVersion,worldMs:r.liveWorldMs,epoch:r.liveEpoch,epochAt:r.liveEpochAt},s);
const validLeaseEvent=r=>['unknown','none'].includes(r.leaseState)?r.leaseId===null&&r.leaseReceiptActor===null&&r.leaseReceiptRequestId===null&&r.leaseReceiptCommand===null:
 ['active','ended'].includes(r.leaseState)&&[r.leaseId,r.leaseReceiptActor,r.leaseReceiptRequestId].every(id)&&
 r.leaseReceiptCommand===leaseReceiptCommands[r.leaseState]&&pos(r.leaseReceiptVersion)&&r.leaseReceiptVersion<=r.worldVersion;
const canonical=(s,max)=>{if(typeof s!=='string'||s.length>max||utf(s).byteLength>max)throw Error('invalid signed original legal record');const p=JSON.parse(s);if(JSON.stringify(p)!==s)throw Error('noncanonical signed original legal record');return p};
function validEventRow(r,s,source){
 return r&&r.namespace===source.namespace&&pos(r.sequence)&&r.sequence<=source.sequence&&digest(r.revision)&&digest(r.headDigest)&&
 id(r.legalBuildingId)&&id(r.district)&&eventKinds.includes(r.eventKind)&&r.epoch===s.epoch&&r.epochAt===s.epochAt&&
 pos(r.worldVersion)&&r.worldVersion<=s.worldVersion&&nat(r.worldMs)&&nat(r.elapsedMs)&&r.elapsedMs<=s.elapsedMs&&
 digest(r.worldBodyDigest)&&digest(r.elapsedAuthorityAnchor)&&id(r.mapRevision)&&digest(r.mapManifestDigest)&&id(r.issuerKeyId)&&
 id(r.receiptActor)&&id(r.receiptRequestId)&&validLeaseEvent(r)&&
 r.receiptCommand===receiptCommand&&r.receiptDelta===0&&r.receiptVersion===r.worldVersion&&r.receiptWorldMs===r.worldMs&&
 (r.worldVersion!==s.worldVersion||r.worldBodyDigest===s.worldBodyDigest&&r.worldMs===s.worldMs&&r.elapsedAuthorityAnchor===s.elapsedAuthorityAnchor)&&
 (r.sequence===1?r.previousRevision===null&&r.previousHeadDigest===null&&r.priorRevision===null&&r.priorHeadDigest===null:
 digest(r.previousRevision)&&digest(r.previousHeadDigest)&&r.previousRevision===r.priorRevision&&r.previousHeadDigest===r.priorHeadDigest)&&hexSignature(r.signature)&&live(r,s);
}
function allocation(r,prefix,kind,subject,revision){
 return r[prefix+'Kind']===kind&&r[prefix+'Subject']===subject&&r[prefix+'SubjectRevision']===revision&&
  r[prefix+'AllocatedBuilding']===r.legalBuildingId&&pos(r[prefix+'Allocated'])&&r[prefix+'Allocated']<=r.sequence;
}

// This verifier follows the actual current official Ed25519 approval method
// used in address and initial-housing registration, but explicitly REJECTS
// those scopes. The original legal domain issuer must separately be authorized
// to sign this commercial registry event and its actual lawful transaction.
// No private key or signing method exists here. No approval is inferred from
// a map building, business registration, homeTitle, or residential approval.
async function verifyEvent(r,s,source,readTrustedIssuer,current,issuers){
 if(!validEventRow(r,s,source)||!current())return failed();
 const p=canonical(r.signedJson,32*1024);
 if(!exact(p,eventFields)||p.domain!==commercialLegalDomain||p.receiptType!==receiptType||!sameFields(p,r,eventRowFields)||
    !validDecision(p.decision,p)||p.decision.landId!==r.legalLandId||p.decision.buildingId!==r.currentBuildingId||
    p.decision.rightId!==r.titleRightId||p.decision.rightState!==r.titleState||p.decision.decisionRef!==r.decisionRef||p.decision.decisionDigest!==r.decisionDigest||
    p.assertion!==null&&!validAssertion(p.assertion,p))return failed();
 if(p.assertion===null){if([r.rightId,r.unitId,r.offerId,r.occupancyRevision].some(x=>x!==null))return failed()}
 else if(!sameFields(p.assertion,r,requestedKeys))return failed();
 const rev=await sha(JSON.stringify([commercialLegalDomain,r.signedJson,r.signature]));
 if(!current()||rev!==r.revision)return failed();
 const hd=await sha(JSON.stringify([commercialLegalDomain,'head',r.namespace,r.sequence,r.previousRevision,r.previousHeadDigest,r.revision]));
 if(!current()||hd!==r.headDigest)return failed();
 // The genuine issuer capability validates this EXACT event kind, district,
 // epoch, legal building & decision. Address and residential scopes are
 // expressly not transferable. Revocations rotate the original head.
 const keyScope=Object.freeze({domain:commercialLegalDomain,namespace:r.namespace,epoch:r.epoch,epochAt:r.epochAt,
   district:r.district,legalBuildingId:r.legalBuildingId,eventKind:r.eventKind,receiptActor:r.receiptActor,decisionRef:p.decision.decisionRef,decisionDigest:p.decision.decisionDigest,
   leaseState:r.leaseState,leaseId:r.leaseId,leaseReceiptActor:r.leaseReceiptActor,leaseReceiptRequestId:r.leaseReceiptRequestId,
   offerId:p.assertion?.offerId??null,approvalDigest:p.assertion?.approvalDigest??null,vacancySourceDigest:p.assertion?.vacancySourceDigest??null});
 const cacheKey=JSON.stringify([r.issuerKeyId,keyScope]);
 let issuer=issuers.get(cacheKey);
 if(!issuer){
   issuer=await readTrustedIssuer(r.issuerKeyId,keyScope);
   if(!current()||issuer?.valid!==true||issuer.domain!==commercialLegalDomain||issuer.namespace!==r.namespace||
      issuer.epoch!==r.epoch||issuer.epochAt!==r.epochAt||issuer.authorizedDecisionRef!==p.decision.decisionRef||
      issuer.authorizedDecisionDigest!==p.decision.decisionDigest||issuer.authorizedLegalBuildingId!==r.legalBuildingId||
      issuer.authorizedDistrict!==r.district||issuer.authorizedEventKind!==r.eventKind||issuer.authorizedReceiptActor!==r.receiptActor||
      issuer.authorizedStableMappingVerified!==true||issuer.authorizedEpochContinuityVerified!==true||
      (['active','ended'].includes(r.leaseState)&&(issuer.authorizedLeaseReceiptVerified!==true||issuer.authorizedLeaseId!==r.leaseId||
       issuer.authorizedLeaseReceiptActor!==r.leaseReceiptActor||issuer.authorizedLeaseReceiptRequestId!==r.leaseReceiptRequestId))||
      (p.assertion!==null&&(issuer.authorizedCurrentOfferId!==p.assertion.offerId||issuer.authorizedPublicationDigest!==p.assertion.approvalDigest||
       issuer.authorizedVacancyDigest!==p.assertion.vacancySourceDigest||issuer.authorizedHistoricalLeaseCheck!==true||issuer.authorizedPublicKeyNamespaceDisjoint!==true))||
      !isCryptoKey(issuer.publicKey,'Ed25519','public','verify'))return failed();
   issuer=Object.freeze({publicKey:issuer.publicKey});issuers.set(cacheKey,issuer);
 }
 if(!await crypto.subtle.verify('Ed25519',issuer.publicKey,hex(r.signature),utf(r.signedJson))||!current())return failed();
 return p;
}
const b64url=b=>{let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')};
const unb64=v=>{
 if(typeof v!=='string'||!/^[A-Za-z0-9_-]{64,2048}$/.test(v))throw Error('bad private cursor');
 const s=v.replaceAll('-','+').replaceAll('_','/'),b=Uint8Array.from(atob(s+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0));
 if(b.length<=28||b64url(b)!==v)throw Error('bad private cursor');return b;
};

// Future only. The genuine legal writer must atomically advance one immutable
// legal-event chain + head together with the existing society_world CAS and
// original society_receipts, source and projection and global public keys.
// Never fabricate a head from request input or a stale per-worker cache.
// readPublishedHead() is the original committed registry owner's live sync
// view; readScope() is the original current world/elapsed/viewer authority.
// cursorKey is an existing nonextractable owner secret; no creation/binding.
export function createCommercialRegistrySourceOwner(db,{namespace,readPublishedHead,readScope,readTrustedIssuer,cursorKey}={},authority){
 if(authority!==commercialRegistryReadAuthority||!db?.prepare||!id(namespace)||
   typeof readPublishedHead!=='function'||typeof readScope!=='function'||typeof readTrustedIssuer!=='function'||
   !isCryptoKey(cursorKey,'AES-GCM','secret','encrypt')||!isCryptoKey(cursorKey,'AES-GCM','secret','decrypt')||cursorKey.algorithm.length!==256||cursorKey.extractable!==false)
   throw Error('original commercial registry source authority unavailable');
 const currentHead=()=>fixedSource(readPublishedHead(),namespace);
 const pinScope=s=>{
   const p=scopeCopy(s);if(!validScope(p)||!sameScope(readScope(),p))throw Error('stale original registry read scope');return p;
 };
 const current=(s,head)=>sameScope(readScope(),s)&&sameSource(currentHead(),head);
 async function readHead(given){
   try{
     const s=pinScope(given),head=currentHead();
     if(!head||!current(s,head))return failed();
     const r=await db.prepare(HEAD).bind(namespace).first();
     if(!current(s,head)||!sameSource(r,head)||!await verifyEvent(r,s,head,readTrustedIssuer,()=>current(s,head),new Map())||
        !current(s,head))return failed();
     return Object.freeze({...head,scope:s});
   }catch{return failed()}
 }
 async function readEvidence(requested,given,source){
   try{
     const s=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!current(s,head)||!Array.isArray(requested)||requested.length>128||
        requested.some(r=>!exact(r,requestedKeys)||!offerId(r.offerId)||![r.rightId,r.unitId,r.occupancyRevision].every(id))||
        new Set(requested.map(r=>r.offerId)).size!==requested.length)return failed();
     const wanted=requested.map(r=>copy(r,requestedKeys)),byOffer=new Map(wanted.map(r=>[r.offerId,r]));
     if(!wanted.length){const end=await readHead(s);return sameSource(end,head)&&current(s,head)?Object.freeze({source:head,scope:s,rows:Object.freeze([])}):failed()}
     const result=await db.prepare(EVIDENCE).bind(namespace,JSON.stringify(wanted),head.sequence,head.revision,head.headDigest,s.district).all();
     if(!current(s,head)||result?.success!==true||!Array.isArray(result.results)||result.results.length>wanted.length)return failed();
     const rows=[],seen=new Set(),issuers=new Map();
     for(const r of result.results){
       if(!sameFields(byOffer.get(r.offerId),r,requestedKeys)||seen.has(r.offerId))return failed();
       seen.add(r.offerId);
       const p=await verifyEvent(r,s,head,readTrustedIssuer,()=>current(s,head),issuers);
       if(!current(s,head)||!p)return failed();
       const a=p.assertion;
       // A superseding event without a vacancy/advertisement assertion is
       // never repackaged as a listing. Across epochs the original title
       // must be reattested, preserving every historical exclusive lease.
       if(!a||r.unresolvedLegalLease!==0||p.mapRevision!==s.pin.revision||p.mapManifestDigest!==s.pin.manifestDigest||
          a.attestedEpoch!==s.epoch||a.attestedEpochAt!==s.epochAt||a.startsAt>s.elapsedMs||s.elapsedMs>=a.endsAt||
          a.rightStartsAt>s.elapsedMs||a.rightEndsAt!==null&&(s.elapsedMs>=a.rightEndsAt||s.elapsedMs+a.periodMs>a.rightEndsAt)||
          !Number.isSafeInteger(s.elapsedMs+a.periodMs))continue;
       if(!allocation(r,'publicUnit','unit',a.unitId,'')||
          !allocation(r,'publicOffer','offer',a.offerId,'')||
          !allocation(r,'publicRevision','offer-revision',a.offerId,a.offerRevision))continue;
       rows.push(copy(a,assertionFields));
     }
     const end=await readHead(s);
     if(!sameSource(end,head)||!current(s,head))return failed();
     return Object.freeze({source:head,scope:s,rows:Object.freeze(rows)});
   }catch{return failed()}
 }
 async function sealCursor(after,given,source){
   try{
     const scope=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!offerId(after)||!current(scope,head))return failed();
     const bytes=utf(JSON.stringify({domain:cursorDomain,scope,source:head,after})),
       iv=crypto.getRandomValues(new Uint8Array(12)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf(cursorDomain),tagLength:128},cursorKey,bytes));
     if(!current(scope,head))return failed();
     const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);
     const token=b64url(packed);
     if(!/^[A-Za-z0-9_-]{64,2048}$/.test(token)||token===after)return failed();
     return Object.freeze({source:head,scope,token});
   }catch{return failed()}
 }
 async function resolveCursor(token,given,source){
   try{
     const scope=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!current(scope,head))return failed();
     const bytes=unb64(token),raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:utf(cursorDomain),tagLength:128},cursorKey,bytes.slice(12));
     if(!current(scope,head))return failed();
     const p=canonical(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw),2048);
     if(!exact(p,['domain','scope','source','after'])||p.domain!==cursorDomain||!sameScope(p.scope,scope)||!sameSource(p.source,head)||!offerId(p.after)||token===p.after)return failed();
     return Object.freeze({source:head,scope,after:p.after});
   }catch{return failed()}
 }
 return Object.freeze({currentHead,readHead,readEvidence,sealCursor,resolveCursor});
}
