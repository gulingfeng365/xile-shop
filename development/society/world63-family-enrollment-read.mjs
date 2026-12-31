// Read-only civil registration evidence for the authenticated current life.
// Counts are recorded formal members only, not a model household or a grant.
const formalFamilyEnrollmentSQL=`WITH pin AS (
 SELECT w.version, CAST(json_extract(w.body,'$.now') AS INTEGER) now, e.request_id epoch, e.world_ms epoch_at
 FROM society_world w JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
  AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
   OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 WHERE w.singleton=1 AND w.version=?2 AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?4 AND e.world_ms=?5
), own AS (
 SELECT m.ordinal,m.cid,m.generation,m.revision,m.state_hash,json_extract(m.current_json,'$.household') household,
 json_extract(m.current_json,'$.age') age
 FROM pin p JOIN society_entities e ON e.kind='people' AND e.entity_id=?1 AND e.body=?3 AND e.revision<=p.version
 JOIN society_pop_members m ON m.epoch_id=p.epoch AND m.epoch_at=p.epoch_at
  AND m.source_kind='player' AND m.source_key=e.entity_id AND m.cid=json_extract(e.body,'$.cid')
  AND m.generation=json_extract(e.body,'$.generation')
 WHERE m.world_version<=p.version AND m.last_world_ms<=p.now AND json_extract(m.current_json,'$.lifeState')='active'
  AND json_type(m.current_json,'$.household')='text' AND length(json_extract(m.current_json,'$.household')) BETWEEN 1 AND 128
 AND EXISTS(SELECT 1 FROM society_pop_events x WHERE x.epoch_id=m.epoch_id AND x.epoch_at=m.epoch_at AND x.ordinal=m.ordinal
   AND x.cid=m.cid AND x.generation=m.generation AND x.event_type='household' AND x.world_version<=p.version AND x.world_ms<=p.now
   AND json_extract(x.next_state_json,'$.household')=json_extract(m.current_json,'$.household')
   AND x.revision=(SELECT max(y.revision) FROM society_pop_events y WHERE y.epoch_id=m.epoch_id AND y.epoch_at=m.epoch_at AND y.ordinal=m.ordinal AND y.event_type='household'))
), roster AS (
 SELECT m.ordinal,CASE WHEN m.world_version<=p.version AND m.last_world_ms<=p.now AND m.source_kind IN ('player','generated-npc')
  AND json_extract(m.current_json,'$.lifeState') IN ('active','injured','recovering','incapacitated')
  AND EXISTS(SELECT 1 FROM society_pop_events x WHERE x.epoch_id=m.epoch_id AND x.epoch_at=m.epoch_at AND x.ordinal=m.ordinal
   AND x.cid=m.cid AND x.generation=m.generation AND x.event_type='household' AND x.world_version<=p.version AND x.world_ms<=p.now
   AND json_extract(x.next_state_json,'$.household')=o.household
   AND x.revision=(SELECT max(y.revision) FROM society_pop_events y WHERE y.epoch_id=m.epoch_id AND y.epoch_at=m.epoch_at AND y.ordinal=m.ordinal AND y.event_type='household'))
  THEN 1 ELSE 0 END verified
 FROM pin p JOIN own o JOIN society_pop_members m INDEXED BY world63_family_vehicle_household_v1
  ON m.epoch_id=p.epoch AND m.epoch_at=p.epoch_at AND json_extract(m.current_json,'$.household')=o.household
 ORDER BY m.ordinal LIMIT 65
)
 SELECT o.age,(SELECT count(*) FROM roster) memberCount,(SELECT coalesce(sum(verified),0) FROM roster) verifiedCount,
 EXISTS(SELECT 1 FROM world63_family_vehicle_rights_v1 r
 JOIN world63_c38_allocation_manifest a ON a.manifest_id=r.manifest_id AND a.epoch_id=p.epoch AND a.epoch_at=p.epoch_at
 WHERE r.epoch_id=p.epoch AND r.epoch_at=p.epoch_at AND r.domain='licence' AND r.resource=json_array(o.ordinal,o.cid,o.generation)
 AND r.ordinal=o.ordinal AND r.cid=o.cid AND r.generation=o.generation AND r.household_id=o.household
 AND r.world_version<=p.version AND r.issued_ms<=p.now AND r.until_ms>p.now AND o.age>=18
 AND r.revision=(SELECT max(v.revision) FROM world63_family_vehicle_rights_v1 v WHERE v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND v.domain='licence' AND v.resource=r.resource)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)) licenceRecord
 FROM pin p JOIN own o`;
async function readFormalFamilyEnrollmentEvidence(db,actor,row){
 const base={scope:'authenticated-self-formal-civil-enrollment-records',asOfVersion:row?.version??null,
  ownMembership:'unverified',registeredMemberCount:null,rosterCoverage:'unverified',adult:null,licenceRecord:'unverified',
  grantsDriving:false,grantsPurchase:false,sharedRights:false};
 try{
  const result=await db.prepare(formalFamilyEnrollmentSQL).bind(actor,row.version,row.self,row.now,row.epochStart).first();
  if(!result||!Number.isSafeInteger(result.age)||result.age<0)return base;
  const complete=Number.isSafeInteger(result.memberCount)&&result.memberCount>=1&&result.memberCount<=64&&result.memberCount===result.verifiedCount;
  return {...base,ownMembership:'current-life-household-event-matched',registeredMemberCount:complete?result.memberCount:null,
   rosterCoverage:complete?'current-formal-registered-members-only':'incomplete-or-cap',adult:result.age>=18,
   licenceRecord:result.licenceRecord===1?'current-native-record':result.licenceRecord===0?'no-current-native-record':'unverified'};
 }catch{return base}
}

export {formalFamilyEnrollmentSQL,readFormalFamilyEnrollmentEvidence};
