// Candidate read owner for the future formal Commercial Property registrar.
// No HTTP route, writes, synthesized title, lease action, identity grant,
// private owner disclosure or automatic migration. Current R1254 has no
// mounted original commercial-title source or these proposed tables.
import {directory} from './storefront-lease.mjs';
import {readCurrentCommercialSites,commercialSiteReadAuthority} from './storefront-formal-source.mjs';
import {isOriginalCommercialRegistrySourceOwner} from './storefront-formal-registry-source.mjs';
import {requirePin,sameRevision,buildingSpace} from '../../site/city2d-map-contract.js';
export const commercialPropertyReadAuthority=Symbol('original commercial property read authority only');
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=160;
const offerId=v=>id(v)&&/^[A-Za-z0-9_.:/-]+$/.test(v);
const ref=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=256;
const opaque=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(v);
const cursorToken=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{64,2048}$/.test(v);
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const positive=v=>nat(v)&&v>0;
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const deny=reason=>({ok:false,reason,rows:[],complete:false,verifiedVacantCount:null,minimum:null,writes:0,authorizesLease:false});
// The real official initial-national-world receipt identifies the current
// formal epoch; the society_world body itself does not contain this field.
const HEADER=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,w.body worldBody,epoch.request_id epoch,epoch.world_ms epochAt
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) epoch WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const sha256=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
// One bounded district page; query does not touch original private balances,
// employees, receipts or tenant identifiers. Holder and title fields are
// internal evidence only. An existing active lease blocks the row even if
// its contractual numeric end has elapsed; only its original owner releases.
const PAGE=`WITH h AS (${HEADER}), page AS (
 SELECT o.offer_id offerId,o.revision offerRevision,o.public_offer_id publicOfferId,o.public_offer_revision publicOfferRevision,o.approval_ref approvalRef,
   o.approval_digest approvalDigest,o.rent,o.deposit,o.currency,o.period_ms periodMs,
   o.starts_elapsed_ms startsAt,o.ends_elapsed_ms endsAt,
   u.unit_id unitId,u.public_unit_id publicUnitId,u.right_id rightId,u.land_id landId,u.building_id buildingId,
   u.district,u.map_revision mapRevision,u.map_manifest_digest mapManifestDigest,
   u.subdivision,u.usable_milli_m2 usableMilliM2,u.occupancy,u.occupancy_revision occupancyRevision,
   u.vacancy_source_ref vacancySourceRef,u.vacancy_source_digest vacancySourceDigest,
   r.legal_namespace legalNamespace,r.legal_building_id legalBuildingId,r.registered_epoch registeredEpoch,r.registered_epoch_at registeredEpochAt,
   r.attested_epoch attestedEpoch,r.attested_epoch_at attestedEpochAt,r.continuity_ref continuityRef,r.continuity_digest continuityDigest,
   r.holder_kind holderKind,r.holder_id holderId,r.source_ref sourceRef,
   r.source_digest sourceDigest,r.source_revision sourceRevision,r.can_let canLet,
   r.starts_elapsed_ms rightStartsAt,r.ends_elapsed_ms rightEndsAt,
   EXISTS(SELECT 1 FROM world63_commercial_lease_v1 l
     JOIN world63_commercial_unit_v1 historical ON historical.unit_id=l.unit_id
     WHERE l.state='active' AND (historical.legal_building_id=u.legal_building_id OR historical.building_id=u.building_id)) hasActiveLease,
   EXISTS(SELECT 1 FROM world63_commercial_unit_v1 v WHERE (v.legal_building_id=u.legal_building_id OR v.building_id=u.building_id) AND v.state='active' AND v.unit_id<>u.unit_id) hasConflictingUnit,
   EXISTS(SELECT 1 FROM world63_commercial_right_v1 other WHERE (other.legal_building_id=r.legal_building_id OR other.building_id=r.building_id) AND other.state='active' AND other.right_id<>r.right_id) hasConflictingRight
 FROM world63_commercial_offer_v1 o INDEXED BY world63_commercial_offer_page_v1
 JOIN world63_commercial_unit_v1 u ON u.unit_id=o.unit_id AND u.right_id=o.right_id AND u.district=o.district
 JOIN world63_commercial_right_v1 r ON r.right_id=u.right_id AND r.land_id=u.land_id
  AND r.building_id=u.building_id AND r.district=u.district AND r.legal_namespace=u.legal_namespace AND r.legal_building_id=u.legal_building_id
 WHERE o.district=?1 AND o.offer_id>?2 AND o.state='active' AND u.state='active' AND r.state='active'
 ORDER BY o.offer_id LIMIT 129
)
SELECT h.worldVersion,h.worldMs,h.worldBody,h.epoch,h.epochAt,
 (SELECT json_group_array(json_object(
 'offerId',offerId,'offerRevision',offerRevision,'publicOfferId',publicOfferId,'publicOfferRevision',publicOfferRevision,'approvalRef',approvalRef,'approvalDigest',approvalDigest,
 'rent',rent,'deposit',deposit,'currency',currency,'periodMs',periodMs,'startsAt',startsAt,'endsAt',endsAt,
 'unitId',unitId,'publicUnitId',publicUnitId,'rightId',rightId,'landId',landId,'buildingId',buildingId,'district',district,
 'mapRevision',mapRevision,'mapManifestDigest',mapManifestDigest,'subdivision',subdivision,'usableMilliM2',usableMilliM2,
 'occupancy',occupancy,'occupancyRevision',occupancyRevision,'vacancySourceRef',vacancySourceRef,
 'vacancySourceDigest',vacancySourceDigest,'legalNamespace',legalNamespace,'legalBuildingId',legalBuildingId,'registeredEpoch',registeredEpoch,'registeredEpochAt',registeredEpochAt,'attestedEpoch',attestedEpoch,'attestedEpochAt',attestedEpochAt,'continuityRef',continuityRef,'continuityDigest',continuityDigest,'holderKind',holderKind,'holderId',holderId,
 'sourceRef',sourceRef,'sourceDigest',sourceDigest,'sourceRevision',sourceRevision,'canLet',canLet,
 'rightStartsAt',rightStartsAt,'rightEndsAt',rightEndsAt,'hasActiveLease',hasActiveLease,'hasConflictingUnit',hasConflictingUnit,'hasConflictingRight',hasConflictingRight)) FROM page) offers
FROM h`;
const evidenceKeys=Object.freeze([
 'offerId','offerRevision','publicOfferId','publicOfferRevision','approvalRef','approvalDigest','rent','deposit','currency','periodMs','startsAt','endsAt',
 'unitId','publicUnitId','rightId','landId','buildingId','district','mapRevision','mapManifestDigest','subdivision','usableMilliM2',
 'occupancy','occupancyRevision','vacancySourceRef','vacancySourceDigest','legalNamespace','legalBuildingId','registeredEpoch','registeredEpochAt','attestedEpoch','attestedEpochAt','continuityRef','continuityDigest','holderKind','holderId',
 'sourceRef','sourceDigest','sourceRevision','rightStartsAt','rightEndsAt'
]);
const scopeKeys=Object.freeze(['district','worldVersion','worldMs','elapsedMs','epoch','epochAt','elapsedAuthorityAnchor','worldBodyDigest','viewerScope']);
const sameScope=(a,b)=>a&&b&&scopeKeys.every(k=>a[k]===b[k])&&sameRevision(a.pin,b.pin);
const validScope=s=>s&&id(s.district)&&positive(s.worldVersion)&&nat(s.worldMs)&&nat(s.elapsedMs)&&id(s.epoch)&&nat(s.epochAt)&&digest(s.elapsedAuthorityAnchor)&&digest(s.worldBodyDigest)&&digest(s.viewerScope);
const sameHead=async(r,s)=>r?.worldVersion===s.worldVersion&&r?.worldMs===s.worldMs&&r?.epoch===s.epoch&&r?.epochAt===s.epochAt&&typeof r.worldBody==='string'&&await sha256(r.worldBody)===s.worldBodyDigest;
const sourceHeadKeys=Object.freeze(['namespace','revision','sequence','headDigest']);
const validSourceHead=h=>h&&id(h.namespace)&&digest(h.revision)&&positive(h.sequence)&&digest(h.headDigest);
const sameSourceHead=(a,b)=>validSourceHead(a)&&sourceHeadKeys.every(k=>a[k]===b[k]);
const currentRow=(r,s,source)=>r&&r.district===s.district&&r.mapRevision===s.pin.revision&&
 r.mapManifestDigest===s.pin.manifestDigest&&r.legalNamespace===source.namespace&&id(r.legalBuildingId)&&id(r.registeredEpoch)&&nat(r.registeredEpochAt)&&r.attestedEpoch===s.epoch&&r.attestedEpochAt===s.epochAt&&ref(r.continuityRef)&&digest(r.continuityDigest)&&r.subdivision==='whole-building'&&positive(r.usableMilliM2)&&
 offerId(r.offerId)&&[r.publicOfferId,r.publicOfferRevision,r.publicUnitId].every(opaque)&&[r.offerRevision,r.unitId,r.rightId,r.landId,r.buildingId,r.occupancyRevision,r.holderId,r.sourceRevision].every(id)&&
 [r.approvalRef,r.vacancySourceRef,r.sourceRef].every(ref)&&
 [r.approvalDigest,r.vacancySourceDigest,r.sourceDigest].every(digest)&&
 ['person','legal-entity','public-body'].includes(r.holderKind)&&r.canLet===1&&r.occupancy==='vacant'&&r.hasActiveLease===0&&r.hasConflictingUnit===0&&r.hasConflictingRight===0&&
 r.currency==='联邦币'&&nat(r.rent)&&nat(r.deposit)&&positive(r.periodMs)&&nat(r.startsAt)&&
 r.startsAt<=s.elapsedMs&&positive(r.endsAt)&&s.elapsedMs<r.endsAt&&
 nat(r.rightStartsAt)&&r.rightStartsAt<=s.elapsedMs&&
 Number.isSafeInteger(s.elapsedMs+r.periodMs)&&
 (r.rightEndsAt===null||positive(r.rightEndsAt)&&s.elapsedMs<r.rightEndsAt&&r.endsAt<=r.rightEndsAt&&s.elapsedMs+r.periodMs<=r.rightEndsAt);
