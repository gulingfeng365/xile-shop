// Candidate read owner for the future formal Commercial Property registrar.
// No HTTP route, writes, synthesized title, lease action, identity grant,
// private owner disclosure or automatic migration. Current R1254 has no
// mounted original commercial-title source or these proposed tables.
import {directory} from './storefront-lease.mjs';
import {readCurrentCommercialSites,commercialSiteReadAuthority} from './storefront-formal-source.mjs';
import {requirePin,sameRevision,buildingSpace} from '../../site/city2d-map-contract.js';
export const commercialPropertyReadAuthority=Symbol('original commercial property read authority only');
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=160;
const offerId=v=>id(v)&&/^[A-Za-z0-9_.:/-]+$/.test(v);
const ref=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=256;
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const positive=v=>nat(v)&&v>0;
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const deny=reason=>({ok:false,reason,rows:[],complete:false,verifiedVacantCount:null,minimum:null,writes:0,authorizesLease:false});
const HEADER="SELECT version worldVersion,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2";
// One bounded district page; query does not touch original private balances,
// employees, receipts or tenant identifiers. Holder and title fields are
// internal evidence only. An existing active lease blocks the row even if
// its contractual numeric end has elapsed; only its original owner releases.
const PAGE=`WITH h AS (${HEADER}), page AS (
 SELECT o.offer_id offerId,o.revision offerRevision,o.approval_ref approvalRef,
   o.approval_digest approvalDigest,o.rent,o.deposit,o.currency,o.period_ms periodMs,
   o.starts_elapsed_ms startsAt,o.ends_elapsed_ms endsAt,
   u.unit_id unitId,u.right_id rightId,u.land_id landId,u.building_id buildingId,
   u.district,u.map_revision mapRevision,u.map_manifest_digest mapManifestDigest,
   u.subdivision,u.usable_milli_m2 usableMilliM2,u.occupancy,u.occupancy_revision occupancyRevision,
   u.vacancy_source_ref vacancySourceRef,u.vacancy_source_digest vacancySourceDigest,
   r.holder_kind holderKind,r.holder_id holderId,r.source_ref sourceRef,
   r.source_digest sourceDigest,r.source_revision sourceRevision,r.can_let canLet,
   r.starts_elapsed_ms rightStartsAt,r.ends_elapsed_ms rightEndsAt,
   EXISTS(SELECT 1 FROM world63_commercial_lease_v1 l
     WHERE l.unit_id=u.unit_id AND l.state='active') hasActiveLease,
   EXISTS(SELECT 1 FROM world63_commercial_unit_v1 v WHERE v.building_id=u.building_id AND v.state='active' AND v.unit_id<>u.unit_id) hasConflictingUnit
 FROM world63_commercial_offer_v1 o INDEXED BY world63_commercial_offer_page_v1
 JOIN world63_commercial_unit_v1 u ON u.unit_id=o.unit_id AND u.right_id=o.right_id AND u.district=o.district
 JOIN world63_commercial_right_v1 r ON r.right_id=u.right_id AND r.land_id=u.land_id
  AND r.building_id=u.building_id AND r.district=u.district
 WHERE o.district=?1 AND o.offer_id>?2 AND o.state='active' AND u.state='active' AND r.state='active'
 ORDER BY o.offer_id LIMIT 129
)
SELECT h.worldVersion,h.worldMs,
 (SELECT json_group_array(json_object(
 'offerId',offerId,'offerRevision',offerRevision,'approvalRef',approvalRef,'approvalDigest',approvalDigest,
 'rent',rent,'deposit',deposit,'currency',currency,'periodMs',periodMs,'startsAt',startsAt,'endsAt',endsAt,
 'unitId',unitId,'rightId',rightId,'landId',landId,'buildingId',buildingId,'district',district,
 'mapRevision',mapRevision,'mapManifestDigest',mapManifestDigest,'subdivision',subdivision,'usableMilliM2',usableMilliM2,
 'occupancy',occupancy,'occupancyRevision',occupancyRevision,'vacancySourceRef',vacancySourceRef,
 'vacancySourceDigest',vacancySourceDigest,'holderKind',holderKind,'holderId',holderId,
 'sourceRef',sourceRef,'sourceDigest',sourceDigest,'sourceRevision',sourceRevision,'canLet',canLet,
 'rightStartsAt',rightStartsAt,'rightEndsAt',rightEndsAt,'hasActiveLease',hasActiveLease,'hasConflictingUnit',hasConflictingUnit)) FROM page) offers
FROM h`;
const evidenceKeys=Object.freeze([
 'offerId','offerRevision','approvalRef','approvalDigest','rent','deposit','currency','periodMs','startsAt','endsAt',
 'unitId','rightId','landId','buildingId','district','mapRevision','mapManifestDigest','subdivision','usableMilliM2',
 'occupancy','occupancyRevision','vacancySourceRef','vacancySourceDigest','holderKind','holderId',
 'sourceRef','sourceDigest','sourceRevision','rightStartsAt','rightEndsAt'
]);
const sameScope=(a,b)=>a&&b&&a.district===b.district&&a.worldVersion===b.worldVersion&&
 a.worldMs===b.worldMs&&a.elapsedMs===b.elapsedMs&&sameRevision(a.pin,b.pin);
