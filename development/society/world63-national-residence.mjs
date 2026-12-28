// Isolated server-side read. Only verified public family occupancy is covered.
// A physical registration, planning model, lease quote or client pose confers
// no occupancy. This proof never attests a journey, door crossing or presence.
import {formalNpcEconomyPrincipalAuthority,readFormalNpcPrincipal} from './world63-formal-npc-economy-principal.mjs';
import {formalPopDurableAuthority,formalPopEventProofDescriptor} from './world63-pop-formal-durable.mjs';
import {openVerifiedResidentialGeometryCatalogue,residentialRegistrationAuthority,
 residentialGeometryProofSha,residentialGrantBytes} from './world63-residential-unit-registration.mjs';
import {urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
import {createInitialHousingBatchOwner,initialHousingBatchAuthority} from './world63-initial-housing-batch-owner.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
import {residentialWorldGeometryAuthority as G,readResidentialWorldGeometry,
 residentialWorldGeometryFenceStatement,residentialWorldGeometryFenceFromRow} from './world63-residential-live-topology.mjs';
import {typedFloorConflicts,readInstalledFamilyFloor,installedFamilyFloorStatement} from './world63-national-family-floor.mjs';
import {tenureShardSQL} from './world63-housing-tenure-shard.mjs';
import {bakeryCommuteBytes} from './world63-npc-bakery-commute-owner.mjs';
import {national} from '../../site/city2d-grid.js';

const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
 b=>b.toString(16).padStart(2,'0')).join('');
const hash=x=>sha(residentialGrantBytes(x));
const key=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const matches=(a,b)=>Object.entries(b).every(([k,v])=>a?.[k]===v);
const bindingSQL=`SELECT m.population_ref,m.state_hash,a.*,u.settlement_class,u.cohort,u.plan_sha,
 i.source_ordinal,h.source_digest,h.members_json original_members,b.scope_json,b.approval_hash,
 e.request_id,e.payload_json,e.payload_hash,e.proof_id,e.expected_revision,e.prior_state_hash,p.authority_domain
 FROM society_pop_members m
 JOIN society_npc_economic_principals n USING(epoch_id,epoch_at,ordinal,cid,generation)
 JOIN bank_accounts bank ON bank.npc_principal_key=n.principal_key AND bank.user_id IS NULL AND bank.frozen=0
 JOIN world63_residential_family_assignment_v1 a ON a.epoch_id=m.epoch_id AND a.epoch_at=m.epoch_at
  AND a.home_id=json_extract(m.current_json,'$.homeId') AND a.household_id=json_extract(m.current_json,'$.household')
 JOIN world63_residential_urban_quota_use_v1 u ON u.epoch_id=a.epoch_id AND u.epoch_at=a.epoch_at
  AND u.assignment_id=a.assignment_id AND u.home_id=a.home_id AND u.household_size=a.member_count
  AND u.district=json_extract(m.current_json,'$.district')
 JOIN world63_c38_initial_household_receipt_v1 h ON h.epoch_id=a.epoch_id AND h.epoch_at=a.epoch_at
  AND h.household_id=a.household_id AND h.batch_approval_id=a.batch_approval_id AND h.cohort=u.cohort
  AND h.member_count=a.member_count AND h.district=u.district
 JOIN world63_c38_allocation_manifest manifest ON manifest.epoch_id=m.epoch_id AND manifest.epoch_at=m.epoch_at
  AND manifest.manifest_id=h.manifest_id
 JOIN world63_c38_alias_index i ON i.manifest_id=manifest.manifest_id AND i.formal_ordinal=m.ordinal
  AND i.formal_cid=m.cid AND i.generation=m.generation AND i.origin_district=u.district
 JOIN world63_initial_housing_batch_approval_v1 b ON b.epoch_id=a.epoch_id AND b.epoch_at=a.epoch_at
  AND b.approval_id=a.batch_approval_id AND b.quota_plan_sha=u.plan_sha
 JOIN society_pop_events e ON e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal
  AND e.cid=m.cid AND e.generation=m.generation AND e.event_type='residence'
  AND e.world_version=a.world_version AND e.world_ms=a.world_ms AND e.revision=e.expected_revision+1
  AND e.revision<=m.revision AND NOT EXISTS(
  SELECT 1 FROM society_pop_events newer WHERE newer.epoch_id=m.epoch_id AND newer.epoch_at=m.epoch_at
  AND newer.ordinal=m.ordinal AND newer.event_type='residence' AND newer.revision>e.revision)
 JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id
  AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation AND p.kind='event'
  AND p.consumed_request=('event:'||e.request_id) AND p.expected_revision=e.expected_revision AND p.world_version=e.world_version AND p.payload_hash=e.payload_hash
 WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=? AND m.revision=?
 AND m.source_kind='generated-npc' AND n.principal_key=? AND n.actor_revision=? AND n.actor_json=?
 AND NOT EXISTS(SELECT 1 FROM world63_initial_housing_batch_revocation_v1 r
  WHERE r.epoch_id=b.epoch_id AND r.epoch_at=b.epoch_at AND r.approval_id=b.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=h.manifest_id)
 AND ((h.cohort='first' AND EXISTS(
  SELECT 1 FROM society_pop_generated_ranges r,json_each(r.ranges_json) j
  WHERE r.epoch_id=m.epoch_id AND r.epoch_at=m.epoch_at
  AND m.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')))
 OR (h.cohort='append' AND EXISTS(
  SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id)
  JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id
  JOIN society_pop_append_tranche_shards s USING(tranche_id)
  WHERE t.c38_manifest_id=h.manifest_id AND t.epoch_id=m.epoch_id AND t.epoch_at=m.epoch_at
  AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND m.ordinal BETWEEN s.ordinal_first AND s.ordinal_last
  AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((m.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),
   CASE WHEN ((m.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((m.ordinal-s.ordinal_first)%8)%4))&1=1
  AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id))))
 AND NOT EXISTS(SELECT 1 FROM users WHERE id IN(n.principal_key,m.cid,m.source_key))
 LIMIT 2`;

