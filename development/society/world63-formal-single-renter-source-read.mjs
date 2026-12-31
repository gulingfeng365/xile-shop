// Read-only source gate for the #994 / #1258 single-renter replay.
// Current formal source has no committed collective separation + retained
// rights + voluntary consent + post-rent occupancy closure. Never turn a
// typed journal or individual POP address into that missing owner bundle.
// No HTTP, production operations, migration, or ID-returning result.
export const formalSingleRenterSourceAuthority=Symbol('internal scoped formal single-renter source read only');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x&&!/[\u0000-\u001f]/.test(x);
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const CID=x=>typeof x==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(x);
const sameKeys=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const missingSources=Object.freeze([
 'committed-personal-consent-and-lawful-source-departure',
 'committed-retained-household-and-renewed-existing-occupancy',
 'immutable-typed-tenancy-original-preflight-and-complete-owner-receipt',
 'separate-owner-confirmed-current-renter-occupancy',
 'authorized-formal-household-replay-host'
]);
const closed=(reason,extra={})=>({ok:false,status:'blocked',reason,readOnly:true,writes:0,
 authorizesMove:false,authorizesLease:false,authorizesPayment:false,ownerBundle:null,...extra});
export const formalSingleRenterAggregateSQL=`WITH epoch AS (SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1),
head AS (SELECT version,json_extract(body,'$.tick') tick FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2),
events AS (SELECT p.event_type,p.ordinal,p.cid,p.generation,p.revision,p.request_id,p.proof_id,p.expected_revision,p.world_version,p.payload_hash,p.epoch_id,p.epoch_at FROM society_pop_events p JOIN epoch e USING(epoch_id,epoch_at) WHERE p.event_type IN ('household','residence')),
valid_events AS (SELECT p.event_type FROM events p JOIN society_pop_authority_proofs a ON a.epoch_id=p.epoch_id AND a.epoch_at=p.epoch_at AND a.proof_id=p.proof_id AND a.kind='event' AND a.ordinal=p.ordinal AND a.cid=p.cid AND a.generation=p.generation AND a.expected_revision=p.expected_revision AND a.world_version=p.world_version AND a.payload_hash=p.payload_hash AND a.authority_domain=CASE p.event_type WHEN 'household' THEN 'formal-household' ELSE 'formal-residence' END AND a.consumed_request='event:'||p.request_id)
SELECT head.version,
(SELECT count(*) FROM world63_c38_initial_household_receipt_v1 h JOIN epoch e USING(epoch_id,epoch_at)) initial_households,
(SELECT count(*) FROM world63_c38_initial_household_receipt_v1 h JOIN epoch e USING(epoch_id,epoch_at) WHERE h.member_count>1) initial_multi_households,
(SELECT count(*) FROM world63_residential_family_assignment_v1 a JOIN epoch e USING(epoch_id,epoch_at)) public_assignments,
(SELECT count(*) FROM world63_residential_family_assignment_v1 a JOIN epoch e USING(epoch_id,epoch_at) WHERE a.member_count>1) public_multi_assignments,
(SELECT count(*) FROM events WHERE event_type='household') household_events,
(SELECT count(*) FROM valid_events WHERE event_type='household') exact_household_proofs,
(SELECT count(*) FROM events WHERE event_type='residence') residence_events,
(SELECT count(*) FROM valid_events WHERE event_type='residence') exact_residence_proofs,
(SELECT count(*) FROM society_npc_economic_principals p JOIN epoch e USING(epoch_id,epoch_at)) typed_principals,
(SELECT count(*) FROM society_npc_economic_principals p JOIN epoch e USING(epoch_id,epoch_at) WHERE json_type(p.actor_json,'$.lease')='object' AND json_type(p.actor_json,'$.lease.until')='integer' AND json_extract(p.actor_json,'$.lease.until')>head.tick) active_typed_leases,
(SELECT count(*) FROM society_npc_economic_authorizations a JOIN society_npc_economic_principals p USING(principal_key) JOIN epoch e USING(epoch_id,epoch_at) WHERE a.kind='npc-rent') rent_authorizations,
(SELECT count(*) FROM society_npc_economic_authorizations a JOIN society_npc_economic_principals p USING(principal_key) JOIN epoch e USING(epoch_id,epoch_at) JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id AND r.command='npc-rent' AND r.version=a.world_version+1 AND r.delta=a.delta WHERE a.kind='npc-rent') exact_rent_commits FROM head CROSS JOIN epoch`;
const aggregateFields=['initial_households','initial_multi_households','public_assignments','public_multi_assignments',
 'household_events','exact_household_proofs','residence_events','exact_residence_proofs',
 'typed_principals','active_typed_leases','rent_authorizations','exact_rent_commits'];
