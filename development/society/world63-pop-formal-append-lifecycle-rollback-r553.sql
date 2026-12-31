DROP TRIGGER society_pop_generated_member_admit_guard;
CREATE TRIGGER IF NOT EXISTS society_pop_generated_member_admit_guard BEFORE INSERT ON society_pop_members BEGIN
 SELECT RAISE(ABORT,'generated_admission_range_required') WHERE
 (NEW.source_kind='generated-npc') <> EXISTS(SELECT 1 FROM society_pop_generated_ranges r JOIN json_each(r.ranges_json) j WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND NEW.ordinal BETWEEN r.ordinal_first AND r.ordinal_last AND NEW.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'));
END;
DROP TRIGGER world63_c38_alias_index_guard;
CREATE TRIGGER world63_c38_alias_index_guard BEFORE INSERT ON world63_c38_alias_index BEGIN
 SELECT RAISE(ABORT,'C38 alias outside active approved formal range') WHERE NOT EXISTS(
 SELECT 1 FROM world63_c38_allocation_manifest m JOIN society_pop_generated_policy p USING(epoch_id,epoch_at)
 JOIN society_pop_generated_ranges r USING(epoch_id,epoch_at),json_each(r.ranges_json) j
 WHERE m.manifest_id=NEW.manifest_id AND m.range_plan_hash=p.plan_hash AND r.origin_district=NEW.origin_district
 AND NEW.formal_ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')
 AND EXISTS(SELECT 1 FROM json_each(m.allocation_json,'$.groups') g,json_each(g.value,'$.sourceRanges') v
 WHERE json_extract(g.value,'$.originDistrict')=NEW.origin_district AND json_extract(g.value,'$.admitted')=1
 AND NEW.source_ordinal BETWEEN json_extract(v.value,'$[0]') AND json_extract(v.value,'$[1]')
 AND (SELECT COALESCE(sum(json_extract(old.value,'$[1]')-json_extract(old.value,'$[0]')+1),0) FROM json_each(g.value,'$.sourceRanges') old WHERE json_extract(old.value,'$[1]')<NEW.source_ordinal)+NEW.source_ordinal-json_extract(v.value,'$[0]')
 = (SELECT COALESCE(sum(json_extract(pr.value,'$[1]')-json_extract(pr.value,'$[0]')+1),0) FROM json_each(r.ranges_json) pr WHERE json_extract(pr.value,'$[1]')<NEW.formal_ordinal)+NEW.formal_ordinal-json_extract(j.value,'$[0]'))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=m.manifest_id)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND (p.ordinal=NEW.formal_ordinal OR p.cid=NEW.formal_cid) AND (p.ordinal<>NEW.formal_ordinal OR p.cid<>NEW.formal_cid OR p.source_kind<>'generated-npc' OR p.generation<>NEW.generation))
 );
END;
DROP TRIGGER world63_formal_motion_guard;
CREATE TRIGGER world63_formal_motion_guard BEFORE INSERT ON world63_formal_motion_receipts BEGIN
 SELECT RAISE(ABORT,'stale formal motion authority') WHERE
 NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms)
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR (NEW.subject_kind='player' AND NOT EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=NEW.subject_key AND json_extract(e.body,'$.cid')=NEW.cid AND json_extract(e.body,'$.generation')=NEW.generation AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.suspended'),0)=0))
 OR (NEW.subject_kind='generated-npc' AND (NEW.generation<>1 OR CAST(CAST(NEW.subject_key AS INTEGER) AS TEXT)<>NEW.subject_key OR (NEW.kind='walk' AND (abs(NEW.x-NEW.x0)+abs(NEW.y-NEW.y0)>80 OR (NEW.x<>NEW.x0 AND NEW.y<>NEW.y0) OR NEW.source_receipt NOT IN ('direction:north','direction:south','direction:east','direction:west')))
 OR (NEW.expected_seq=-1 AND EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=CAST(NEW.subject_key AS INTEGER))) OR NOT EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)) OR NOT EXISTS(SELECT 1 FROM society_pop_generated_ranges r,json_each(r.ranges_json) j WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND CAST(NEW.subject_key AS INTEGER) BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))))
 OR (NEW.expected_seq=-1 AND (NEW.kind IN ('walk','hold') OR NEW.x0<>NEW.x OR NEW.y0<>NEW.y OR EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key)))
 OR (NEW.expected_seq>=0 AND (NEW.kind NOT IN ('walk','hold') OR NEW.subject_kind<>'player' OR NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key AND h.seq=NEW.expected_seq AND h.cid=NEW.cid AND h.generation=NEW.generation AND h.topology_hash=NEW.topology_hash AND h.x=NEW.x0 AND h.y=NEW.y0 AND NEW.real_ms>h.real_ms AND (NEW.kind='hold' AND NEW.x=NEW.x0 AND NEW.y=NEW.y0 OR NEW.kind='walk' AND NEW.real_ms-h.real_ms<=2000) AND NEW.world_ms>=h.world_ms AND NEW.world_version>=h.world_version)));
END;
DROP TRIGGER society_pop_append_legacy_reserved_cid_guard;
DROP TRIGGER society_pop_append_external_member_reserved_cid_guard;