const sameHead=(r,s)=>r?.worldVersion===s.worldVersion&&r?.worldMs===s.worldMs;
const currentRow=(r,s)=>r&&r.district===s.district&&r.mapRevision===s.pin.revision&&
 r.mapManifestDigest===s.pin.manifestDigest&&r.subdivision==='whole-building'&&positive(r.usableMilliM2)&&
 offerId(r.offerId)&&[r.offerRevision,r.unitId,r.rightId,r.landId,r.buildingId,r.occupancyRevision,r.holderId,r.sourceRevision].every(id)&&
 [r.approvalRef,r.vacancySourceRef,r.sourceRef].every(ref)&&
 [r.approvalDigest,r.vacancySourceDigest,r.sourceDigest].every(digest)&&
 ['person','legal-entity','public-body'].includes(r.holderKind)&&r.canLet===1&&r.occupancy==='vacant'&&r.hasActiveLease===0&&r.hasConflictingUnit===0&&
 r.currency==='联邦币'&&nat(r.rent)&&nat(r.deposit)&&positive(r.periodMs)&&nat(r.startsAt)&&
 r.startsAt<=s.elapsedMs&&positive(r.endsAt)&&s.elapsedMs<r.endsAt&&
 nat(r.rightStartsAt)&&r.rightStartsAt<=s.elapsedMs&&
 Number.isSafeInteger(s.elapsedMs+r.periodMs)&&
 (r.rightEndsAt===null||positive(r.rightEndsAt)&&s.elapsedMs<r.rightEndsAt&&r.endsAt<=r.rightEndsAt&&s.elapsedMs+r.periodMs<=r.rightEndsAt);
