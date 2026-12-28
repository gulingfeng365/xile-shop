-- Candidate only; no world, location, life, attendance or financial writes.
CREATE TABLE world63_formal_npc_day_plans(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,request_id TEXT NOT NULL,
 ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation=1),
 member_revision INTEGER NOT NULL,member_state_hash TEXT NOT NULL,
 admission_source TEXT NOT NULL CHECK(admission_source IN ('first-batch-range-v1','append-only-tranche-v1')),admission_approval TEXT NOT NULL,manifest_id TEXT NOT NULL,
 world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,day_index INTEGER NOT NULL,
 plan_json TEXT NOT NULL CHECK(json_valid(plan_json)),payload_hash TEXT NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,request_id),UNIQUE(epoch_id,epoch_at,ordinal,day_index,member_revision,world_version),
 CHECK(day_index=CAST((world_ms+28800000)/86400000 AS INTEGER))
);
CREATE TRIGGER world63_formal_npc_day_plan_guard BEFORE INSERT ON world63_formal_npc_day_plans BEGIN
 SELECT RAISE(ABORT,'day plan stale or unverified') WHERE
 NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND json_extract(w.body,'$.format')=2)
 OR NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal=NEW.ordinal AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.revision=NEW.member_revision AND m.state_hash=NEW.member_state_hash AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState') IN ('active','injured','recovering') AND json_type(m.current_json,'$.homeId')='text' AND json_type(m.current_json,'$.district')='text' AND json_type(m.current_json,'$.household')='text')
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR (NEW.admission_source='first-batch-range-v1' AND NOT EXISTS(SELECT 1 FROM society_pop_generated_policy p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.approval_id=NEW.admission_approval))
 OR (NEW.admission_source='append-only-tranche-v1' AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_activations v WHERE v.epoch_id=NEW.epoch_id AND v.epoch_at=NEW.epoch_at AND v.approval_id=NEW.admission_approval AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id)));
END;
CREATE TRIGGER world63_formal_npc_day_plan_no_update BEFORE UPDATE ON world63_formal_npc_day_plans BEGIN SELECT RAISE(ABORT,'immutable day plan'); END;
CREATE TRIGGER world63_formal_npc_day_plan_no_delete BEFORE DELETE ON world63_formal_npc_day_plans BEGIN SELECT RAISE(ABORT,'immutable day plan'); END;