export async function readFormalSingleRenterReadiness(db,authority) {
 if(authority!==formalSingleRenterSourceAuthority||!db?.prepare)return closed('scope-required');
 try{
  const v=await db.prepare(formalSingleRenterAggregateSQL).first();
  if(!v||!N(v.version,1)||!aggregateFields.every(k=>N(v[k]))||v.initial_multi_households>v.initial_households||
    v.public_multi_assignments>v.public_assignments||v.exact_household_proofs>v.household_events||
    v.exact_residence_proofs>v.residence_events||v.active_typed_leases>v.typed_principals||
    v.exact_rent_commits>v.rent_authorizations)return closed('canonical-source-unverified');
  return closed('existing-formal-owner-closure-missing',{worldVersion:v.version,
    observed:Object.fromEntries(aggregateFields.map(k=>[k,v[k]])),
    missingSources:[...missingSources]});
 }catch{return closed('canonical-source-unavailable')}
}
const scopeKeys=['epochId','epochAt','worldVersion','worldMs','tick','cid','generation','ordinal',
 'sourceHouseholdId','sourceHomeId','sourceAssignmentId','sourceInitialReceiptId','targetHouseholdId','targetHomeId',
 'householdRequestId','residenceRequestId','leaseRequestId','leaseProofDigest','priorHash','currentHash'];
