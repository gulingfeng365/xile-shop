// Future ORIGINAL commercial legal registrar source adapter for #2426.
// No mounted route, signing key, grant/registration, advertising, tenancy,
// financial action, or migration. The real current site has no such issuer
// or registered legal event source; cannot be used until explicitly authorized.
import {requirePin,sameRevision} from '../../site/city2d-map-contract.js';

export const commercialRegistryReadAuthority=Symbol('original commercial legal registrar read capability');
export const commercialLegalDomain='commercial-property-registry-event-v2';
const cursorDomain='commercial-property-private-page-cursor-v2';
const receiptDomain='original-commercial-legal-registry-commit-v2'; // Prospective original typed receipt, not existing.
const leaseDomain='original-commercial-lease-contract-transaction-v2'; // Prospective original finance/contract receipt.
const originalRegistryOwners=new WeakMap();
export const isOriginalCommercialRegistrySourceOwner=(owner,db,readScope,mapOwner)=>{const p=originalRegistryOwners.get(owner);return !!p&&p.db===db&&p.readScope===readScope&&p.mapOwner===mapOwner};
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
// Internal one-use page capability. It contains no new authority, only the
// exact already-verified page context and all original grant revisions.
// No caller-visible token, no serialization or cross-owner transfer.
function rememberEvidencePage(proofs,s,head,view,ctx,wanted,rows){
 const proof=Object.freeze({source:head,scope:s,rows:Object.freeze(rows)});
 const sealedCtx=Object.freeze({...ctx,grants:new Map(ctx.grants)});
 proofs.set(proof,Object.freeze({scope:s,head,view,ctx:sealedCtx,wanted,rows:proof.rows}));
 return proof;
}
function consumeEvidencePage(proofs,proof,s,head,view,requested){
 if(!proof||typeof proof!=='object')return null;
 const held=proofs.get(proof);if(!held)return null;
 // Consume before any await, including a failed attempt. A copied result,
 // another factory, or a concurrent replay cannot obtain the private ctx.
 proofs.delete(proof);
 if(proof.rows!==held.rows||proof.scope!==held.scope||proof.source!==held.head||held.view!==view||
   !sameScope(s,held.scope)||!sameSource(head,held.head)||!Array.isArray(requested)||requested.length!==held.wanted.length||
   requested.some((r,i)=>!exact(r,requestedKeys)||!sameFields(r,held.wanted[i],requestedKeys)))return null;
 return held;
}
const receiptType='commercial-property-registry.commit.v2';
const leaseReceiptTypes=Object.freeze({active:'commercial-lease.accept.v2',ended:'commercial-lease.end.v2'});
const MAX_HISTORY=512,MAX_ALIASES=512;
const actualDelta=v=>Number.isSafeInteger(v);

// Reuse the exact actual official initial-national-world epoch authority;
// no interpretation of calendar labels as cumulative elapsed settlement.
// The source independently verifies actual raw body SHA and original elapsed
// authority anchor; repeated legal-history rows retain only light metadata.
const WORLD=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,epoch.request_id epoch,epoch.world_ms epochAt
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) epoch WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
// Actual original system epoch receipts are the only cross-epoch ordering
// source. Calendar world_ms may be identical for distinct epoch ordinals.
const EPOCH_CHAIN=`SELECT request_id epoch,world_ms epochAt,version epochOrdinal FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version`;
const WORLD_BYTES=WORLD.replace('w.version worldVersion,','w.body worldBody,w.version worldVersion,');
const actualWorld=(r,s)=>r&&r.worldVersion===s.worldVersion&&r.worldMs===s.worldMs&&r.epoch===s.epoch&&r.epochAt===s.epochAt;
const rowFields=`e.legal_namespace namespace,e.sequence,e.revision,e.head_digest headDigest,
 e.previous_revision previousRevision,e.previous_head_digest previousHeadDigest,e.legal_building_id legalBuildingId,e.district,
 e.legal_land_id legalLandId,e.current_building_id currentBuildingId,e.title_right_id titleRightId,e.title_state titleState,e.decision_ref decisionRef,e.decision_digest decisionDigest,
 e.event_kind eventKind,e.right_id rightId,e.unit_id unitId,e.offer_id offerId,e.occupancy_revision occupancyRevision,
 e.lease_state leaseState,e.lease_id leaseId,e.lease_contract_digest leaseContractDigest,e.lease_receipt_actor leaseReceiptActor,e.lease_receipt_request_id leaseReceiptRequestId,
 e.lease_receipt_hash leaseReceiptHash,e.lease_receipt_delta leaseReceiptDelta,e.lease_accept_actor leaseAcceptActor,e.lease_accept_request_id leaseAcceptRequestId,e.lease_accept_hash leaseAcceptHash,
 e.epoch_id epoch,e.epoch_at epochAt,e.committed_world_version worldVersion,e.committed_world_ms worldMs,
 e.committed_elapsed_ms elapsedMs,e.world_body_digest worldBodyDigest,e.elapsed_authority_anchor elapsedAuthorityAnchor,
 e.map_revision mapRevision,e.map_manifest_digest mapManifestDigest,e.issuer_key_id issuerKeyId,e.issuer_grant_id issuerGrantId,e.issuer_grant_hash issuerGrantHash,
 e.signed_json signedJson,e.signature_hex signature,e.receipt_actor receiptActor,e.receipt_request_id receiptRequestId,
 receipt.command receiptCommand,receipt.delta receiptDelta,receipt.version receiptVersion,receipt.world_ms receiptWorldMs,
 lease_receipt.command leaseReceiptCommand,lease_receipt.version leaseReceiptVersion,lease_receipt.world_ms leaseReceiptWorldMs,lease_receipt.delta leaseReceiptActualDelta,
 accept_receipt.command leaseAcceptCommand,accept_receipt.version leaseAcceptVersion,accept_receipt.world_ms leaseAcceptWorldMs,accept_receipt.delta leaseAcceptActualDelta,
 prev.revision priorRevision,prev.head_digest priorHeadDigest`;
const joins=`LEFT JOIN society_receipts receipt ON receipt.actor=e.receipt_actor AND receipt.request_id=e.receipt_request_id
 LEFT JOIN society_receipts lease_receipt ON lease_receipt.actor=e.lease_receipt_actor AND lease_receipt.request_id=e.lease_receipt_request_id
 LEFT JOIN society_receipts accept_receipt ON accept_receipt.actor=e.lease_accept_actor AND accept_receipt.request_id=e.lease_accept_request_id
 LEFT JOIN world63_commercial_legal_event_v1 prev ON prev.legal_namespace=e.legal_namespace AND prev.sequence=e.sequence-1`;
const HEAD=`WITH world AS (${WORLD})
 SELECT ${rowFields},world.worldVersion liveWorldVersion,world.worldMs liveWorldMs,world.epoch liveEpoch,world.epochAt liveEpochAt
 FROM world63_commercial_legal_head_v1 h JOIN world63_commercial_legal_event_v1 e
 ON e.legal_namespace=h.legal_namespace AND e.sequence=h.sequence AND e.revision=h.revision AND e.head_digest=h.head_digest
 ${joins} CROSS JOIN world WHERE h.legal_namespace=?1`;
const HEAD_FENCE=`WITH world AS (${WORLD_BYTES}) SELECT h.legal_namespace namespace,h.sequence,h.revision,h.head_digest headDigest,
 world.worldVersion liveWorldVersion,world.worldMs liveWorldMs,world.epoch liveEpoch,world.epochAt liveEpochAt,world.worldBody worldBody
 FROM world63_commercial_legal_head_v1 h CROSS JOIN world WHERE h.legal_namespace=?1`;