// The future ORIGINAL title registrar must attest all fields from its own
// registered legal source, explicit vacancy/advertisement approval and quote;
// a world address, entity or request-provided echo is insufficient. Requests
// carry ONLY stable IDs, never self-supplied owner/quote/rights assertions.
const matchesEvidence=(r,e)=>e&&e.canLet===true&&e.occupancy==='vacant'&&
 e.rightState==='active'&&e.unitState==='active'&&e.offerState==='active'&&e.leaseConflict===false&&evidenceKeys.every(k=>Object.hasOwn(e,k)&&e[k]===r[k]);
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
// verified immutable signed reader. sourceOwner is the future real property
// registrar (readHead + readEvidence + currentRevision, no caller-created echo).
// currentRevision() is its trusted current source revision, not a cached
// caller value. Future registry transitions must also advance the original
// world version CAS atomically without compulsory financial settlement.
// The #1702/#2405 original readCurrentCommercialSites is called directly
// using its private server module authority; no caller-supplied site owner.
// No such combined formal authority is mounted today. All missing inputs
// fail closed. These callbacks are server capabilities, not HTTP request data.
export async function readCommercialPropertyPage(db,{scope,readScope,mapOwner,sourceOwner,cursor=null}={},authority){
 if(authority!==commercialPropertyReadAuthority||!db?.prepare||!scope||!id(scope.district)||
    !positive(scope.worldVersion)||!nat(scope.worldMs)||!nat(scope.elapsedMs)||
    typeof readScope!=='function'||!Object.isFrozen(mapOwner)||typeof mapOwner?.view!=='function'||
    !Object.isFrozen(sourceOwner)||typeof sourceOwner?.readHead!=='function'||typeof sourceOwner?.readEvidence!=='function'||typeof sourceOwner?.currentRevision!=='function'||
    cursor!==null&&!offerId(cursor))
   return deny('commercial-property-authority-unavailable');
 try{
   const p=requirePin(scope.pin),pin=Object.freeze({world:p.world,major:p.major,minor:p.minor,frame:p.frame,unitsPerMetre:p.unitsPerMetre,revision:p.revision,manifestDigest:p.manifestDigest}),snapshot=Object.freeze({district:scope.district,
     worldVersion:scope.worldVersion,worldMs:scope.worldMs,elapsedMs:scope.elapsedMs,pin});
   const mapView=mapOwner.view();
   if(!mapView||!Object.isFrozen(mapView)||!Object.isFrozen(mapView.pin)||!Object.isFrozen(mapView.manifest)||
      typeof mapView.locate!=='function'||typeof mapView.districtFor!=='function'||
      !sameRevision(mapView.pin,pin)||mapView.manifest.revision!==pin.revision)return deny('geometry-unverified');
   const current=()=>sameScope(scope,snapshot)&&sameScope(readScope(),snapshot)&&mapOwner.view()===mapView;
   if(!current())return deny('head-changed');
   const srcHead=await sourceOwner.readHead(snapshot);
   if(!srcHead||!id(srcHead.revision)||!sameScope(srcHead.scope,snapshot)||!current())return deny('title-source-unverified');
   // Freeze the scalar revision; do not accept a mutated head object later.
   const revision=srcHead.revision;
   const stillCurrent=()=>current()&&sourceOwner.currentRevision()===revision;
   if(!stillCurrent())return deny('title-source-changed');
   const h=await db.prepare(PAGE).bind(snapshot.district,cursor??'').first();
   if(!sameHead(h,snapshot)||!stillCurrent())return deny('head-changed');
   const raw=JSON.parse(h.offers);
   if(!Array.isArray(raw)||raw.length>129||raw.some(r=>!offerId(r?.offerId))||
      raw.some((r,i)=>i>0&&r.offerId<=raw[i-1].offerId)||cursor!==null&&raw.some(r=>r.offerId<=cursor))
     return deny('unverified-property-page');
   const page=raw.slice(0,128),nextCursor=raw.length>128?page.at(-1).offerId:null;
   const byUnit=uniqueBy(page,'unitId'),byBuilding=uniqueBy(page,'buildingId');
   const eligible=page.filter(r=>byUnit.get(r?.unitId)===r&&byBuilding.get(r?.buildingId)===r&&currentRow(r,snapshot));
   // The registrar is a trusted server-side, exact snapshot reader. It gets
   // only references; its legal evidence must be independently established.
   const requested=Object.freeze(eligible.map(r=>Object.freeze({rightId:r.rightId,unitId:r.unitId,offerId:r.offerId,
     occupancyRevision:r.occupancyRevision})));
   let evidence=new Map();
   if(requested.length){
     const proof=await sourceOwner.readEvidence(requested,snapshot,revision);
     if(!proof||proof.revision!==revision||!sameScope(proof.scope,snapshot)||!stillCurrent()||
        !Array.isArray(proof.rows)||proof.rows.length>requested.length)return deny('title-source-unverified');
     evidence=uniqueBy(proof.rows,'offerId');
   }
   const attested=eligible.filter(r=>matchesEvidence(r,evidence.get(r.offerId)));
   const doors=Object.freeze([...new Set(attested.map(r=>r.buildingId))]);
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
     const s=spaceFor(lot,r);
     if(!s)continue;
     locations.set(r.buildingId,s);
     listings.push({id:r.offerId,revision:r.offerRevision,unitId:r.unitId,buildingId:r.buildingId,district:r.district,
       rightId:r.rightId,canLet:true,use:'commercial',occupancy:'vacant',existingOperator:null,tenant:null,
       currency:r.currency,rent:r.rent,deposit:r.deposit,periodMs:r.periodMs,startsAt:r.startsAt,endsAt:r.endsAt,
       letM2:r.usableMilliM2/1000});
   }
   // Use the existing #1678 sanitizer; no source refs, owner identities,
   // tenant keys, legal ledger references or source proofs in the public page.
   const rows=directory({district:snapshot.district,listings,locate:(d,b)=>d===snapshot.district?locations.get(b):null,now:snapshot.elapsedMs});
   const lastSource=await sourceOwner.readHead(snapshot);
   if(lastSource?.revision!==revision||!sameScope(lastSource.scope,snapshot)||!stillCurrent())return deny('head-changed');
   const lastHead=await db.prepare(HEADER).first();
   if(!sameHead(lastHead,snapshot)||!stillCurrent())return deny('head-changed');
   return {ok:true,source:'verified-commercial-offer-read-v1',district:snapshot.district,mapRevision:pin.revision,
     worldVersion:snapshot.worldVersion,elapsedMs:snapshot.elapsedMs,rows,cursor:nextCursor,fromStart:cursor===null,
     // There is no approved completeness census. Do not call even a
     // complete registry page a census of every rentable storefront.
     complete:false,verifiedVacantCount:null,verifiedOfferCount:rows.length,minimum:null,writes:0,authorizesLease:false};
 }catch{return deny('commercial-property-source-unavailable');}
}