// The future ORIGINAL title registrar must attest all fields from its own
// registered legal source, explicit vacancy/advertisement approval and quote;
// a world address, entity or request-provided echo is insufficient. Requests
// carry ONLY stable IDs, never self-supplied owner/quote/rights assertions.
const internalKeys=Object.freeze(['offerId','offerRevision','unitId','rightId','landId','buildingId','legalNamespace','legalBuildingId','holderId','sourceRevision','occupancyRevision','vacancySourceRef','vacancySourceDigest','approvalRef','approvalDigest','sourceRef','sourceDigest','continuityRef','continuityDigest','registeredEpoch','attestedEpoch','mapManifestDigest']);
const publicationKeys=Object.freeze(['publicOfferId','publicOfferRevision','publicUnitId']);
const matchesEvidence=(r,e)=>e&&e.canLet===true&&e.occupancy==='vacant'&&
 e.rightState==='active'&&e.unitState==='active'&&e.offerState==='active'&&e.leaseConflict===false&&e.allHistoricalLeaseConflict===false&&e.noConflictingTitle===true&&e.authoritativeStableMapping===true&&e.epochContinuityVerified===true&&
 e.publicationApproved===true&&e.publicKeyNamespaceDisjoint===true&&publicationKeys.every(k=>opaque(e[k]))&&
 new Set(publicationKeys.map(k=>e[k])).size===publicationKeys.length&&
 publicationKeys.every(k=>!internalKeys.some(p=>r[p]===e[k]))&&
 evidenceKeys.every(k=>Object.hasOwn(e,k)&&e[k]===r[k]);