// Prospective read-only original-authority views; they do NOT exist on the
// current site. Only a real separately authorized legal/finance/viewer owner
// may provide these as views of its original durable permissions. No DDL,
// binding, writer, or fallback to address/housing scopes is included.
const AUTHORITY_FENCE=`WITH wanted AS (SELECT json_extract(value,'$.domain') domain,json_extract(value,'$.keyId') keyId,json_extract(value,'$.grantId') grantId,json_extract(value,'$.grantHash') grantHash FROM json_each(?1))
 SELECT f.legal_namespace namespace,f.domain,f.key_id keyId,f.grant_id grantId,f.grant_hash grantHash,f.authorization_revision authorizationRevision,f.revocation_revision revocationRevision,f.authority_row_digest authorityRowDigest,f.read_allowed readAllowed
 FROM wanted w JOIN world63_commercial_original_authority_fence_v3 f ON f.domain=w.domain AND f.key_id=w.keyId AND f.grant_id=w.grantId AND f.grant_hash=w.grantHash AND f.legal_namespace=?2`;
const VIEWER_FENCE=`SELECT legal_namespace namespace,viewer_scope viewerScope,district,world_version worldVersion,world_body_digest worldBodyDigest,epoch_id epoch,epoch_at epochAt,elapsed_ms elapsedMs,elapsed_authority_anchor elapsedAuthorityAnchor,map_revision mapRevision,map_manifest_digest mapManifestDigest,authorization_revision authorizationRevision,revocation_revision revocationRevision,authority_row_digest authorityRowDigest,read_allowed readAllowed
 FROM world63_commercial_original_viewer_fence_v3 WHERE legal_namespace=?1 AND viewer_scope=?2`;
