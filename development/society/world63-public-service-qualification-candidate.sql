-- Additive candidate only. No production migration or seed.
-- Public-service exam and voluntary application proof; no appointment or pay.
CREATE TABLE world63_public_service_qualification_receipts(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,request_id TEXT NOT NULL,
 ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation=1),
 member_revision INTEGER NOT NULL CHECK(member_revision>0),world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,
 manifest_id TEXT NOT NULL,range_approval_id TEXT NOT NULL,employer_uid TEXT NOT NULL,firm_key TEXT NOT NULL,firm_revision INTEGER NOT NULL,
 employer_id TEXT NOT NULL,post_receipt TEXT NOT NULL,city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),sector INTEGER NOT NULL CHECK(sector IN (0,5)),
 role_key TEXT NOT NULL,site_id TEXT NOT NULL,shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL CHECK(shift_end>shift_start),
 choice_receipt TEXT NOT NULL,requested INTEGER NOT NULL CHECK(requested IN (0,1)),paper_version TEXT NOT NULL,
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 4),passed INTEGER NOT NULL CHECK(passed IN (0,1) AND passed=(score>=3 AND requested=1)),
 payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 PRIMARY KEY(epoch_id,epoch_at,request_id),UNIQUE(epoch_id,epoch_at,choice_receipt),UNIQUE(epoch_id,epoch_at,ordinal,post_receipt)
);
CREATE TRIGGER world63_public_service_qualification_guard BEFORE INSERT ON world63_public_service_qualification_receipts BEGIN
 SELECT RAISE(ABORT,'qualification snapshot or authority changed') WHERE
 NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND json_extract(w.body,'$.format')=2)
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR NEW.world_ms>=NEW.shift_end
 OR NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal=NEW.ordinal AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.revision=NEW.member_revision AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.occupation') IS NULL)
 OR NOT EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.manifest_id=NEW.manifest_id AND m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id))
 OR NOT EXISTS(SELECT 1 FROM society_pop_generated_policy p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.approval_id=NEW.range_approval_id)
 OR NOT EXISTS(SELECT 1 FROM society_entities f,json_each(f.body,'$.formalPopPosts') j JOIN society_receipts r ON r.actor=NEW.employer_uid AND r.request_id=NEW.post_receipt WHERE f.kind='firms' AND f.entity_id=NEW.firm_key AND f.revision=NEW.firm_revision AND json_extract(f.body,'$.city')=NEW.city AND json_extract(f.body,'$.sector')=NEW.sector AND json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.sealed'),0)=0
  AND json_extract(j.value,'$.requestId')=NEW.post_receipt AND json_extract(j.value,'$.ordinal')=NEW.ordinal AND json_extract(j.value,'$.employerUid')=NEW.employer_uid AND json_extract(j.value,'$.rangeApprovalId')=NEW.range_approval_id AND json_extract(j.value,'$.roleKey')=NEW.role_key AND json_extract(j.value,'$.siteId')=NEW.site_id AND json_extract(j.value,'$.shiftStart')=NEW.shift_start AND json_extract(j.value,'$.shiftEnd')=NEW.shift_end AND json_extract(j.value,'$.issuedAt')=r.world_ms AND r.delta=0 AND r.version<=f.revision AND json_valid(r.command) AND json_extract(r.command,'$.type')='works' AND json_extract(r.command,'$.op')=CASE NEW.sector WHEN 0 THEN 'municipal-post-generated' ELSE 'education-post-generated' END AND json_extract(r.command,'$.request')=NEW.post_receipt AND json_extract(r.command,'$.ordinal')=NEW.ordinal AND json_extract(r.command,'$.city')=NEW.city AND json_extract(r.command,'$.roleKey')=NEW.role_key AND json_extract(r.command,'$.rangeApprovalId')=NEW.range_approval_id AND json_extract(r.command,'$.shiftStart')=NEW.shift_start AND json_extract(r.command,'$.shiftEnd')=NEW.shift_end);
END;
CREATE TRIGGER world63_public_service_qualification_no_update BEFORE UPDATE ON world63_public_service_qualification_receipts BEGIN SELECT RAISE(ABORT,'immutable qualification receipt'); END;
CREATE TRIGGER world63_public_service_qualification_no_delete BEFORE DELETE ON world63_public_service_qualification_receipts BEGIN SELECT RAISE(ABORT,'immutable qualification receipt'); END;