function grant(r,unit){
 return {epochId:r.epoch_id,epochAt:r.epoch_at,grantId:r.grant_id,decisionReceipt:r.decision_receipt,
  issuerKeyId:r.issuer_key_id,batchApprovalId:r.batch_approval_id,worldVersion:r.world_version,
  issuedAt:r.issued_at,expiresAt:r.expires_at,homeId:r.home_id,geometrySha:unit.geometry_sha,
  catalogueProofSha:unit.catalogue_proof_sha};
}

async function signed(reader,row,p,kind,time){
 const issuer=await reader(p.issuerKeyId,kind);
 return issuer?.valid===true&&issuer.revoked!==true&&p.issuedAt<=time&&time<p.expiresAt&&
  p.expiresAt-p.issuedAt<=3600000&&/^[a-f0-9]{128}$/.test(row.signature_hex)&&
  await hash([p,row.signature_hex])===row.grant_hash&&
  crypto.subtle.verify('Ed25519',issuer.publicKey,Uint8Array.from(row.signature_hex.match(/../g),s=>parseInt(s,16)),
   residentialGrantBytes(p));
}

export function createNationalResidence({env,isolated,geometryRaw,readTrustedIssuer}={}){
 const db=env?.XILE_DB;
 let catalogue;
 const enabled=()=>national&&isolated===true&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&
  db?.batch&&env.XILE_DB===db&&typeof readTrustedIssuer==='function';
 async function verify(q,withHousehold=false){
  if(!enabled()||!key(q.homeId)||!key(q.principalKey))return null;
  const {epochId,epochAt,ordinal,cid,generation,principalKey,memberRevision,worldMs,worldVersion,homeId}=q;
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  if(!v.ok||!v.nativeMarketAccount||!matches(v,{cid,generation,principalKey,memberRevision,worldVersion,worldMs})||
   v.current.homeId!==homeId||!key(v.current.household)||v.current.ownership!=null||v.actor?.lease||v.actor?.homeTitle)return null;
  const lookup=()=>db.prepare(bindingSQL).bind(epochId,epochAt,ordinal,cid,generation,memberRevision,principalKey,v.actorRevision,v.actorRaw);
  const unit=()=>db.prepare('SELECT * FROM world63_residential_unit_registration_v1 WHERE epoch_id=? AND epoch_at=? AND home_id=?')
   .bind(epochId,epochAt,homeId);
  const a=await lookup().first(),r=await unit().first();
  if(!a||!r||a.state_hash!==v.memberHash||a.plan_sha!==urbanQuotaPlanSha||r.catalogue_proof_sha!==residentialGeometryProofSha||
   r.batch_approval_id!==a.batch_approval_id||r.world_version>a.world_version||a.world_version>worldVersion||
   a.world_ms>worldMs||r.district!==v.current.district||a.member_count>r.verified_sleeping_places)return null;
  const registration={...grant(r,r),domain:'world63-physical-unit-registration-v1',basis:'formal-address-registration-only'};
  const occupancy={...grant(a,r),domain:'world63-public-npc-family-occupancy-v1',basis:'formally-authorized-public-occupancy-no-title',
   assignmentId:a.assignment_id,householdId:a.household_id,memberDigest:a.member_digest,
   publicAvailabilityReceipt:a.public_availability_receipt,worldMs:a.world_ms,settlementClass:a.settlement_class,
   cohort:a.cohort,quotaPlanSha:a.plan_sha,householdSize:a.member_count,district:r.district};
  if(!await signed(readTrustedIssuer,r,registration,'register',r.registered_at)||
   !await signed(readTrustedIssuer,a,occupancy,'assign',a.assigned_at))return null;
  // Recheck the signed decision at its immutable execution time. Grant windows
  // limit assignment, not continued residence. Revocations are checked today.
  const batch=createInitialHousingBatchOwner({db,readTrustedIssuer:async(...args)=>{
   const issuer=await readTrustedIssuer(...args);
   return issuer?.revoked===true?null:issuer;
  },now:()=>a.assigned_at,validateCandidate:()=>false});
  const decision=await batch.decision({...occupancy,sourceDigest:a.source_digest},initialHousingBatchAuthority);
  const scope=JSON.parse(a.scope_json);
  if(!decision?.publicOccupancyAuthorized||decision.publicAvailabilityReceipt!==a.public_availability_receipt||
   !matches(scope,{epochId,epochAt,approvalId:a.batch_approval_id,geometryProofSha:r.catalogue_proof_sha,quotaPlanSha:a.plan_sha}))return null;
  const members=JSON.parse(a.members_json),who={ordinal,cid,generation};
  if(members.length!==a.member_count||await hash(members)!==a.member_digest||
   !members.some(m=>matches(m,{...who,revision:a.expected_revision,stateHash:a.prior_state_hash}))||
   !JSON.parse(a.original_members).some(m=>matches(m,{...who,sourceOrdinal:a.source_ordinal})))return null;
  const id=await hash([a.assignment_id,ordinal,cid,generation]);
  const event={epochId,epochAt,...who,populationReference:a.population_ref,requestId:'residence-'+id,
   proofId:'residence-proof-'+id,expectedRevision:a.expected_revision,worldMs:a.world_ms,worldVersion:a.world_version,
   type:'residence',data:{district:r.district,homeId}};
  const desc=await formalPopEventProofDescriptor(event,formalPopDurableAuthority);
  if(!desc||event.requestId!==a.request_id||desc.proofId!==a.proof_id||desc.authorityDomain!==a.authority_domain||
   desc.payloadHash!==a.payload_hash||await hash(JSON.parse(a.payload_json))!==a.payload_hash)return null;
  catalogue??=openVerifiedResidentialGeometryCatalogue(geometryRaw,residentialRegistrationAuthority);
  const row=await (await catalogue)?.get(homeId);
  if(!row||!matches(row,{geometrySha:r.geometry_sha,door:r.door_id,floor:r.floor,room:r.room,floorKey:r.floor_key,
   legacyMarketFloor:r.legacy_market_floor,legacyMarketUnit:r.legacy_market_unit,city:r.city,district:r.district}))return null;
  const world={epochId,epochAt,worldVersion,worldMs},live=await readResidentialWorldGeometry(env,world,G);
  if(live?.worldMs!==worldMs)return null;
  const alternative=r.verified_sleeping_places>1;
  const family=alternative?await readInstalledFamilyFloor({env,isolated,readTrustedIssuer,live,row,
   binding:{householdId:a.household_id,sourceDigest:a.source_digest,batchApprovalId:r.batch_approval_id,
    memberCount:a.member_count,registeredAt:r.registered_at,registrationVersion:r.world_version}}):null;
  const floor=alternative?family?.geometry:await verifyRegisteredFloorGeometry(live.map,row,world);
  if(!floor?.verified||floor.sleepingPlacesVerified!==r.verified_sleeping_places)return null;
  // One final read transaction, including independent existing rights and live geometry.
  const [binding,physical,rights,geometry,typed,installation]=await db.batch([lookup(),unit(),
   db.prepare(tenureShardSQL).bind(epochId,epochAt,JSON.stringify([{...row,exclusiveScope:'floor',nativeMarketListingExact:false}])),
   residentialWorldGeometryFenceStatement(db,G),
   typedFloorConflicts(db,row),...(alternative?[installedFamilyFloorStatement(db,world,row)]:[])]);
  const one=s=>s.success!==false&&s.results.length===1?s.results[0]:null;
  if(alternative&&JSON.stringify(one(installation))!==JSON.stringify(family.record))return null;
  if(one(typed)?.conflicts!==0||JSON.stringify(one(binding))!==JSON.stringify(a)||JSON.stringify(one(physical))!==JSON.stringify(r)||
   !matches(one(rights),{version:worldVersion,nativeRights:0,registeredCount:1,exactRegistration:1,publicAssignments:1,
    exactAssignments:1,popResidents:a.member_count,exactResidents:a.member_count,assignedMatchedResidents:a.member_count}))return null;
  const data=one(geometry),fence=await residentialWorldGeometryFenceFromRow(data,world,G);
  if(!matches(fence,{...world,geometryDigest:live.geometryDigest}))return null;
  const topologyHash=await sha(bakeryCommuteBytes(['formal-motion-topology-v1',epochId,epochAt,
   JSON.parse(data.works??'{}'),JSON.parse(data.development??'{}'),JSON.parse(data.fronts).sort((x,y)=>x.firm-y.firm)]));
  const proofId=a.proof_id;
  if(!enabled())return null;
  const common={verified:true,principalKey,memberRevision,proofId,homeId,householdId:a.household_id,authorizesMove:false};
  // Identity-bearing membership stays on the server, out of movement hashes.
  if(withHousehold)return {...common,...world,assignmentId:a.assignment_id,memberDigest:a.member_digest,
   members:members.map(({ordinal,cid,generation})=>({ordinal,cid,generation}))};
  // A family installation has different room coordinates from the default
  // floor. Do not give the motion service the legacy indoor landing.
  if(alternative)return {...common,floorKey:r.floor_key,floor:r.floor,doorId:r.door_id,
   city:r.city,topologyHash,interior:family.interior};
  return {...common,doorId:r.door_id,door:[...row.entrance],
   shoulder:[...row.shoulder],entryRoom:r.door_id+':1',entry:[420,490],room:r.floor_key,inside:[420,490],
   floor:r.floor,floorKey:r.floor_key,access:row.access,unitRoom:r.room,city:r.city,topologyHash};
 }
 return Object.freeze({async readResidence(scope){
  try{return await verify(structuredClone(scope))}catch{return null}
 },async readHousehold(scope){
  try{return await verify(structuredClone(scope),true)}catch{return null}
 }});
}