const requestedKeys=['rightId','unitId','offerId','occupancyRevision'];
const EVIDENCE=`WITH world AS (${WORLD}), wanted AS (
 SELECT json_extract(value,'$.rightId') rightId,json_extract(value,'$.unitId') unitId,
 json_extract(value,'$.offerId') offerId,json_extract(value,'$.occupancyRevision') occupancyRevision FROM json_each(?2)
 ), current_head AS (SELECT * FROM world63_commercial_legal_head_v1 WHERE legal_namespace=?1 AND sequence=?3 AND revision=?4 AND head_digest=?5)
 SELECT ${rowFields},world.worldVersion liveWorldVersion,world.worldMs liveWorldMs,world.epoch liveEpoch,world.epochAt liveEpochAt,
   pu.key_kind publicUnitKind,pu.subject_id publicUnitSubject,pu.subject_revision publicUnitSubjectRevision,pu.allocated_sequence publicUnitAllocated,pu_event.legal_building_id publicUnitAllocatedBuilding,
   po.key_kind publicOfferKind,po.subject_id publicOfferSubject,po.subject_revision publicOfferSubjectRevision,po.allocated_sequence publicOfferAllocated,po_event.legal_building_id publicOfferAllocatedBuilding,
   pv.key_kind publicRevisionKind,pv.subject_id publicRevisionSubject,pv.subject_revision publicRevisionSubjectRevision,pv.allocated_sequence publicRevisionAllocated,pv_event.legal_building_id publicRevisionAllocatedBuilding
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

// Independently read ALL relevant signed legal history, not a latest-ID
// query that can be bypassed by changing an alias or falsely claiming end.
const historyWant=`wanted AS (SELECT json_extract(value,'$.legalBuildingId') building,json_extract(value,'$.legalLandId') land,value FROM json_each(?2)),
 map_aliases AS (SELECT DISTINCT a.value aliasId FROM wanted w,json_each(w.value,'$.aliases') a)`;
const HISTORY=`WITH world AS (${WORLD}),${historyWant},
 building_ids AS (SELECT e.sequence FROM (SELECT DISTINCT building FROM wanted) w JOIN world63_commercial_legal_event_v1 e INDEXED BY world63_commercial_legal_event_property_v1 ON e.legal_namespace=?1 AND e.legal_building_id=w.building AND e.sequence<=?3 LIMIT 513),
 land_ids AS (SELECT e.sequence FROM (SELECT DISTINCT land FROM wanted) w JOIN world63_commercial_legal_event_v1 e INDEXED BY world63_commercial_legal_event_land_v1 ON e.legal_namespace=?1 AND e.legal_land_id=w.land AND e.sequence<=?3 LIMIT 513),
 map_ids AS (SELECT e.sequence FROM map_aliases a JOIN world63_commercial_legal_event_v1 e INDEXED BY world63_commercial_legal_event_map_v1 ON e.legal_namespace=?1 AND e.current_building_id=a.aliasId AND e.sequence<=?3 LIMIT 513),
 event_ids AS (SELECT sequence FROM building_ids UNION SELECT sequence FROM land_ids UNION SELECT sequence FROM map_ids)
 SELECT ${rowFields},world.worldVersion liveWorldVersion,world.worldMs liveWorldMs,world.epoch liveEpoch,world.epochAt liveEpochAt
 FROM event_ids i JOIN world63_commercial_legal_event_v1 e ON e.legal_namespace=?1 AND e.sequence=i.sequence
 ${joins} CROSS JOIN world ORDER BY e.sequence LIMIT 513`;
const ALIASES=`WITH ${historyWant},
 building_alias AS (SELECT x.map_building_id FROM (SELECT DISTINCT building FROM wanted) w JOIN world63_commercial_legal_map_alias_v1 x INDEXED BY world63_commercial_legal_alias_property_v1 ON x.legal_namespace=?1 AND x.legal_building_id=w.building LIMIT 513),
 land_alias AS (SELECT x.map_building_id FROM (SELECT DISTINCT land FROM wanted) w JOIN world63_commercial_legal_map_alias_v1 x INDEXED BY world63_commercial_legal_alias_land_v1 ON x.legal_namespace=?1 AND x.legal_land_id=w.land LIMIT 513),
 exact_alias AS (SELECT x.map_building_id FROM map_aliases a JOIN world63_commercial_legal_map_alias_v1 x ON x.map_building_id=a.aliasId LIMIT 513),
 alias_ids AS (SELECT map_building_id FROM building_alias UNION SELECT map_building_id FROM land_alias UNION SELECT map_building_id FROM exact_alias)
 SELECT x.map_building_id mapBuildingId,x.legal_namespace legalNamespace,x.legal_building_id legalBuildingId,x.legal_land_id legalLandId,
 x.first_map_revision firstMapRevision,x.first_map_manifest_digest firstMapManifestDigest,x.alias_source_ref aliasSourceRef,x.alias_source_digest aliasSourceDigest,
 x.allocated_sequence allocatedSequence FROM alias_ids i JOIN world63_commercial_legal_map_alias_v1 x ON x.map_building_id=i.map_building_id LIMIT 513`;
const eventKinds=Object.freeze(['register-title','transition-title','transition-unit','transition-vacancy','transition-offer','transition-lease','revoke-right','attest-epoch-continuity','register-public-key','register-map-alias']);
const eventFields=Object.freeze(['domain','namespace','sequence','previousRevision','previousHeadDigest','eventKind',
 'legalBuildingId','district','epoch','epochAt','worldVersion','worldMs','elapsedMs','worldBodyDigest','elapsedAuthorityAnchor',
 'mapRevision','mapManifestDigest','issuerKeyId','issuerGrantId','issuerGrantHash','receiptType','receiptActor','receiptRequestId',
 'leaseState','leaseId','leaseContractDigest','leaseReceiptActor','leaseReceiptRequestId','leaseReceiptHash','leaseReceiptDelta','leaseAcceptActor','leaseAcceptRequestId','leaseAcceptHash','decision','assertion','publicKeyAllocations','aliasAllocations']);
const eventRowFields=Object.freeze(['namespace','sequence','previousRevision','previousHeadDigest','eventKind','legalBuildingId','district','epoch','epochAt',
 'worldVersion','worldMs','elapsedMs','worldBodyDigest','elapsedAuthorityAnchor','mapRevision','mapManifestDigest','issuerKeyId','issuerGrantId','issuerGrantHash','receiptActor','receiptRequestId',
 'leaseState','leaseId','leaseContractDigest','leaseReceiptActor','leaseReceiptRequestId','leaseReceiptHash','leaseReceiptDelta','leaseAcceptActor','leaseAcceptRequestId','leaseAcceptHash']);
const decisionFields=Object.freeze(['legalNamespace','legalBuildingId','landId','buildingId','district','rightId',
 'holderKind','holderId','rightState','canLet','registeredEpoch','registeredEpochAt','attestedEpoch','attestedEpochAt',
 'continuityRef','continuityDigest','sourceRef','sourceDigest','sourceRevision','rightStartsAt','rightEndsAt','decisionRef','decisionDigest','aliasInventory','aliasInventoryDigest','aliasInventoryComplete']);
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

const aliasFields=Object.freeze(['mapBuildingId','legalNamespace','legalBuildingId','legalLandId','firstMapRevision','firstMapManifestDigest','aliasSourceRef','aliasSourceDigest']);
const keyAllocationFields=Object.freeze(['publicKey','keyKind','subjectId','subjectRevision','legalBuildingId']);
const validAlias=(a,d)=>exact(a,aliasFields)&&id(a.mapBuildingId)&&a.legalNamespace===d.legalNamespace&&a.legalBuildingId===d.legalBuildingId&&a.legalLandId===d.landId&&
 id(a.firstMapRevision)&&digest(a.firstMapManifestDigest)&&ref(a.aliasSourceRef)&&digest(a.aliasSourceDigest);
const exactAlias=(a,b)=>sameFields(a,b,aliasFields);
function historicalAliasesRetained(relevant,latest,allocations){
 for(const h of relevant){
   const original=h.proof.payload;
   for(const alias of original.decision.aliasInventory){
     if(!latest.some(x=>exactAlias(x,alias))||!allocations.some(x=>exactAlias(x,alias)))return false;
   }
   for(const alias of original.aliasAllocations){
     const actual=allocations.find(x=>exactAlias(x,alias));
     if(!latest.some(x=>exactAlias(x,alias))||!actual||actual.allocatedSequence!==h.row.sequence)return false;
   }
 }
 return true;
}
const validPublicAllocation=(a,p)=>exact(a,keyAllocationFields)&&publicId(a.publicKey)&&['unit','offer','offer-revision'].includes(a.keyKind)&&id(a.subjectId)&&
 (a.keyKind==='offer-revision'?id(a.subjectRevision):a.subjectRevision==='')&&a.legalBuildingId===p.legalBuildingId;
function validAllocations(p){
 return Array.isArray(p.publicKeyAllocations)&&p.publicKeyAllocations.length<=3&&
  p.publicKeyAllocations.every(a=>validPublicAllocation(a,p))&&new Set(p.publicKeyAllocations.map(a=>a.publicKey)).size===p.publicKeyAllocations.length&&
  (p.eventKind==='register-public-key'?p.publicKeyAllocations.length>0:p.publicKeyAllocations.length===0)&&
  Array.isArray(p.aliasAllocations)&&p.aliasAllocations.length<=16&&p.aliasAllocations.every(a=>validAlias(a,p.decision)&&p.decision.aliasInventory.some(x=>exactAlias(x,a)))&&
  new Set(p.aliasAllocations.map(a=>a.mapBuildingId)).size===p.aliasAllocations.length&&
  (p.eventKind==='register-map-alias'?p.aliasAllocations.length>0:p.aliasAllocations.length===0);
}
function validDecision(d,p){
 return exact(d,decisionFields)&&d.legalNamespace===p.namespace&&d.legalBuildingId===p.legalBuildingId&&d.district===p.district&&
 [d.landId,d.buildingId,d.rightId,d.holderId,d.sourceRevision,d.registeredEpoch].every(id)&&
 ['person','legal-entity','public-body'].includes(d.holderKind)&&['active','revoked'].includes(d.rightState)&&
 typeof d.canLet==='boolean'&&(d.rightState==='active'||d.canLet===false)&&
 nat(d.registeredEpochAt)&&d.attestedEpoch===p.epoch&&d.attestedEpochAt===p.epochAt&&
 [d.continuityRef,d.sourceRef,d.decisionRef].every(ref)&&[d.continuityDigest,d.sourceDigest,d.decisionDigest].every(digest)&&
 nat(d.rightStartsAt)&&(d.rightEndsAt===null||pos(d.rightEndsAt)&&d.rightStartsAt<d.rightEndsAt)&&
 d.aliasInventoryComplete===true&&digest(d.aliasInventoryDigest)&&Array.isArray(d.aliasInventory)&&d.aliasInventory.length>0&&d.aliasInventory.length<=64&&
 d.aliasInventory.every(a=>validAlias(a,d))&&new Set(d.aliasInventory.map(a=>a.mapBuildingId)).size===d.aliasInventory.length&&d.aliasInventory.some(a=>a.mapBuildingId===d.buildingId);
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
const leaseRefFields=Object.freeze(['leaseId','leaseContractDigest','leaseReceiptActor','leaseReceiptRequestId','leaseReceiptHash','leaseReceiptDelta','leaseAcceptActor','leaseAcceptRequestId','leaseAcceptHash']);
const validLeaseEvent=r=>['unknown','none'].includes(r.leaseState)?
 leaseRefFields.every(k=>r[k]===null)&&r.leaseReceiptCommand===null&&r.leaseAcceptCommand===null:
 ['active','ended'].includes(r.leaseState)&&[r.leaseId,r.leaseReceiptActor,r.leaseReceiptRequestId,r.leaseAcceptActor,r.leaseAcceptRequestId].every(id)&&
 [r.leaseContractDigest,r.leaseReceiptHash,r.leaseAcceptHash].every(digest)&&actualDelta(r.leaseReceiptDelta)&&
 r.leaseReceiptActualDelta===r.leaseReceiptDelta&&actualDelta(r.leaseAcceptActualDelta)&&
 ['leaseReceiptVersion','leaseAcceptVersion'].every(k=>pos(r[k]))&&['leaseReceiptWorldMs','leaseAcceptWorldMs'].every(k=>nat(r[k]))&&
 typeof r.leaseReceiptCommand==='string'&&typeof r.leaseAcceptCommand==='string'&&
 (r.leaseState==='active'?r.leaseReceiptActor===r.leaseAcceptActor&&r.leaseReceiptRequestId===r.leaseAcceptRequestId&&r.leaseReceiptHash===r.leaseAcceptHash:
  !(r.leaseReceiptActor===r.leaseAcceptActor&&r.leaseReceiptRequestId===r.leaseAcceptRequestId)&&r.leaseReceiptHash!==r.leaseAcceptHash);
const canonical=(s,max)=>{if(typeof s!=='string'||s.length>max||utf(s).byteLength>max)throw Error('invalid signed original legal record');const p=JSON.parse(s);if(JSON.stringify(p)!==s)throw Error('noncanonical signed original legal record');return p};
const sameExactScope=(a,b)=>exact(a,Object.keys(b))&&sameFields(a,b,Object.keys(b));
const epochFields=Object.freeze(['epoch','epochAt','epochOrdinal']);
function actualEpochChain(rows,s){
 if(!Array.isArray(rows)||rows.length<1||rows.length>2||rows.some((r,i)=>!exact(r,epochFields)||r.epochOrdinal!==i+1||
  r.epoch!=='national-initial-world.formal.v'+(i+1)||!nat(r.epochAt)))return null;
 const last=rows.at(-1);if(last.epoch!==s.epoch||last.epochAt!==s.epochAt)return null;
 return Object.freeze(rows.map(r=>copy(r,epochFields)));
}
const epochOrdinal=(chain,epoch,at)=>chain.find(r=>r.epoch===epoch&&r.epochAt===at)?.epochOrdinal??null;
function strictlyBeforeEpochPoint(earlier,later,chain){
 const a=epochOrdinal(chain,earlier.epoch,earlier.epochAt),b=epochOrdinal(chain,later.epoch,later.epochAt);
 if(a===null||b===null||a>b)return false;
 // v1->v2 is checked against actual original predecessor receipts. Do not
 // compare reset world versions or display calendar across epochs.
 if(a<b)return b===a+1;
 // Same committed world version does not prove receipt order. Fail closed.
 return earlier.worldVersion<later.worldVersion&&earlier.elapsedMs<=later.elapsedMs;
}
const authorityStampFields=Object.freeze(['namespace','domain','keyId','grantId','grantHash','authorizationRevision','revocationRevision','authorityRowDigest','readAllowed']);
const viewerStampFields=Object.freeze(['namespace','viewerScope','district','worldVersion','worldBodyDigest','epoch','epochAt','elapsedMs','elapsedAuthorityAnchor','mapRevision','mapManifestDigest','authorizationRevision','revocationRevision','authorityRowDigest','readAllowed']);
const validRevisionFields=x=>x&&[x.authorizationRevision,x.revocationRevision,x.authorityRowDigest].every(digest);
const grantKey=x=>JSON.stringify([x.namespace,x.domain,x.keyId,x.grantId,x.grantHash]);
function rememberGrant(ctx,issuer,domain,keyId,grantId,grantHash){
 if(!issuer||issuer.authorityDb!==ctx.db||issuer.verifiedOriginalGrantRevision!==true||issuer.currentReadAllowed!==true||!validRevisionFields(issuer))return false;
 const stamp=Object.freeze({namespace:ctx.namespace,domain,keyId,grantId,grantHash,authorizationRevision:issuer.authorizationRevision,revocationRevision:issuer.revocationRevision,authorityRowDigest:issuer.authorityRowDigest,readAllowed:1});
 const key=grantKey(stamp),old=ctx.grants.get(key);
 if(old&&!sameFields(old,stamp,authorityStampFields))return false;
 ctx.grants.set(key,stamp);
 return true;
}
function finalGrantRowsMatch(rows,grants){
 if(!Array.isArray(rows)||rows.length!==grants.length)return false;
 const actual=new Map();
 for(const x of rows){
   if(!exact(x,authorityStampFields)||!validRevisionFields(x)||x.readAllowed!==1||actual.has(grantKey(x)))return false;
   actual.set(grantKey(x),x);
 }
 return grants.every(x=>sameFields(actual.get(grantKey(x)),x,authorityStampFields));
}
function validEventRow(r,s,source,historical,chain){
 if(!r||r.namespace!==source.namespace||!pos(r.sequence)||r.sequence>source.sequence||!digest(r.revision)||!digest(r.headDigest)||
  !id(r.legalBuildingId)||!id(r.district)||!eventKinds.includes(r.eventKind)||!id(r.epoch)||!nat(r.epochAt)||
  !pos(r.worldVersion)||!nat(r.worldMs)||!nat(r.elapsedMs)||!digest(r.worldBodyDigest)||!digest(r.elapsedAuthorityAnchor)||
  !id(r.mapRevision)||!digest(r.mapManifestDigest)||![r.issuerKeyId,r.issuerGrantId,r.receiptActor,r.receiptRequestId].every(id)||!digest(r.issuerGrantHash)||
  !validLeaseEvent(r)||typeof r.receiptCommand!=='string'||r.receiptDelta!==0||r.receiptVersion!==r.worldVersion||r.receiptWorldMs!==r.worldMs||
  !(r.sequence===1?r.previousRevision===null&&r.previousHeadDigest===null&&r.priorRevision===null&&r.priorHeadDigest===null:
    digest(r.previousRevision)&&digest(r.previousHeadDigest)&&r.previousRevision===r.priorRevision&&r.previousHeadDigest===r.priorHeadDigest)||
  !hexSignature(r.signature)||!live(r,s))return false;
 const eventOrdinal=epochOrdinal(chain,r.epoch,r.epochAt),currentOrdinal=epochOrdinal(chain,s.epoch,s.epochAt);
 if(eventOrdinal===null||currentOrdinal===null||eventOrdinal>currentOrdinal)return false;
 const sameEpoch=eventOrdinal===currentOrdinal;
 // A historical original contract/title is not erased by a later epoch reset.
 // For another epoch its actual signed historical grant/receipt must be
 // verified below; do not equate its calendar/version to the current epoch.
 if(!sameEpoch)return historical===true&&eventOrdinal===currentOrdinal-1;
 return r.worldVersion<=s.worldVersion&&r.elapsedMs<=s.elapsedMs&&
  (r.worldVersion!==s.worldVersion||r.worldBodyDigest===s.worldBodyDigest&&r.worldMs===s.worldMs&&r.elapsedAuthorityAnchor===s.elapsedAuthorityAnchor);
}
function allocation(r,prefix,kind,subject,revision){
 return r[prefix+'Kind']===kind&&r[prefix+'Subject']===subject&&r[prefix+'SubjectRevision']===revision&&
  r[prefix+'AllocatedBuilding']===r.legalBuildingId&&pos(r[prefix+'Allocated'])&&r[prefix+'Allocated']<=r.sequence;
}

const leaseEnvelopeFields=Object.freeze(['domain','payload','keyId','signature']);
const leasePayloadFields=Object.freeze(['source','type','state','contractId','contractDigest','legalNamespace','legalBuildingId','legalLandId',
 'unitId','rightId','tenantFirmId','actor','requestId','epoch','epochAt','worldVersion','worldMs','elapsedMs','elapsedAuthorityAnchor','delta','mapBuildingId','mapRevision','mapManifestDigest',
 'financeGrantId','financeGrantHash','acceptActor','acceptRequestId','acceptPayloadHash','closureRef','closureDigest','closureEligible','rightsReleased','originalFinanceSettlementVerified']);
const historyProofRowFields=Object.freeze([...eventRowFields,'revision','headDigest','legalLandId','currentBuildingId','titleRightId','titleState','decisionRef','decisionDigest',
 ...requestedKeys,'signedJson','signature','receiptCommand','receiptDelta','receiptVersion','receiptWorldMs','leaseReceiptCommand','leaseReceiptVersion','leaseReceiptWorldMs','leaseReceiptActualDelta',
 'leaseAcceptCommand','leaseAcceptVersion','leaseAcceptWorldMs','leaseAcceptActualDelta','priorRevision','priorHeadDigest','liveWorldVersion','liveWorldMs','liveEpoch','liveEpochAt']);
const contractFields=Object.freeze(['contractId','contractDigest','legalNamespace','legalBuildingId','legalLandId','unitId','rightId','tenantFirmId']);
const legalReceiptFields=Object.freeze(['domain','type','namespace','sequence','revision','headDigest','eventPayloadHash','issuerGrantId','issuerGrantHash',
 'actor','requestId','epoch','epochAt','worldVersion','worldMs','elapsedMs','worldBodyDigest','elapsedAuthorityAnchor','mapRevision','mapManifestDigest','delta']);
function validLeasePayload(p,r,kind,prefix){
 const actualActor=prefix==='accept'?r.leaseAcceptActor:r.leaseReceiptActor,actualRequest=prefix==='accept'?r.leaseAcceptRequestId:r.leaseReceiptRequestId;
 return exact(p,leasePayloadFields)&&p.source===leaseDomain&&p.type===leaseReceiptTypes[kind]&&p.state===kind&&
 p.contractId===r.leaseId&&p.contractDigest===r.leaseContractDigest&&p.legalNamespace===r.namespace&&p.legalBuildingId===r.legalBuildingId&&p.legalLandId===r.legalLandId&&
 [p.unitId,p.rightId,p.tenantFirmId,p.epoch,p.mapBuildingId,p.mapRevision,p.financeGrantId].every(id)&&p.actor===actualActor&&p.requestId===actualRequest&&
 nat(p.epochAt)&&pos(p.worldVersion)&&nat(p.worldMs)&&nat(p.elapsedMs)&&[p.elapsedAuthorityAnchor,p.mapManifestDigest,p.financeGrantHash].every(digest)&&
 p.worldVersion===(prefix==='accept'?r.leaseAcceptVersion:r.leaseReceiptVersion)&&p.worldMs===(prefix==='accept'?r.leaseAcceptWorldMs:r.leaseReceiptWorldMs)&&
 actualDelta(p.delta)&&p.delta===(prefix==='accept'?r.leaseAcceptActualDelta:r.leaseReceiptActualDelta)&&p.originalFinanceSettlementVerified===true&&
 (kind==='active'?p.acceptActor===null&&p.acceptRequestId===null&&p.acceptPayloadHash===null&&p.closureRef===null&&p.closureDigest===null&&p.closureEligible===false&&p.rightsReleased===false:
 p.acceptActor===r.leaseAcceptActor&&p.acceptRequestId===r.leaseAcceptRequestId&&p.acceptPayloadHash===r.leaseAcceptHash&&ref(p.closureRef)&&digest(p.closureDigest)&&p.closureEligible===true&&p.rightsReleased===true);
}
async function verifyLeaseReceipt(r,kind,prefix,source,readTrustedLeaseIssuer,current,ctx,acceptance=null){
 const raw=prefix==='accept'?r.leaseAcceptCommand:r.leaseReceiptCommand,expectedHash=prefix==='accept'?r.leaseAcceptHash:r.leaseReceiptHash;
 const envelope=canonical(raw,32*1024),p=envelope.payload;
 if(!exact(envelope,leaseEnvelopeFields)||envelope.domain!==leaseDomain||!id(envelope.keyId)||!hexSignature(envelope.signature)||
   !validLeasePayload(p,r,kind,prefix)||!strictlyBeforeEpochPoint(p,r,ctx.epochs)||
   (kind==='ended'&&(!acceptance||!strictlyBeforeEpochPoint(acceptance.payload,p,ctx.epochs))))return failed();
 const receiptHash=await sha(raw);if(!current()||receiptHash!==expectedHash)return failed();
 const payloadHash=await sha(JSON.stringify(p));if(!current())return failed();
 const receiptOrdinal=epochOrdinal(ctx.epochs,p.epoch,p.epochAt),legalOrdinal=epochOrdinal(ctx.epochs,r.epoch,r.epochAt);
 const acceptOrdinal=acceptance?epochOrdinal(ctx.epochs,acceptance.payload.epoch,acceptance.payload.epochAt):null;
 const crossEpoch=receiptOrdinal!==legalOrdinal||acceptance&&acceptOrdinal!==receiptOrdinal;
 const scope=Object.freeze({domain:leaseDomain,namespace:r.namespace,operation:kind,legalBuildingId:r.legalBuildingId,legalLandId:r.legalLandId,
  contractId:p.contractId,contractDigest:p.contractDigest,unitId:p.unitId,rightId:p.rightId,tenantFirmId:p.tenantFirmId,actor:p.actor,requestId:p.requestId,
  epoch:p.epoch,epochAt:p.epochAt,worldVersion:p.worldVersion,worldMs:p.worldMs,elapsedMs:p.elapsedMs,elapsedAuthorityAnchor:p.elapsedAuthorityAnchor,delta:p.delta,
  mapBuildingId:p.mapBuildingId,mapRevision:p.mapRevision,mapManifestDigest:p.mapManifestDigest,financeGrantId:p.financeGrantId,financeGrantHash:p.financeGrantHash,receiptHash,payloadHash,
  acceptActor:p.acceptActor,acceptRequestId:p.acceptRequestId,acceptPayloadHash:p.acceptPayloadHash,closureRef:p.closureRef,closureDigest:p.closureDigest,
  legalEventEpoch:r.epoch,legalEventEpochAt:r.epochAt,legalEventWorldVersion:r.worldVersion,legalEventElapsedMs:r.elapsedMs,
  receiptEpochOrdinal:receiptOrdinal,legalEpochOrdinal:legalOrdinal,acceptEpochOrdinal:acceptOrdinal,
  acceptEpoch:acceptance?.payload.epoch??null,acceptEpochAt:acceptance?.payload.epochAt??null,acceptWorldVersion:acceptance?.payload.worldVersion??null,acceptElapsedMs:acceptance?.payload.elapsedMs??null,
  requiresOriginalEpochPredecessor:!!crossEpoch,sourceHeadRevision:source.revision,sourceHeadDigest:source.headDigest});
 const issuer=await readTrustedLeaseIssuer(envelope.keyId,scope),verificationKey=issuer?.publicKey;
 if(!current()||issuer?.valid!==true||issuer.domain!==leaseDomain||issuer.verifiedOriginalLeaseTransaction!==true||
   issuer.verifiedOriginalReceipt!==true||issuer.verifiedOriginalContractIdentity!==true||issuer.verifiedHistoricalGrantAtReceipt!==true||issuer.revocationVerified!==true||
   issuer.grantId!==p.financeGrantId||issuer.grantHash!==p.financeGrantHash||!sameExactScope(issuer.authorizedScope,scope)||
   (kind==='ended'&&(issuer.verifiedActualClosureEligibility!==true||issuer.verifiedRightsReleased!==true||issuer.verifiedOriginalAcceptance!==true))||
   (crossEpoch&&issuer.verifiedOriginalEpochPredecessor!==true)||
   !rememberGrant(ctx,issuer,leaseDomain,envelope.keyId,p.financeGrantId,p.financeGrantHash)||
   !isCryptoKey(verificationKey,'Ed25519','public','verify'))return failed();
 if(!await crypto.subtle.verify('Ed25519',verificationKey,hex(envelope.signature),utf(JSON.stringify([leaseDomain,envelope.keyId,p])))||!current())return failed();
 return Object.freeze({payload:Object.freeze({...p}),receiptHash,payloadHash});
}
async function verifyTenure(r,source,readTrustedLeaseIssuer,current,ctx){
 if(['unknown','none'].includes(r.leaseState))return Object.freeze({state:r.leaseState});
 const accept=await verifyLeaseReceipt(r,'active','accept',source,readTrustedLeaseIssuer,current,ctx);
 if(!accept||!current())return failed();
 if(r.leaseState==='active')return Object.freeze({state:'active',accept});
 const closed=await verifyLeaseReceipt(r,'ended','receipt',source,readTrustedLeaseIssuer,current,ctx,accept);
 if(!closed||!current()||!sameFields(accept.payload,closed.payload,contractFields)||
   closed.payload.acceptActor!==accept.payload.actor||closed.payload.acceptRequestId!==accept.payload.requestId||closed.payload.acceptPayloadHash!==accept.receiptHash)return failed();
 // Both actual finance receipts must be strictly prior to the legal event;
 // closure itself is strictly after acceptance in original epoch/version order.
 if(!strictlyBeforeEpochPoint(accept.payload,closed.payload,ctx.epochs)||!strictlyBeforeEpochPoint(closed.payload,r,ctx.epochs))return failed();
 return Object.freeze({state:'ended',accept,closed});
}
function actualLegalReceipt(r,eventPayloadHash){
 const p=canonical(r.receiptCommand,32*1024);
 const expected={domain:receiptDomain,type:receiptType,namespace:r.namespace,sequence:r.sequence,revision:r.revision,headDigest:r.headDigest,eventPayloadHash,
  issuerGrantId:r.issuerGrantId,issuerGrantHash:r.issuerGrantHash,actor:r.receiptActor,requestId:r.receiptRequestId,epoch:r.epoch,epochAt:r.epochAt,
  worldVersion:r.worldVersion,worldMs:r.worldMs,elapsedMs:r.elapsedMs,worldBodyDigest:r.worldBodyDigest,elapsedAuthorityAnchor:r.elapsedAuthorityAnchor,
  mapRevision:r.mapRevision,mapManifestDigest:r.mapManifestDigest,delta:0};
 return exact(p,legalReceiptFields)&&sameFields(p,expected,legalReceiptFields)?p:null;
}
// Prospective actual legal registrar proof. NOT the existing restricted
// address/housing signer. Both new legal and finance original grants must be
// genuine, exact event/receipt scopes, including original historical rights.
async function verifyEvent(r,s,source,readTrustedIssuer,readTrustedLeaseIssuer,current,issuers,ctx,historical=false){
 if(!validEventRow(r,s,source,historical,ctx.epochs)||!current())return failed();
 const p=canonical(r.signedJson,32*1024);
 if(!exact(p,eventFields)||p.domain!==commercialLegalDomain||p.receiptType!==receiptType||!sameFields(p,r,eventRowFields)||
    !validDecision(p.decision,p)||!validAllocations(p)||p.decision.landId!==r.legalLandId||p.decision.buildingId!==r.currentBuildingId||
    p.decision.rightId!==r.titleRightId||p.decision.rightState!==r.titleState||p.decision.decisionRef!==r.decisionRef||p.decision.decisionDigest!==r.decisionDigest||
    p.assertion!==null&&!validAssertion(p.assertion,p))return failed();
 if(p.assertion===null){if([r.rightId,r.unitId,r.offerId,r.occupancyRevision].some(x=>x!==null))return failed()}
 else if(!sameFields(p.assertion,r,requestedKeys))return failed();
 const eventOrdinal=epochOrdinal(ctx.epochs,r.epoch,r.epochAt),registeredOrdinal=epochOrdinal(ctx.epochs,p.decision.registeredEpoch,p.decision.registeredEpochAt),
   liveOrdinal=epochOrdinal(ctx.epochs,s.epoch,s.epochAt);
 if(registeredOrdinal===null||eventOrdinal===null||liveOrdinal===null||registeredOrdinal>eventOrdinal)return failed();
 const crossEpoch=registeredOrdinal<eventOrdinal||eventOrdinal<liveOrdinal;
 const aliasHash=await sha(JSON.stringify(p.decision.aliasInventory));
 if(!current()||aliasHash!==p.decision.aliasInventoryDigest)return failed();
 const payloadHash=await sha(r.signedJson);
 const rev=await sha(JSON.stringify([commercialLegalDomain,r.signedJson,r.signature]));
 if(!current()||rev!==r.revision)return failed();
 const hd=await sha(JSON.stringify([commercialLegalDomain,'head',r.namespace,r.sequence,r.previousRevision,r.previousHeadDigest,r.revision]));
 if(!current()||hd!==r.headDigest||!actualLegalReceipt(r,payloadHash))return failed();
 const receiptHash=await sha(r.receiptCommand);
 if(!current())return failed();
 const keyScope=Object.freeze({domain:commercialLegalDomain,namespace:r.namespace,epoch:r.epoch,epochAt:r.epochAt,
   worldVersion:r.worldVersion,worldBodyDigest:r.worldBodyDigest,elapsedAuthorityAnchor:r.elapsedAuthorityAnchor,
   mapRevision:r.mapRevision,mapManifestDigest:r.mapManifestDigest,district:r.district,legalBuildingId:r.legalBuildingId,legalLandId:r.legalLandId,eventKind:r.eventKind,
   eventRevision:r.revision,eventHeadDigest:r.headDigest,eventPayloadHash:payloadHash,issuerGrantId:r.issuerGrantId,issuerGrantHash:r.issuerGrantHash,
   receiptActor:r.receiptActor,receiptRequestId:r.receiptRequestId,receiptPayloadHash:receiptHash,decisionRef:p.decision.decisionRef,decisionDigest:p.decision.decisionDigest,
   aliasInventoryDigest:aliasHash,leaseState:r.leaseState,leaseId:r.leaseId,leaseReceiptHash:r.leaseReceiptHash,leaseAcceptHash:r.leaseAcceptHash,
   offerId:p.assertion?.offerId??null,approvalDigest:p.assertion?.approvalDigest??null,vacancySourceDigest:p.assertion?.vacancySourceDigest??null,
   registeredEpochOrdinal:registeredOrdinal,eventEpochOrdinal:eventOrdinal,currentEpochOrdinal:liveOrdinal,requiresOriginalEpochPredecessor:crossEpoch,
   sourceHeadRevision:source.revision,sourceHeadDigest:source.headDigest,historical});
 const cacheKey=JSON.stringify([r.issuerKeyId,keyScope]);
 let issuer=issuers.get(cacheKey);
 if(!issuer){
   issuer=await readTrustedIssuer(r.issuerKeyId,keyScope);const verificationKey=issuer?.publicKey;
   if(!current()||issuer?.valid!==true||issuer.domain!==commercialLegalDomain||issuer.grantId!==r.issuerGrantId||issuer.grantHash!==r.issuerGrantHash||
      !sameExactScope(issuer.authorizedScope,keyScope)||issuer.verifiedOriginalDecision!==true||issuer.revocationVerified!==true||
      (historical?issuer.verifiedHistoricalGrantAtReceipt!==true:issuer.verifiedCurrentGrant!==true)||
      issuer.authorizedStableMappingVerified!==true||issuer.authorizedEpochContinuityVerified!==true||issuer.authorizedAliasInventoryComplete!==true||(crossEpoch&&issuer.verifiedOriginalEpochPredecessor!==true)||
      !rememberGrant(ctx,issuer,commercialLegalDomain,r.issuerKeyId,r.issuerGrantId,r.issuerGrantHash)||
      (p.publicKeyAllocations.length&&issuer.verifiedOriginalPublicKeyAllocation!==true)||
      (p.aliasAllocations.length&&issuer.verifiedOriginalMapAliasAllocation!==true)||
      (p.assertion!==null&&(issuer.authorizedHistoricalLeaseCheck!==true||issuer.authorizedNoConflictingTitle!==true||issuer.authorizedPublicKeyNamespaceDisjoint!==true||issuer.authorizedPublicationVerified!==true||issuer.authorizedVacancyVerified!==true))||
      !isCryptoKey(verificationKey,'Ed25519','public','verify'))return failed();
   issuer=Object.freeze({publicKey:verificationKey});issuers.set(cacheKey,issuer);
 }
 if(!await crypto.subtle.verify('Ed25519',issuer.publicKey,hex(r.signature),utf(r.signedJson))||!current())return failed();
 const tenure=await verifyTenure(r,source,readTrustedLeaseIssuer,current,ctx);
 if(!tenure||!current())return failed();
 return Object.freeze({payload:p,tenure});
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
export function createCommercialRegistrySourceOwner(db,{namespace,mapOwner,readPublishedHead,readScope,readOriginalElapsedAuthority,readOriginalViewerAuthority,readTrustedIssuer,readTrustedLeaseIssuer,cursorKey}={},authority){
 if(authority!==commercialRegistryReadAuthority||!db?.prepare||typeof db.batch!=='function'||!id(namespace)||!Object.isFrozen(mapOwner)||typeof mapOwner?.view!=='function'||
   ![readPublishedHead,readScope,readOriginalElapsedAuthority,readOriginalViewerAuthority,readTrustedIssuer,readTrustedLeaseIssuer].every(f=>typeof f==='function')||
   !isCryptoKey(cursorKey,'AES-GCM','secret','encrypt')||!isCryptoKey(cursorKey,'AES-GCM','secret','decrypt')||cursorKey.algorithm.length!==256||cursorKey.extractable!==false)
   throw Error('original commercial registry source authority unavailable');
 const pageProofs=new WeakMap();
 const currentHead=()=>fixedSource(readPublishedHead(),namespace);
 const pinScope=given=>{
   const scope=scopeCopy(given),view=mapOwner.view();
   if(!validScope(scope)||!Object.isFrozen(view)||!Object.isFrozen(view.pin)||!sameRevision(view.pin,scope.pin)||!sameScope(readScope(),scope))
     throw Error('stale original registry read scope');
   return {scope,view};
 };
 const current=(s,head,view)=>mapOwner.view()===view&&sameRevision(view.pin,s.pin)&&sameScope(readScope(),s)&&sameSource(currentHead(),head);
 // Independent actual raw world SHA plus genuine original elapsed checkpoint
 // bytes. The elapsed checkpoint may predate the current world version; no
 // forced settlement or interpretation of the displayed calendar as time.
 async function verifyWorldElapsed(s,head,view){
   if(!current(s,head,view))return null;
   const w=await db.prepare(WORLD_BYTES).first(),worldBody=w?.worldBody;
   if(!current(s,head,view)||!actualWorld(w,s)||typeof worldBody!=='string'||await sha(worldBody)!==s.worldBodyDigest||!current(s,head,view))return null;
   const p=await readOriginalElapsedAuthority(db,s);
   if(!current(s,head,view)||p?.source!=='original-committed-elapsed-authority-v1'||p.db!==db||
      p.verifiedOriginalElapsedAuthority!==true||p.verifiedCurrentReadScope!==true||p.currentWorldVersion!==s.worldVersion||p.currentWorldBodyDigest!==s.worldBodyDigest)return null;
   const rawAnchor=p.rawAnchor,anchor=canonical(rawAnchor,32*1024);
   if(!exact(anchor,['source','epoch','epochAt','elapsedMs','committedWorldVersion','checkpointId','checkpointDigest','sourceRevision'])||
      anchor.source!=='original-committed-elapsed-anchor-v1'||anchor.epoch!==s.epoch||anchor.epochAt!==s.epochAt||anchor.elapsedMs!==s.elapsedMs||
      !pos(anchor.committedWorldVersion)||anchor.committedWorldVersion>s.worldVersion||!id(anchor.checkpointId)||!digest(anchor.checkpointDigest)||!digest(anchor.sourceRevision))return null;
   return await sha(rawAnchor)===s.elapsedAuthorityAnchor&&current(s,head,view)?Object.freeze({worldBody,rawAnchor}):null;
 }
 async function openReadContext(s,head,view){
   const world=await verifyWorldElapsed(s,head,view);if(!world||!current(s,head,view))return null;
   const er=await db.prepare(EPOCH_CHAIN).all(),epochs=er?.success===true?actualEpochChain(er.results,s):null;
   if(!epochs||!current(s,head,view))return null;
   const v=await readOriginalViewerAuthority(db,s);
   if(!current(s,head,view)||v?.source!=='original-commercial-viewer-authority-v3'||v.db!==db||v.verifiedOriginalViewerScope!==true||v.currentReadAllowed!==true||
      !sameScope(v.scope,s)||!validRevisionFields(v))return null;
   const viewer=Object.freeze({namespace,viewerScope:s.viewerScope,district:s.district,worldVersion:s.worldVersion,worldBodyDigest:s.worldBodyDigest,epoch:s.epoch,epochAt:s.epochAt,elapsedMs:s.elapsedMs,elapsedAuthorityAnchor:s.elapsedAuthorityAnchor,mapRevision:s.pin.revision,mapManifestDigest:s.pin.manifestDigest,authorizationRevision:v.authorizationRevision,revocationRevision:v.revocationRevision,authorityRowDigest:v.authorityRowDigest,readAllowed:1});
   return {db,namespace,world,epochs,viewer,grants:new Map()};
 }
 async function verifyCurrentHead(s,head,view,ctx,issuers){
   const r=await db.prepare(HEAD).bind(namespace).first();
   return current(s,head,view)&&sameSource(r,head)&&!!await verifyEvent(r,s,head,readTrustedIssuer,readTrustedLeaseIssuer,()=>current(s,head,view),issuers,ctx)&&current(s,head,view);
 }
 // Last await must be ONE original D1 read-only batch. Fixed SELECTs bind
 // the actual legal head, world bytes, epoch history, private viewer and
 // every legal/finance grant revision used during async verification. There
 // is no fallback to cached flags or to caller-prepared SQL. These two
 // authority views are a prospective original-owner read contract; absent
 // actual installed authority, batch failure returns null.
 async function finalAuthorityFence(s,head,view,ctx){
   if(!current(s,head,view)||ctx.db!==db||ctx.namespace!==namespace||!ctx.grants.size)return false;
   const latest=await verifyWorldElapsed(s,head,view);
   if(!latest||latest.worldBody!==ctx.world.worldBody||latest.rawAnchor!==ctx.world.rawAnchor||!current(s,head,view))return false;
   const grants=[...ctx.grants.values()],wanted=grants.map(x=>copy(x,['domain','keyId','grantId','grantHash']));
   const batch=await db.batch([
     db.prepare(HEAD_FENCE).bind(namespace),
     db.prepare(EPOCH_CHAIN),
     db.prepare(AUTHORITY_FENCE).bind(JSON.stringify(wanted),namespace),
     db.prepare(VIEWER_FENCE).bind(namespace,s.viewerScope)
   ]);
   if(!current(s,head,view)||!Array.isArray(batch)||batch.length!==4||batch.some(x=>x?.success!==true||!Array.isArray(x.results)||x.meta?.rows_written!==undefined&&x.meta.rows_written!==0))return false;
   const [h,ep,g,v]=batch.map(x=>x.results),last=h[0],chain=actualEpochChain(ep,s);
   if(h.length!==1||!sameSource(last,head)||!live(last,s)||last.worldBody!==ctx.world.worldBody||!chain||
      JSON.stringify(chain)!==JSON.stringify(ctx.epochs)||g.length!==grants.length||v.length!==1||!exact(v[0],viewerStampFields)||
      !sameFields(v[0],ctx.viewer,viewerStampFields))return false;
   return finalGrantRowsMatch(g,grants)&&current(s,head,view);
 }
 async function readHead(given){
   try{
     const {scope:s,view}=pinScope(given),head=currentHead();
     if(!head)return failed();
     const ctx=await openReadContext(s,head,view);
     if(!ctx||!await verifyCurrentHead(s,head,view,ctx,new Map())||!await finalAuthorityFence(s,head,view,ctx))return failed();
     return Object.freeze({...head,scope:s});
   }catch{return failed()}
 }
 async function readHistory(candidates,s,head,view,issuers,verified,ctx){
   if(!candidates.length)return [];
   const desired=candidates.map(({row,proof})=>({legalBuildingId:row.legalBuildingId,legalLandId:row.legalLandId,
     aliases:proof.payload.decision.aliasInventory.map(x=>x.mapBuildingId)}));
   if(desired.reduce((n,r)=>n+r.aliases.length,0)>MAX_ALIASES)return null;
   const input=JSON.stringify(desired);
   const history=await db.prepare(HISTORY).bind(namespace,input,head.sequence).all();
   if(!current(s,head,view)||history?.success!==true||!Array.isArray(history.results)||history.results.length>MAX_HISTORY)return null;
   const aliases=await db.prepare(ALIASES).bind(namespace,input).all();
   if(!current(s,head,view)||aliases?.success!==true||!Array.isArray(aliases.results)||aliases.results.length>MAX_ALIASES||
      new Set(aliases.results.map(x=>x.mapBuildingId)).size!==aliases.results.length)return null;
   const seen=new Set(),all=[],contractIdentity=new Map();let lastSequence=0;
   for(const row of history.results){
     if(seen.has(row.sequence)||row.sequence<=lastSequence)return null;seen.add(row.sequence);lastSequence=row.sequence;
     const known=verified.get(row.sequence);
     // Reuse already verified exact current event only if every original
     // immutable receipt/signature/row field still agrees during history read.
     let proof;
     if(known){
       if(!sameFields(row,known.row,historyProofRowFields))return null;
       proof=known.proof;
     }else proof=await verifyEvent(row,s,head,readTrustedIssuer,readTrustedLeaseIssuer,()=>current(s,head,view),issuers,ctx,true);
     if(!proof||!current(s,head,view))return null;
     if(proof.tenure.accept){
       const a=proof.tenure.accept.payload,key=JSON.stringify([a.legalNamespace,a.legalBuildingId,a.legalLandId,a.contractDigest]);
       if(contractIdentity.has(a.contractId)&&contractIdentity.get(a.contractId)!==key)return null;
       contractIdentity.set(a.contractId,key);
     }
     all.push({row,proof});verified.set(row.sequence,{row,proof});
   }
   return candidates.filter(c=>{
     const {row,proof}=c,d=proof.payload.decision,a=proof.payload.assertion,aliasIds=new Set(d.aliasInventory.map(x=>x.mapBuildingId));
     const relevant=all.filter(x=>x.row.legalBuildingId===d.legalBuildingId||x.row.legalLandId===d.landId||aliasIds.has(x.row.currentBuildingId));
     if(!relevant.some(x=>x.row.sequence===row.sequence&&x.row.revision===row.revision))return false;
     // A different legal title identity on the same land or a historical
     // map alias is not guessed distinct. This first whole-building shape
     // requires the real original legal authority to resolve that overlap.
     if(relevant.some(x=>x.row.legalBuildingId!==d.legalBuildingId||x.row.legalLandId!==d.landId||!aliasIds.has(x.row.currentBuildingId)))return false;
     const relatedAlias=aliases.results.filter(x=>x.legalBuildingId===d.legalBuildingId||x.legalLandId===d.landId||aliasIds.has(x.mapBuildingId));
     if(relatedAlias.length!==d.aliasInventory.length||relatedAlias.some(x=>x.legalNamespace!==namespace||x.legalBuildingId!==d.legalBuildingId||
       x.legalLandId!==d.landId||!d.aliasInventory.some(y=>exactAlias(x,y))||!pos(x.allocatedSequence)||x.allocatedSequence>row.sequence))return false;
     for(const x of relatedAlias){
       const alloc=verified.get(x.allocatedSequence)?.proof.payload;
       if(alloc?.eventKind!=='register-map-alias'||alloc.legalBuildingId!==d.legalBuildingId||
         !alloc.aliasAllocations.some(y=>exactAlias(x,y)))return false;
     }
     // Every historical signed alias inventory, including aliases never used
     // as that event's currentBuildingId, must remain in the latest exact
     // inventory AND the actual immutable registered allocation. A missing
     // historic alias cannot be silently hidden by shrinking the latest list.
     if(!historicalAliasesRetained(relevant,d.aliasInventory,relatedAlias))return false;
     const keyRefs=[['publicUnit','unit',a.unitId,'',a.publicUnitId],['publicOffer','offer',a.offerId,'',a.publicOfferId],
       ['publicRevision','offer-revision',a.offerId,a.offerRevision,a.publicOfferRevision]];
     for(const [prefix,kind,subject,revision,key] of keyRefs){
       if(!allocation(row,prefix,kind,subject,revision))return false;
       const alloc=verified.get(row[prefix+'Allocated'])?.proof.payload;
       if(alloc?.eventKind!=='register-public-key'||alloc.legalBuildingId!==d.legalBuildingId||
          !alloc.publicKeyAllocations.some(x=>x.publicKey===key&&x.keyKind===kind&&x.subjectId===subject&&x.subjectRevision===revision))return false;
     }
     // No mere "ended" DB flag can release an original contract. Every
     // historic active ID must have its exact signed original acceptance and
     // a later true signed end of THAT SAME contract/receipt/rights. A
     // repeated acceptance after end cannot reopen a closed legal ID.
     const contracts=new Map();
     for(const x of relevant){
       const t=x.proof.tenure;if(t.state==='unknown'||t.state==='none')continue;
       if(!aliasIds.has(t.accept.payload.mapBuildingId)||t.closed&&!aliasIds.has(t.closed.payload.mapBuildingId))return false;
       const id=t.accept.payload.contractId,old=contracts.get(id);
       if(t.state==='active'){
         if(old&&(old.closed||old.accept.receiptHash!==t.accept.receiptHash||!sameFields(old.accept.payload,t.accept.payload,contractFields)))return false;
         if(!old)contracts.set(id,{accept:t.accept,closed:null});
       }else{
         if(!old||old.accept.receiptHash!==t.accept.receiptHash||!sameFields(old.accept.payload,t.accept.payload,contractFields)||
           old.closed&&old.closed.receiptHash!==t.closed.receiptHash)return false;
         if(!old.closed)old.closed=t.closed;
       }
     }
     return [...contracts.values()].every(x=>!!x.closed);
   });
 }
 async function readEvidence(requested,given,source){
   try{
     const {scope:s,view}=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!current(s,head,view)||!Array.isArray(requested)||requested.length>128||
       requested.some(r=>!exact(r,requestedKeys)||!offerId(r.offerId)||![r.rightId,r.unitId,r.occupancyRevision].every(id))||
       new Set(requested.map(r=>r.offerId)).size!==requested.length)return failed();
     const wanted=Object.freeze(requested.map(r=>copy(r,requestedKeys))),byOffer=new Map(wanted.map(r=>[r.offerId,r]));
     const ctx=await openReadContext(s,head,view);if(!ctx)return failed();
     if(!wanted.length){return await verifyCurrentHead(s,head,view,ctx,new Map())&&await finalAuthorityFence(s,head,view,ctx)?rememberEvidencePage(pageProofs,s,head,view,ctx,wanted,[]):failed()}
     const result=await db.prepare(EVIDENCE).bind(namespace,JSON.stringify(wanted),head.sequence,head.revision,head.headDigest,s.district).all();
     if(!current(s,head,view)||result?.success!==true||!Array.isArray(result.results)||result.results.length>wanted.length)return failed();
     const candidates=[],seen=new Set(),issuers=new Map(),verified=new Map();
     for(const row of result.results){
       if(!sameFields(byOffer.get(row.offerId),row,requestedKeys)||seen.has(row.offerId)||verified.has(row.sequence))return failed();
       seen.add(row.offerId);
       const proof=await verifyEvent(row,s,head,readTrustedIssuer,readTrustedLeaseIssuer,()=>current(s,head,view),issuers,ctx);
       if(!current(s,head,view)||!proof)return failed();
       verified.set(row.sequence,{row,proof});
       const p=proof.payload,a=p.assertion;
       if(!a||p.mapRevision!==s.pin.revision||p.mapManifestDigest!==s.pin.manifestDigest||
          a.attestedEpoch!==s.epoch||a.attestedEpochAt!==s.epochAt||a.startsAt>s.elapsedMs||s.elapsedMs>=a.endsAt||
          a.rightStartsAt>s.elapsedMs||a.rightEndsAt!==null&&(s.elapsedMs>=a.rightEndsAt||s.elapsedMs+a.periodMs>a.rightEndsAt)||
          !Number.isSafeInteger(s.elapsedMs+a.periodMs))continue;
       candidates.push({row,proof});
     }
     const attested=await readHistory(candidates,s,head,view,issuers,verified,ctx);
     if(!attested||!current(s,head,view))return failed();
     const rows=attested.map(x=>copy(x.proof.payload.assertion,assertionFields));
     if(!await verifyCurrentHead(s,head,view,ctx,issuers)||!await finalAuthorityFence(s,head,view,ctx))return failed();
     return rememberEvidencePage(pageProofs,s,head,view,ctx,wanted,rows);
   }catch{return failed()}
 }
 // The outer projection MUST call this after its final site/map/header/
 // cursor await. Only the originating private page proof can recheck the
 // complete original history/contract/alias/key grant set in one actual
 // D1 final batch. A fresh head-only verification is not equivalent.
 async function verifyEvidenceFence(proof,given,source,requested){
   try{
     const {scope:s,view}=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!current(s,head,view))return false;
     const held=consumeEvidencePage(pageProofs,proof,s,head,view,requested);
     if(!held||!current(s,head,view))return false;
     return await finalAuthorityFence(s,head,view,held.ctx)&&current(s,head,view);
   }catch{return false;}
 }
 async function sealCursor(after,given,source){
   try{
     const {scope,view}=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!offerId(after)||!current(scope,head,view))return failed();
     const bytes=utf(JSON.stringify({domain:cursorDomain,scope,source:head,after})),
       iv=crypto.getRandomValues(new Uint8Array(12)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf(cursorDomain),tagLength:128},cursorKey,bytes));
     if(!current(scope,head,view))return failed();
     const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);
     const token=b64url(packed);
     if(!/^[A-Za-z0-9_-]{64,2048}$/.test(token)||token===after)return failed();
     const end=await readHead(scope);if(!sameSource(end,head)||!current(scope,head,view))return failed();
     return Object.freeze({source:head,scope,token});
   }catch{return failed()}
 }
 async function resolveCursor(token,given,source){
   try{
     const {scope,view}=pinScope(given),head=fixedSource(source,namespace);
     if(!head||!current(scope,head,view))return failed();
     const bytes=unb64(token),raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:utf(cursorDomain),tagLength:128},cursorKey,bytes.slice(12));
     if(!current(scope,head,view))return failed();
     const p=canonical(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw),2048);
     if(!exact(p,['domain','scope','source','after'])||p.domain!==cursorDomain||!sameScope(p.scope,scope)||!sameSource(p.source,head)||!offerId(p.after)||token===p.after)return failed();
     const end=await readHead(scope);if(!sameSource(end,head)||!current(scope,head,view))return failed();
     return Object.freeze({source:head,scope,after:p.after});
   }catch{return failed()}
 }
 const owner=Object.freeze({currentHead,readHead,readEvidence,verifyEvidenceFence,sealCursor,resolveCursor});
 originalRegistryOwners.set(owner,Object.freeze({db,readScope,mapOwner}));return owner;
}