function lookupScope(x){
 if(!sameKeys(x,scopeKeys)||!['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(x.epochId)||
   !N(x.epochAt)||!N(x.worldVersion,1)||!N(x.worldMs,x.epochAt)||!N(x.tick)||!CID(x.cid)||x.generation!==1||
   !N(x.ordinal,1)||x.ordinal>25000000||
   !['sourceHouseholdId','sourceHomeId','sourceAssignmentId','sourceInitialReceiptId','targetHouseholdId','targetHomeId',
   'householdRequestId','residenceRequestId','leaseRequestId'].every(k=>K(x[k]))||
   x.sourceHouseholdId===x.targetHouseholdId||x.sourceHomeId===x.targetHomeId||
   new Set([x.householdRequestId,x.residenceRequestId,x.leaseRequestId]).size!==3||
   ![x.leaseProofDigest,x.priorHash,x.currentHash].every(H))return null;
 const m=/^(road-\d+)#([0-9]+)$/.exec(x.targetHomeId);
 if(!m)return null; const room=Number(m[2]),floor=Math.floor(room/100);
 if(!N(floor,1)||floor>999||room!==floor*100+1||m[2]!==String(room))return null;
 return {...x,targetDoor:m[1],targetFloor:floor,targetFloorKey:m[1]+':'+floor};
}
// Only booleans leave the SQL bridge. Parameter is the scoped, verified owner
// lookup supplied by a trusted internal resolver, never a browser's CID/IDs.
// A complete historical assignment proves who held it then, not that its
// immutable roster has been lawfully amended after someone departs.
const validEventJoin=`JOIN society_pop_authority_proofs a ON a.epoch_id=b.epoch_id AND a.epoch_at=b.epoch_at
 AND a.proof_id=b.proof_id AND a.kind='event' AND a.ordinal=b.ordinal AND a.cid=b.cid AND a.generation=b.generation
 AND a.expected_revision=b.expected_revision AND a.world_version=b.world_version AND a.payload_hash=b.payload_hash
 AND a.authority_domain=CASE b.event_type WHEN 'household' THEN 'formal-household' WHEN 'residence' THEN 'formal-residence' WHEN 'appointment' THEN 'formal-employment' WHEN 'leave' THEN 'formal-employment' WHEN 'attendance' THEN 'formal-attendance' WHEN 'life-state' THEN 'formal-lifecycle' END
 AND a.consumed_request='event:'||b.request_id
 AND json_extract(b.payload_json,'$.epochId')=b.epoch_id AND json_extract(b.payload_json,'$.epochAt')=b.epoch_at
 AND json_extract(b.payload_json,'$.ordinal')=b.ordinal AND json_extract(b.payload_json,'$.cid')=b.cid AND json_extract(b.payload_json,'$.generation')=b.generation
 AND json_extract(b.payload_json,'$.requestId')=b.request_id AND json_extract(b.payload_json,'$.proofId')=b.proof_id AND json_extract(b.payload_json,'$.type')=b.event_type
 AND json_extract(b.payload_json,'$.expectedRevision')=b.expected_revision AND json_extract(b.payload_json,'$.worldVersion')=b.world_version AND json_extract(b.payload_json,'$.worldMs')=b.world_ms`;
const targetMatch=ref=>`(${ref} IN (q.targetHomeId,q.targetDoor,q.targetFloorKey)
 OR (substr(${ref},1,length(q.targetDoor)+1)=q.targetDoor||'#' AND
 (CAST(substr(${ref},length(q.targetDoor)+2) AS INTEGER)/100=q.targetFloor
 OR substr(${ref},length(q.targetDoor)+2)='' OR substr(${ref},length(q.targetDoor)+2) GLOB '*[^0-9]*')))`;
const otherRight=(j,unit)=>`(${targetMatch("json_extract("+j+",'$.home')")} OR
 ((json_extract(${j},'$.door')=q.targetDoor OR json_extract(${j},'$.unit')=${unit})
 AND (json_type(${j},'$.floor') IS NOT 'integer' OR json_extract(${j},'$.floor')=q.targetFloor)))`;
export const formalSingleRenterScopedSQL=`WITH q AS (SELECT
${[...scopeKeys,'targetDoor','targetFloor','targetFloorKey'].map(k=>"json_extract(?1,'$."+k+"') "+k).join(',')}),
epoch AS (SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1),
head AS (SELECT w.version FROM society_world w CROSS JOIN q CROSS JOIN epoch e WHERE w.singleton=1
 AND w.version=q.worldVersion AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=q.worldMs
 AND json_extract(w.body,'$.tick')=q.tick AND e.epoch_id=q.epochId AND e.epoch_at=q.epochAt),
source AS (SELECT h.members_json initialRoster,a.members_json oldRoster,a.member_count,a.world_version,a.world_ms
 FROM q CROSS JOIN head JOIN world63_c38_initial_household_receipt_v1 h ON h.epoch_id=q.epochId AND h.epoch_at=q.epochAt AND h.household_id=q.sourceHouseholdId AND h.decision_receipt=q.sourceInitialReceiptId
 JOIN world63_residential_family_assignment_v1 a ON a.epoch_id=h.epoch_id AND a.epoch_at=h.epoch_at AND a.household_id=h.household_id AND a.home_id=q.sourceHomeId AND a.assignment_id=q.sourceAssignmentId
 JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.home_id=a.home_id AND r.verified_sleeping_places>=a.member_count
 WHERE h.member_count BETWEEN 2 AND 4 AND a.member_count=h.member_count AND a.world_version<=head.version AND h.world_version<=a.world_version AND h.world_ms<=a.world_ms
 AND json_array_length(h.members_json)=h.member_count AND json_array_length(a.members_json)=a.member_count
 AND a.member_count=(SELECT count(DISTINCT json_extract(value,'$.ordinal')) FROM json_each(a.members_json))
 AND EXISTS(SELECT 1 FROM json_each(a.members_json) j WHERE json_extract(j.value,'$.ordinal')=q.ordinal AND json_extract(j.value,'$.cid')=q.cid AND json_extract(j.value,'$.generation')=q.generation)
 AND NOT EXISTS(SELECT 1 FROM json_each(a.members_json) j WHERE NOT EXISTS(SELECT 1 FROM json_each(h.members_json) k WHERE json_extract(k.value,'$.ordinal')=json_extract(j.value,'$.ordinal') AND json_extract(k.value,'$.cid')=json_extract(j.value,'$.cid') AND json_extract(k.value,'$.generation')=json_extract(j.value,'$.generation')))),
he AS (SELECT b.* FROM q CROSS JOIN head JOIN society_pop_events b ON b.epoch_id=q.epochId AND b.epoch_at=q.epochAt AND b.ordinal=q.ordinal AND b.cid=q.cid AND b.generation=q.generation AND b.request_id=q.householdRequestId AND b.event_type='household'
 ${validEventJoin}
 WHERE b.world_version<=head.version AND b.world_ms<=q.worldMs AND b.revision=b.expected_revision+1 AND b.prior_state_hash=q.priorHash
 AND json_extract(b.payload_json,'$.data.householdId')=q.targetHouseholdId AND json_extract(b.next_state_json,'$.household')=q.targetHouseholdId AND json_extract(b.next_state_json,'$.homeId')=q.sourceHomeId),
pre AS (SELECT b.* FROM q CROSS JOIN he JOIN society_pop_events b ON b.epoch_id=he.epoch_id AND b.epoch_at=he.epoch_at AND b.ordinal=he.ordinal AND b.cid=he.cid AND b.generation=he.generation AND b.revision=he.expected_revision AND b.next_state_hash=he.prior_state_hash
 ${validEventJoin}
 WHERE b.world_version<=he.world_version AND b.world_ms<=he.world_ms AND json_extract(b.next_state_json,'$.household')=q.sourceHouseholdId AND json_extract(b.next_state_json,'$.homeId')=q.sourceHomeId),
re AS (SELECT b.* FROM q CROSS JOIN head JOIN he JOIN society_pop_events b ON b.epoch_id=he.epoch_id AND b.epoch_at=he.epoch_at AND b.ordinal=he.ordinal AND b.cid=he.cid AND b.generation=he.generation AND b.request_id=q.residenceRequestId AND b.event_type='residence'
 ${validEventJoin}
 WHERE b.world_version<=head.version AND b.world_ms<=q.worldMs AND b.world_ms>=he.world_ms AND b.world_version>=he.world_version AND b.expected_revision=he.revision AND b.prior_state_hash=he.next_state_hash AND b.revision=b.expected_revision+1
 AND b.next_state_hash=q.currentHash AND json_extract(b.payload_json,'$.data.homeId')=q.targetHomeId AND json_extract(b.next_state_json,'$.homeId')=q.targetHomeId AND json_extract(b.next_state_json,'$.household')=q.targetHouseholdId),
mover AS (SELECT m.* FROM q CROSS JOIN re JOIN society_pop_members m ON m.epoch_id=re.epoch_id AND m.epoch_at=re.epoch_at AND m.ordinal=re.ordinal AND m.cid=re.cid AND m.generation=re.generation AND m.revision=re.revision AND m.state_hash=re.next_state_hash AND m.current_json=re.next_state_json AND m.last_request=re.request_id AND m.world_version=re.world_version AND m.last_world_ms=re.world_ms AND m.source_kind='generated-npc'
 WHERE json_extract(m.current_json,'$.household')=q.targetHouseholdId AND json_extract(m.current_json,'$.homeId')=q.targetHomeId AND json_extract(m.current_json,'$.lifeState')='active'),
retained AS (SELECT s.member_count-1 n FROM source s CROSS JOIN q
 WHERE s.member_count-1=(SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=q.epochId AND m.epoch_at=q.epochAt AND json_extract(m.current_json,'$.household')=q.sourceHouseholdId)
 AND NOT EXISTS(SELECT 1 FROM json_each(s.oldRoster) j WHERE json_extract(j.value,'$.cid')<>q.cid AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=q.epochId AND m.epoch_at=q.epochAt AND m.ordinal=json_extract(j.value,'$.ordinal') AND m.cid=json_extract(j.value,'$.cid') AND m.generation=json_extract(j.value,'$.generation') AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.household')=q.sourceHouseholdId AND json_extract(m.current_json,'$.homeId')=q.sourceHomeId))),
lease AS (SELECT p.principal_key,a.actor_next,a.world_version beforeVersion,r.version afterVersion
 FROM q CROSS JOIN he CROSS JOIN re
 JOIN society_npc_economic_principals p ON p.epoch_id=q.epochId AND p.epoch_at=q.epochAt AND p.ordinal=q.ordinal AND p.cid=q.cid AND p.generation=q.generation
 JOIN society_npc_economic_authorizations a ON a.principal_key=p.principal_key AND a.request_id=q.leaseRequestId AND a.proof_id=q.leaseProofDigest AND a.kind='npc-rent'
 JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id AND r.command='npc-rent' AND r.version=a.world_version+1 AND r.delta=a.delta AND r.world_ms=a.world_ms
 WHERE a.member_revision=he.revision AND a.member_hash=he.next_state_hash AND a.world_version>=he.world_version AND r.version<=re.world_version AND a.world_ms>=he.world_ms AND r.world_ms<=re.world_ms
 AND a.delta<0 AND json_type(a.firm_old,'$.cash')='integer' AND json_type(a.firm_next,'$.cash')='integer' AND json_extract(a.firm_old,'$.cash')-json_extract(a.firm_next,'$.cash')=a.delta
 AND p.actor_revision>=a.actor_revision+1 AND json_type(a.actor_old,'$.lease') IS NOT 'object' AND json_type(a.actor_old,'$.homeTitle') IS NOT 'object'
 AND json_type(a.actor_next,'$.lease')='object' AND json_type(p.actor_json,'$.lease')='object'
 AND json_extract(a.actor_next,'$.lease')=json_extract(p.actor_json,'$.lease') AND json_extract(p.actor_json,'$.lease.home')=q.targetHomeId
 AND json_extract(p.actor_json,'$.lease.door')=q.targetDoor AND json_extract(p.actor_json,'$.lease.floor')=q.targetFloor
 AND json_type(p.actor_json,'$.homeTitle') IS NOT 'object' AND json_type(p.actor_json,'$.lease.unit')='integer' AND json_extract(p.actor_json,'$.lease.unit') BETWEEN 0 AND 1889 AND json_type(p.actor_json,'$.lease.until')='integer' AND json_extract(p.actor_json,'$.lease.until')>q.tick),
exclusive_ref AS (SELECT 1 ok FROM q CROSS JOIN mover CROSS JOIN lease t
 WHERE 1=(SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=q.epochId AND m.epoch_at=q.epochAt AND json_extract(m.current_json,'$.household')=q.targetHouseholdId)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=q.epochId AND m.epoch_at=q.epochAt AND m.cid<>q.cid AND ${targetMatch("json_extract(m.current_json,'$.homeId')")})
 AND NOT EXISTS(SELECT 1 FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j WHERE e.kind IN ('people','npcs') AND json_valid(e.body) AND j.type='object' AND ${otherRight('j.value',"json_extract(t.actor_next,'$.lease.unit')")})
 AND NOT EXISTS(SELECT 1 FROM society_npc_economic_principals p JOIN json_each(json_array(json_extract(p.actor_json,'$.lease'),json_extract(p.actor_json,'$.homeTitle'))) j WHERE p.principal_key<>t.principal_key AND p.epoch_id=q.epochId AND p.epoch_at=q.epochAt AND j.type='object' AND ${otherRight('j.value',"json_extract(t.actor_next,'$.lease.unit')")})
 AND NOT EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 a WHERE a.epoch_id=q.epochId AND a.epoch_at=q.epochAt AND ${targetMatch("a.home_id")}))
SELECT head.version,
 EXISTS(SELECT 1 FROM source) historicSourceRoster,
 EXISTS(SELECT 1 FROM retained) remainingRosterStillAtOldAddress,
 EXISTS(SELECT 1 FROM he JOIN pre JOIN source s WHERE s.world_version<=pre.world_version AND s.world_ms<=pre.world_ms) exactHouseholdEvent,
 EXISTS(SELECT 1 FROM re) exactResidenceEvent,
 EXISTS(SELECT 1 FROM mover) currentCanonicalMemberAddress,
 EXISTS(SELECT 1 FROM lease) activeTypedLeaseAndJournal,
 EXISTS(SELECT 1 FROM exclusive_ref) exclusiveCurrentCanonicalAddressReference
FROM head`;
const flags=['historicSourceRoster','remainingRosterStillAtOldAddress','exactHouseholdEvent','exactResidenceEvent',
 'currentCanonicalMemberAddress','activeTypedLeaseAndJournal','exclusiveCurrentCanonicalAddressReference'];
// Selected-reference inspection is deliberately not a general record tool.
// In the absence of real owner authorization it cannot query a selected row.
export function createFormalSingleRenterSourceGate({db,readVerifiedScopedLookup}={},authority) {
 const active=authority===formalSingleRenterSourceAuthority&&!!db?.prepare&&typeof readVerifiedScopedLookup==='function';
 return Object.freeze({available:false,inspectionAvailable:active,async inspect(eventRef) {
  if(!active||!K(eventRef))return closed('scoped-owner-lookup-unavailable');
  try{
   const lookup=await readVerifiedScopedLookup(Object.freeze({eventRef}));
   if(!sameKeys(lookup,['verified','scopeKind','eventRef','scope'])||lookup.verified!==true||
     lookup.scopeKind!=='internal-formal-single-renter-source-evidence-v1'||lookup.eventRef!==eventRef)return closed('scoped-owner-lookup-unverified');
   const s=lookupScope(lookup.scope);if(!s)return closed('scoped-owner-lookup-unverified');
   const v=await db.prepare(formalSingleRenterScopedSQL).bind(JSON.stringify(s)).first();
   if(!v||v.version!==s.worldVersion||!flags.every(k=>v[k]===0||v[k]===1))return closed('world-or-canonical-evidence-unverified');
   const facts=Object.fromEntries(flags.map(k=>[k,v[k]===1]));
   // Source facts are never converted into consent or a post-move legal
   // occupancy grant. Historic assignment has an immutable original roster.
   return closed('existing-formal-owner-closure-missing',{worldVersion:v.version,observed:facts,
     missingSources:[...missingSources]});
  }catch{return closed('canonical-source-unavailable')}
 },async readCommittedRenterSeparation(){
  // No formal source produces #1258's complete owner bundle here, and its
  // target is synthetic-only. Do not relabel a formal epoch or emit one.
  return null;
 }});
}
