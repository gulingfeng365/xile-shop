// Server-only read for #762. A seed alone never locates anybody. This
// supports the initial term only, without inferring a renewal from payment.
import {national} from '../../site/city2d-grid.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {readRuralInitialTenancyClaim,ruralInitialTenureSeedAuthority,ruralInitialTenureSeedBytes as bytes} from './world63-rural-initial-tenure-seed-owner.mjs';
import {verifyCurrentRuralTenureAddress,ruralGeometryTuple,ruralTenureCatalogueAuthority} from './world63-rural-tenure-catalogue.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority as G,
 residentialWorldGeometryFenceStatement,residentialWorldGeometryFenceFromRow} from './world63-residential-live-topology.mjs';
import {tenureShardSQL} from './world63-housing-tenure-shard.mjs';
import {urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
import {formalPopEventProofDescriptor,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';

export const nationalRuralHomeAuthority=Symbol('internal current rural home read');
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>Object.entries(b).every(([k,v])=>a?.[k]===v);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const one=r=>r.success===true&&r.results.length===1?r.results[0]:null;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

const tenancySQL=`SELECT t.*,u.approval_id,u.approval_digest,u.verified_beds,u.floor_key,
 h.manifest_id,h.members_json original_members,json_extract(w.body,'$.tick') tick
 FROM world63_rural_initial_tenancy_v1 t
 JOIN world63_rural_registered_unit_v1 u USING(epoch_id,epoch_at,home_id,door,district,settlement_class,geometry_sha)
 JOIN world63_c38_initial_household_receipt_v1 h USING(epoch_id,epoch_at,household_id,source_digest,district,cohort,member_count)
 JOIN world63_c38_allocation_manifest a ON a.manifest_id=h.manifest_id AND a.epoch_id=t.epoch_id AND a.epoch_at=t.epoch_at
 JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
 WHERE t.epoch_id=? AND t.epoch_at=? AND t.home_id=? AND t.household_id=? AND t.district=?
 AND u.registered_world_version<=t.world_version AND h.world_version<=t.world_version AND t.world_version<=w.version
 AND t.member_count<=u.verified_beds AND t.start_tick<=json_extract(w.body,'$.tick')
 AND json_extract(w.body,'$.tick')<t.initial_term_until_tick
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=h.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 b WHERE b.epoch_id=t.epoch_id
   AND b.epoch_at=t.epoch_at AND b.household_id=t.household_id)
 AND (t.cohort='first' OR EXISTS(SELECT 1 FROM society_pop_append_tranche_scope s
   JOIN society_pop_append_tranche_activations v USING(tranche_id)
   WHERE s.c38_manifest_id=h.manifest_id AND v.epoch_id=h.epoch_id AND v.epoch_at=h.epoch_at
   AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id)))
 LIMIT 2`;

// All household members, including unexpected additions without an address,
// must be accounted for. Keep only the last event of each required type.
const rosterSQL=`SELECT ordinal,cid,generation,revision,state_hash,population_ref,last_world_ms,world_version
 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND json_extract(current_json,'$.household')=?
 ORDER BY ordinal LIMIT 5`;
const eventsSQL=`SELECT e.*,p.authority_domain FROM society_pop_events e
 JOIN society_pop_authority_proofs p USING(epoch_id,epoch_at,ordinal,cid,generation,proof_id,expected_revision,world_version,payload_hash)
 JOIN world63_c38_alias_index i ON i.manifest_id=? AND i.formal_ordinal=e.ordinal AND i.formal_cid=e.cid
  AND i.generation=e.generation AND i.source_ordinal=? AND i.origin_district=?
 WHERE e.epoch_id=? AND e.epoch_at=? AND e.ordinal=? AND e.cid=? AND e.generation=1
 AND p.kind='event' AND p.consumed_request='event:'||e.request_id AND e.revision=e.expected_revision+1
 AND NOT EXISTS(SELECT 1 FROM users WHERE id IN(e.cid,?))
 AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_extract(s.body,'$.cid')=e.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at AND l.cid=e.cid)
 AND EXISTS(SELECT 1 FROM society_pop_events prior WHERE prior.epoch_id=e.epoch_id AND prior.epoch_at=e.epoch_at
  AND prior.ordinal=e.ordinal AND prior.cid=e.cid AND prior.generation=e.generation AND prior.revision=?
  AND prior.next_state_hash=? AND json_extract(prior.next_state_json,'$.household')=?
  AND json_extract(prior.next_state_json,'$.homeId') IS NULL AND json_extract(prior.next_state_json,'$.lifeState')='active')
 AND e.event_type IN ('household','residence') AND NOT EXISTS(SELECT 1 FROM society_pop_events n
  WHERE n.epoch_id=e.epoch_id AND n.epoch_at=e.epoch_at AND n.ordinal=e.ordinal AND n.event_type=e.event_type
  AND n.revision>e.revision) ORDER BY e.revision LIMIT 3`;
const conflictsSQL=`WITH target AS (SELECT ? door,? members)
 SELECT count(*) conflicts FROM target CROSS JOIN society_npc_economic_principals n
 JOIN json_each(json_array(json_extract(n.actor_json,'$.lease'),json_extract(n.actor_json,'$.birthHome'),
  json_extract(n.actor_json,'$.homeTitle'))) j WHERE j.type='object' AND
 (json_extract(j.value,'$.door')=door OR json_extract(j.value,'$.home')=door
 OR substr(json_extract(j.value,'$.home'),1,length(door)+1) IN (door||'#',door||':')
 OR n.cid IN (SELECT json_extract(value,'$.cid') FROM json_each(members)))`;

async function verifyGrant(record,expected,digest,purpose,options){
 const {policy,signature}=structuredClone(record);
 const {issuerKeyId,issuedAt,expiresAt}=policy;
 const signed={...expected,issuerKeyId,issuedAt,expiresAt};
 if(record.authorityVerified!==true||record.revoked!==false||record.approvalDigest!==digest||
  !key(issuerKeyId)||!nat(issuedAt)||!nat(expiresAt)||expiresAt<=issuedAt||expiresAt-issuedAt>86400000||
  !/^[a-f0-9]{128}$/.test(signature)||Object.keys(policy).length!==Object.keys(signed).length||
  !same(policy,signed)||await hash([signed,signature])!==digest)return null;
 const issuer=await options.readTrustedIssuer(issuerKeyId,purpose);
 if(issuer?.valid!==true||issuer.purpose!==purpose||!await crypto.subtle.verify('Ed25519',issuer.publicKey,
  Uint8Array.from(signature.match(/../g),s=>parseInt(s,16)),bytes(signed)))return null;
 return now=>nat(now)&&issuedAt<=now&&now<expiresAt;
}

async function approvals(t,epoch,options){
 const common={...epoch,homeId:t.home_id,door:t.door,district:t.district,settlementClass:t.settlement_class,geometrySha:t.geometry_sha};
 const registration=await verifyGrant(await options.readPhysicalRegistrationApproval({...epoch,approvalId:t.approval_id}),
  {...common,approvalId:t.approval_id,domain:'world63-rural-whole-home-physical-registration-v1',
   basis:'explicit-one-home-no-ownership-or-tenancy-granted',floorKey:t.floor_key,verifiedBeds:t.verified_beds},
  t.approval_digest,'rural-physical-registration',options);
 if(!registration)return null;
 const terms={householdId:t.household_id,householdSourceDigest:t.source_digest,memberCount:t.member_count,
  programApprovalDigest:t.program_approval_digest,publicOwnerKey:t.public_owner_key,tariffReference:t.tariff_ref,
  rentAmount:t.rent_amount,periodShifts:t.period_shifts,currency:t.currency};
 const seed=await verifyGrant(await options.readSeedApproval({...epoch,approvalId:t.seed_approval_id}),
  {...common,...terms,approvalId:t.seed_approval_id,domain:'world63-rural-initial-tenure-seed-v1',
   basis:'developer-authorized-one-public-paid-initial-tenancy-no-historic-rent',quotaPlanSha:t.classification_sha,
   cohort:t.cohort,programId:t.program_id,firstChargePolicy:'after-first-full-period-no-historic-rent'},
  t.seed_approval_digest,'rural-initial-tenure-seed',options);
 const contract={...terms,scope:{...epoch,worldVersion:t.world_version,tick:t.start_tick},homeId:t.home_id,
  seedApprovalDigest:t.seed_approval_digest,classificationDigest:t.classification_sha,startTick:t.start_tick,
  firstDueTick:t.first_due_tick,initialTermUntilTick:t.initial_term_until_tick,historicalRentPaid:0,
  historicalPaymentReceipts:0,historicalArrears:0,initialCharge:0,physicalMoveVerified:false};
 if(!seed||await hash(contract)!==t.contract_digest)return null;
 return now=>seed(now)&&registration(now);
}

async function verifyEvents(events,identity,t,m,seed){
 if(events?.length!==2)return false;
 const [family,home]=events;
 if(family.event_type!=='household'||home.event_type!=='residence'||family.revision>seed.revision||
  home.revision<=seed.revision||home.world_version<t.world_version||family.world_version>t.world_version||
  home.revision>m.revision||home.world_ms>m.last_world_ms||home.world_version>m.world_version)return false;
 for(const e of events){
  const data=e===family?{householdId:t.household_id}:{district:t.district,homeId:t.home_id};
  const desc=await formalPopEventProofDescriptor({...identity,worldVersion:e.world_version,worldMs:e.world_ms,
   type:e.event_type,expectedRevision:e.expected_revision,data,requestId:e.request_id,proofId:e.proof_id},formalPopDurableAuthority);
  const state=JSON.parse(e.next_state_json);
  if(!desc||desc.payloadHash!==e.payload_hash||desc.authorityDomain!==e.authority_domain||
   await hash(JSON.parse(e.payload_json))!==e.payload_hash||await hash(state)!==e.next_state_hash||
   state.household!==t.household_id||(e===home&&!same(state,data)))return false;
 }
 return true;
}

export function createNationalRuralHomeReader(env,options,authority){
 const db=env?.XILE_DB;
 const enabled=()=>national&&authority===nationalRuralHomeAuthority&&options?.enabled===true&&
  env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_DUAL_PHASE==='cutover-v1'&&
  db?.prepare&&db.batch&&db===env.XILE_DB;
 if(!enabled()||![options.readTrustedIssuer,options.readSeedApproval,options.readPhysicalRegistrationApproval,
  options.readPublishedAddress].every(f=>typeof f==='function'))return null;
 const now=options.now??Date.now;
 async function read({epochId,epochAt,ordinal,cid,generation,populationReference,worldVersion,worldMs,
  memberRevision,day,district,homeId,householdId}){
  if(!enabled()||![epochId,cid,populationReference,district,homeId,householdId].every(key)||
   ![epochAt,ordinal,worldVersion,worldMs,memberRevision,day].every(nat)||generation!==1||
   !/^road-\d+#101$/.test(homeId)||day!==Math.floor((worldMs+28800000)/86400000))return null;
  const epoch={epochId,epochAt},world={...epoch,worldVersion,worldMs};
  const tenancy=()=>db.prepare(tenancySQL).bind(worldVersion,worldMs,epochId,epochAt,homeId,householdId,district);
  const t=await tenancy().first();
  if(!t||t.base_quota_sha!==urbanQuotaPlanSha||t.initial_term_until_tick!==t.first_due_tick||
   t.first_due_tick!==t.start_tick+t.period_shifts)return null;
  const claim=await readRuralInitialTenancyClaim(db,{scope:{...epoch,worldVersion,tick:t.tick},homeId},ruralInitialTenureSeedAuthority);
  if(!same(claim,{authorityVerified:true,sourceDigest:t.contract_digest,householdId,tenure:'active-initial-public-tenancy'}))return null;
  const roster=()=>db.prepare(rosterSQL).bind(epochId,epochAt,householdId);
  const members=(await roster().all()).results,original=JSON.parse(t.original_members),assigned=JSON.parse(t.members_json);
  if(![members,original,assigned].every(rows=>Array.isArray(rows)&&rows.length===t.member_count))return null;
  const events=[];
  for(const m of members){
   const id={ordinal:m.ordinal,cid:m.cid,generation},source=original.find(x=>same(x,id)),seed=assigned.find(x=>same(x,id));
   if(!source||!seed||m.generation!==generation||m.world_version>worldVersion||m.last_world_ms>worldMs)return null;
   const person=await readUnifiedGeneratedAdmission(db,{...epoch,worldVersion,ordinal:m.ordinal,originDistrict:district},unifiedGeneratedAdmissionAuthority);
   if(!same(person,{materialized:true,materializationOpen:true,sourceKind:'generated-npc',registeredGeneration:generation,
    registeredCid:m.cid,populationReference:m.population_ref,overlayRevision:m.revision,
    admissionSource:t.cohort==='first'?'first-batch-range-v1':'append-only-tranche-v1'})||
    !same(person.current,{district,homeId,household:householdId})||person.current.ownership!=null||
    await hash(person.current)!==m.state_hash)return null;
   events.push(db.prepare(eventsSQL).bind(t.manifest_id,source.sourceOrdinal,district,epochId,epochAt,m.ordinal,m.cid,m.population_ref,
    seed.revision,seed.stateHash,householdId));
  }
  const index=members.findIndex(m=>same(m,{ordinal,cid,generation,population_ref:populationReference,revision:memberRevision}));
  if(index<0)return null;

  const row=structuredClone(await options.readPublishedAddress({...epoch,district,homeId}));
  if(!same(row,{homeId,district,settlementClass:t.settlement_class,doorId:t.door,floorKey:t.floor_key,
   geometrySha:t.geometry_sha,actualIndependentBeds:t.verified_beds})||await hash(ruralGeometryTuple(row))!==row.geometrySha)return null;
  const live=await readResidentialWorldGeometry(env,world,G);
  if(live?.worldMs!==worldMs)return null;
  const home=await verifyCurrentRuralTenureAddress(live.map,row,ruralInteriorPlan,residentialUnits,ruralTenureCatalogueAuthority);
  if(!home?.liveGeometryVerified||home.exclusiveScope!=='building')return null;
  const valid=await approvals(t,epoch,options);
  if(!valid?.(now()))return null;

  // Final transaction includes the current household, event proofs, other
  // rights on ANY floor, the world clock and the same public map.
  const [again,current,typed,rights,geometry,...history]=await db.batch([tenancy(),roster(),
   db.prepare(conflictsSQL).bind(t.door,t.members_json),
   db.prepare(tenureShardSQL).bind(epochId,epochAt,JSON.stringify([home])),residentialWorldGeometryFenceStatement(db,G),...events]);
  if(!equal(one(again),t)||!current.success||!equal(current.results,members)||one(typed)?.conflicts!==0||
   !same(one(rights),{version:worldVersion,tick:t.tick,nativeRights:0,popResidents:t.member_count,
    exactResidents:t.member_count,registeredCount:0,publicAssignments:0})||
   !same(await residentialWorldGeometryFenceFromRow(one(geometry),world,G),{...world,geometryDigest:live.geometryDigest}))return null;
  for(const [i,m] of members.entries()){
   const identity={...epoch,ordinal:m.ordinal,cid:m.cid,generation,populationReference:m.population_ref};
   if(!history[i].success||!await verifyEvents(history[i].results,identity,t,m,assigned.find(x=>x.ordinal===m.ordinal)))return null;
  }
  if(!enabled()||!valid(now()))return null;
  return {...world,ordinal,cid,generation,populationReference,memberRevision,day,district,homeId,householdId,
   committed:true,source:'formal-residence-household-owner',currentHomeVerified:true,
   receiptId:history[index].results[1].proof_id,siteId:homeId,writes:0,
   physicalMoveVerified:false,authorizesMovement:false,authorizesPayment:false};
 }
 return Object.freeze({async readVerifiedHome(scope){
  try{return await read(structuredClone(scope))}catch{return null}
 }});
}