function uniqueBy(rows,key){
 const result=new Map(),duplicates=new Set();
 for(const r of rows){
   if(result.has(r?.[key]))duplicates.add(r?.[key]);
   else result.set(r?.[key],r);
 }
 for(const k of duplicates)result.delete(k);
 return result;
}
function spaceFor(lot,r){
 const s=lot?buildingSpace(lot):null;
 if(!s||s.kind!=='building'||s.use!=='retail'||s.id!==r.buildingId||s.district!==r.district||
    s.door?.id!==s.id||!finitePoint(s.door.point)||!Number.isFinite(s.usableM2)||s.usableM2<=0||
    // Whole-building first shape, no unaudited subunit splitting or
    // elevation, facade, parking or other guessed lease area.
    Math.floor(s.usableM2*1000)!==r.usableMilliM2)return null;
 return s;
}
// INTEGRATION CONTRACT (private trusted host only):
// readScope() comes from the original committed world+elapsed owner; no
// display-calendar settlement or wall clock. mapOwner.view() is the original
// verified immutable signed reader. sourceOwner is the future real property registrar (readHead, readEvidence,
// currentHead, verifyEvidenceFence, resolveCursor, sealCursor; no caller-created echo). Its head
// namespace is immutable, revisions/sequence/head digest never reused, and
// cross-epoch or map identity continuity is original legal evidence only.
// Only the same-DB/readScope/mapOwner branded original registry factory may
// supply this capability; frozen lookalike callbacks cannot impersonate it.
// readScope includes the original committed clock epoch/epochAt and authority
// anchor and original raw world body SHA256, plus authorized viewer scope.
// No caller-derived digest, display date, fabricated epoch, or cached head.
// Cursor methods must be stateless cryptographic read capabilities (zero
// persistent writes). The public IDs must be independently approved and
// non-identifying; never reuse internal source/right/unit/offer IDs or
// other internal refs/digests. Across the entire original registry and all
// epochs, all three public key types must be mutually disjoint and must not
// equal internal fields. The original authority, not a per-page filter or
// per-column UNIQUE constraint alone, owns this invariant. Verified public
// geometry remains a separate building/door field, not a selection key. Future registry transitions must also advance the original
// world version CAS atomically without compulsory financial settlement.
// The #1702/#2405 original readCurrentCommercialSites is called directly
// using its private server module authority; no caller-supplied site owner.
// No such combined formal authority is mounted today. All missing inputs
// fail closed. These callbacks are server capabilities, not HTTP request data.
export async function readCommercialPropertyPage(db,{scope,readScope,mapOwner,sourceOwner,cursor=null}={},authority){
 if(authority!==commercialPropertyReadAuthority||!db?.prepare||!validScope(scope)||
    typeof readScope!=='function'||!Object.isFrozen(mapOwner)||typeof mapOwner?.view!=='function'||
    !Object.isFrozen(sourceOwner)||!isOriginalCommercialRegistrySourceOwner(sourceOwner,db,readScope,mapOwner)||typeof sourceOwner?.readHead!=='function'||typeof sourceOwner?.readEvidence!=='function'||typeof sourceOwner?.verifyEvidenceFence!=='function'||typeof sourceOwner?.currentHead!=='function'||typeof sourceOwner?.resolveCursor!=='function'||typeof sourceOwner?.sealCursor!=='function'||
    cursor!==null&&!cursorToken(cursor))
   return deny('commercial-property-authority-unavailable');
 try{
   const p=requirePin(scope.pin),pin=Object.freeze({world:p.world,major:p.major,minor:p.minor,frame:p.frame,unitsPerMetre:p.unitsPerMetre,revision:p.revision,manifestDigest:p.manifestDigest}),snapshot=Object.freeze({district:scope.district,
     ...Object.fromEntries(scopeKeys.map(k=>[k,scope[k]])),pin});
   const mapView=mapOwner.view();
   if(!mapView||!Object.isFrozen(mapView)||!Object.isFrozen(mapView.pin)||!Object.isFrozen(mapView.manifest)||
      typeof mapView.locate!=='function'||typeof mapView.districtFor!=='function'||
      !sameRevision(mapView.pin,pin)||mapView.manifest.revision!==pin.revision)return deny('geometry-unverified');
   const current=()=>sameScope(scope,snapshot)&&sameScope(readScope(),snapshot)&&mapOwner.view()===mapView;
   if(!current())return deny('head-changed');
   const srcHead=await sourceOwner.readHead(snapshot);
   if(!validSourceHead(srcHead)||!sameScope(srcHead.scope,snapshot)||!current())return deny('title-source-unverified');
   // Freeze the scalar revision; do not accept a mutated head object later.
   const source=Object.freeze(Object.fromEntries(sourceHeadKeys.map(k=>[k,srcHead[k]])));
   const stillCurrent=()=>current()&&sameSourceHead(sourceOwner.currentHead(),source);
   if(!stillCurrent())return deny('title-source-changed');
   let after='';
   if(cursor!==null){
     const resolved=await sourceOwner.resolveCursor(cursor,snapshot,source);
     if(!stillCurrent()||!resolved||!sameSourceHead(resolved.source,source)||!sameScope(resolved.scope,snapshot)||!offerId(resolved.after)||resolved.after===cursor)return deny('cursor-unverified');
     after=resolved.after;
   }
   const h=await db.prepare(PAGE).bind(snapshot.district,after).first();
   if(!stillCurrent()||!await sameHead(h,snapshot)||!stillCurrent())return deny('head-changed');
   const raw=JSON.parse(h.offers);
   if(!Array.isArray(raw)||raw.length>129||raw.some(r=>!offerId(r?.offerId))||
      raw.some((r,i)=>i>0&&r.offerId<=raw[i-1].offerId)||after!==''&&raw.some(r=>r.offerId<=after))
     return deny('unverified-property-page');
   const page=raw.slice(0,128);
   const byUnit=uniqueBy(page,'unitId'),byBuilding=uniqueBy(page,'buildingId'),byLegalBuilding=uniqueBy(page,'legalBuildingId');
   const eligible=page.filter(r=>byUnit.get(r?.unitId)===r&&byBuilding.get(r?.buildingId)===r&&byLegalBuilding.get(r?.legalBuildingId)===r&&currentRow(r,snapshot,source));
   // The registrar is a trusted server-side, exact snapshot reader. It gets
   // only references; its legal evidence must be independently established.
   const requested=Object.freeze(eligible.map(r=>Object.freeze({rightId:r.rightId,unitId:r.unitId,offerId:r.offerId,
     occupancyRevision:r.occupancyRevision})));
   // Even an empty page requires the exact private original registry
   // evidence proof; the final reader will recheck its viewer/head grants.
   const proof=await sourceOwner.readEvidence(requested,snapshot,source);
   if(!proof||!sameSourceHead(proof.source,source)||!sameScope(proof.scope,snapshot)||!stillCurrent()||
      !Array.isArray(proof.rows)||proof.rows.length>requested.length)return deny('title-source-unverified');
   // Copy scalar legal evidence before later awaits. Retain the original
   // opaque proof object by identity for the registry-only final fence.
   const evidence=uniqueBy(proof.rows.map(e=>Object.freeze({...e})),'offerId');
   const attested=eligible.filter(r=>matchesEvidence(r,evidence.get(r.offerId)));
   const doors=Object.freeze([...new Set(attested.map(r=>r.buildingId))]);
   // The registrar must enforce global cross-type key disjointness, not
   // simply unique IDs within each SQL column. Detect any page-local mix-up
   // as well, including against hidden raw candidates and escrow-free refs.
   const allInternal=new Set(raw.flatMap(r=>internalKeys.map(k=>r[k])).filter(x=>typeof x==='string'));
   const publicOwner=new Map(),publicConflicts=new Set();
   for(const r of raw){
     for(const k of publicationKeys){
       const value=r[k];
       if(!opaque(value))continue;
       if(allInternal.has(value)||publicOwner.has(value))publicConflicts.add(value);
       else publicOwner.set(value,r);
     }
   }
   let registration=new Map();
   if(doors.length){
     const sites=await readCurrentCommercialSites(db,{scope:snapshot,doors,readPin:()=>readScope().pin,mapOwner},commercialSiteReadAuthority);
     if(!stillCurrent()||sites?.ok!==true||sites.source!=='original-commercial-location-evidence-v1'||
        sites.district!==snapshot.district||!sameRevision(sites.pin,pin)||sites.worldVersion!==snapshot.worldVersion||
        sites.elapsedMs!==snapshot.elapsedMs||!Array.isArray(sites.rows)||sites.rows.length>doors.length)
       return deny('business-registration-unverified');
     // Copy only the already verified scalar status before later map awaits.
     registration=uniqueBy(sites.rows.map(r=>Object.freeze({buildingId:r?.buildingId,registration:r?.registration})),'buildingId');
   }
   const locations=new Map(),listings=[];
   for(const r of attested){
     // A closed operator retains its place. No verified operator is merely
     // compatible with, never proof of, the independently attested vacancy.
     if(registration.get(r.buildingId)?.registration!=='no-verified-operator'||mapView.districtFor(r.buildingId)!==snapshot.district)continue;
     const lot=await mapView.locate(r.buildingId,pin);
     if(!stillCurrent())return deny('head-changed');
     const e=evidence.get(r.offerId);
     if(publicationKeys.some(k=>publicConflicts.has(e[k])||publicOwner.get(e[k])!==r))continue;
     const s=spaceFor(lot,r);
     if(!s)continue;
     locations.set(r.buildingId,s);
     listings.push({id:e.publicOfferId,revision:e.publicOfferRevision,unitId:e.publicUnitId,buildingId:r.buildingId,district:r.district,
       rightId:r.rightId,canLet:true,use:'commercial',occupancy:'vacant',existingOperator:null,tenant:null,
       currency:r.currency,rent:r.rent,deposit:r.deposit,periodMs:r.periodMs,startsAt:r.startsAt,endsAt:r.endsAt,
       letM2:r.usableMilliM2/1000});
   }
   // Use the existing #1678 sanitizer; no source refs, owner identities,
   // tenant keys, legal ledger references or source proofs in the public page.
   const rows=directory({district:snapshot.district,listings,locate:(d,b)=>d===snapshot.district?locations.get(b):null,now:snapshot.elapsedMs});
   let nextCursor=null;
   if(raw.length>128){
     // Only the future original resolver may seal a private internal cursor.
     // It must issue a stateless authenticated-encrypted opaque token scoped
     // to this EXACT viewer, legal head and world/map/clock snapshot.
     // No plaintext/base64 raw key or persistent resolver writes.
     const sealed=await sourceOwner.sealCursor(page.at(-1).offerId,snapshot,source);
     if(!stillCurrent()||!sealed||!sameSourceHead(sealed.source,source)||!sameScope(sealed.scope,snapshot)||!cursorToken(sealed.token)||allInternal.has(sealed.token)||publicOwner.has(sealed.token))return deny('cursor-unverified');
     nextCursor=sealed.token;
   }
   const lastHead=await db.prepare(HEADER).first();
   if(!stillCurrent()||!await sameHead(lastHead,snapshot)||!stillCurrent())return deny('head-changed');
   // LAST await. Preserve all page-specific original legal/finance/history,
   // alias/public-key allocations and viewer authority revisions verified
   // before site/map/header/cursor awaits. A head-only read cannot prove
   // that those grants survived the later asynchronous work.
   const pageFence=await sourceOwner.verifyEvidenceFence(proof,snapshot,source,requested);
   if(pageFence!==true||!stillCurrent())return deny('title-source-changed');
   return {ok:true,source:'verified-commercial-offer-read-v1',district:snapshot.district,mapRevision:pin.revision,
     worldVersion:snapshot.worldVersion,elapsedMs:snapshot.elapsedMs,rows,cursor:nextCursor,fromStart:cursor===null,
     // There is no approved completeness census. Do not call even a
     // complete registry page a census of every rentable storefront.
     complete:false,verifiedVacantCount:null,verifiedOfferCount:rows.length,minimum:null,writes:0,authorizesLease:false};
 }catch{return deny('commercial-property-source-unavailable');}
}
