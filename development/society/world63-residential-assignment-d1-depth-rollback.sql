-- Reverse only the SQL trigger definition, not rows or events. This restores known Workerd expression-depth failure; disable writer before any rollback.
DROP TRIGGER world63_residential_family_assignment_guard_v1;
CREATE TRIGGER world63_residential_family_assignment_guard_v1 BEFORE INSERT ON world63_residential_family_assignment_v1 BEGIN
 SELECT RAISE(ABORT,'residential_assignment_stale_or_ineligible') WHERE NOT EXISTS (
 SELECT 1 FROM world63_residential_unit_registration_v1 r JOIN society_world w ON w.singleton=1
 WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.home_id=NEW.home_id AND r.verified_sleeping_places>=NEW.member_count
 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')>=NEW.world_ms
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.development') d WHERE d.key=r.door_id)
 AND NOT EXISTS(SELECT 1 FROM json_each(w.body,'$.works') d WHERE d.key=r.door_id)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j WHERE e.kind IN ('people','npcs') AND j.type='object' AND (
 json_extract(j.value,'$.home') IN(r.door_id,r.floor_key,r.home_id)
 OR (substr(json_extract(j.value,'$.home'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(j.value,'$.home'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR (substr(json_extract(j.value,'$.home'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(r.door_id)+2) GLOB '*[^0-9]*')))
 OR ((json_extract(j.value,'$.door')=r.door_id OR json_extract(j.value,'$.unit')=r.legacy_market_unit) AND (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=r.floor))))
 AND NOT EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND (
 json_extract(p.current_json,'$.homeId') IN(r.door_id,r.floor_key,r.home_id)
 OR (substr(json_extract(p.current_json,'$.homeId'),1,length(r.door_id)+1)=r.door_id||'#' AND (CAST(substr(json_extract(p.current_json,'$.homeId'),length(r.door_id)+2) AS INTEGER)/100=r.floor OR (substr(json_extract(p.current_json,'$.homeId'),length(r.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(p.current_json,'$.homeId'),length(r.door_id)+2) GLOB '*[^0-9]*')))))
 AND NEW.member_count=(SELECT count(*) FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND json_extract(p.current_json,'$.household')=NEW.household_id)
 AND NEW.member_count=(SELECT count(DISTINCT json_extract(j.value,'$.ordinal')) FROM json_each(NEW.members_json) j)
 AND NOT EXISTS(SELECT 1 FROM json_each(NEW.members_json) j WHERE NOT EXISTS(
 SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=json_extract(j.value,'$.ordinal') AND p.cid=json_extract(j.value,'$.cid') AND p.generation=json_extract(j.value,'$.generation') AND p.revision=json_extract(j.value,'$.revision') AND p.state_hash=json_extract(j.value,'$.stateHash')
 AND p.source_kind='generated-npc' AND json_extract(p.current_json,'$.household')=NEW.household_id AND json_extract(p.current_json,'$.homeId') IS NULL
 AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m JOIN world63_c38_alias_index i USING(manifest_id) WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND i.formal_ordinal=p.ordinal AND i.formal_cid=p.cid AND i.generation=p.generation AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=m.manifest_id)
 AND (EXISTS(SELECT 1 FROM society_pop_generated_ranges r,json_each(r.ranges_json) j WHERE r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at AND p.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))
 OR EXISTS(SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id) JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id JOIN society_pop_append_tranche_shards s USING(tranche_id) WHERE t.c38_manifest_id=m.manifest_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND p.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((p.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((p.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((p.ordinal-s.ordinal_first)%8)%4))&1=1 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id))))
 AND EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=p.epoch_id AND a.epoch_at=p.epoch_at AND a.ordinal=p.ordinal AND a.cid=p.cid AND a.generation=p.generation AND a.event_type='household' AND json_extract(a.payload_json,'$.data.householdId')=NEW.household_id))));
END;
