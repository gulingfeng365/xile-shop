-- Candidate only. Durable voluntary interest/decline/selection receipt;
-- no appointment, dismissal, payroll, population or firm mutation.
CREATE TABLE world63_formal_job_choice_receipts(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,request_id TEXT NOT NULL,
 ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation=1),
 member_revision INTEGER NOT NULL,admission_source TEXT NOT NULL CHECK(admission_source IN ('first-batch-range-v1','append-only-tranche-v1')),
 admission_approval TEXT NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,firm_key TEXT NOT NULL,
 firm_revision INTEGER NOT NULL,city INTEGER NOT NULL CHECK(city BETWEEN 0 AND 62),sector INTEGER NOT NULL CHECK(sector BETWEEN 0 AND 11),
 role_index INTEGER NOT NULL CHECK(role_index BETWEEN 0 AND 4),role_key TEXT NOT NULL,employer_id TEXT NOT NULL,
 post_receipt TEXT,site_id TEXT,shift_start INTEGER,shift_end INTEGER,choice_receipt TEXT NOT NULL,
 choice TEXT NOT NULL CHECK(choice IN ('apply','decline')),
 outcome TEXT NOT NULL CHECK(outcome IN ('declined','interest-no-generated-post','rejected-not-advertised','rejected-role-reserved','rejected-budget','rejected-qualification','rejected-worksite','candidate-selected')),
 wage_quote INTEGER NOT NULL CHECK(wage_quote>=0),observed_cash INTEGER,
 qualification_receipt TEXT,worksite_receipt TEXT,budget_receipt TEXT,
 payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 PRIMARY KEY(epoch_id,epoch_at,request_id), UNIQUE(epoch_id,epoch_at,choice_receipt),
 CHECK(outcome<>'candidate-selected' OR (choice='apply' AND post_receipt IS NOT NULL AND site_id IS NOT NULL AND shift_end>shift_start AND qualification_receipt IS NOT NULL AND worksite_receipt IS NOT NULL AND budget_receipt IS NOT NULL AND observed_cash>=wage_quote))
);
CREATE UNIQUE INDEX world63_formal_job_choice_post_selection ON world63_formal_job_choice_receipts(epoch_id,epoch_at,firm_key,post_receipt) WHERE outcome='candidate-selected';
CREATE TRIGGER world63_formal_job_choice_guard BEFORE INSERT ON world63_formal_job_choice_receipts BEGIN
 SELECT RAISE(ABORT,'job decision stale or unverified') WHERE
 NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND json_extract(w.body,'$.format')=2)
 OR NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal=NEW.ordinal AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.revision=NEW.member_revision AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.occupation') IS NULL AND json_extract(m.current_json,'$.age') BETWEEN 18 AND 130)
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR (NEW.admission_source='first-batch-range-v1' AND NOT EXISTS(SELECT 1 FROM society_pop_generated_policy p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.approval_id=NEW.admission_approval))
 OR (NEW.admission_source='append-only-tranche-v1' AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_activations v WHERE v.epoch_id=NEW.epoch_id AND v.epoch_at=NEW.epoch_at AND v.approval_id=NEW.admission_approval AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id)))
 OR NOT EXISTS(SELECT 1 FROM society_entities f WHERE f.kind='firms' AND f.entity_id=NEW.firm_key AND f.revision=NEW.firm_revision AND json_extract(f.body,'$.city')=NEW.city AND json_extract(f.body,'$.sector')=NEW.sector AND json_extract(f.body,'$.cash') IS NEW.observed_cash)
 OR (NEW.outcome='candidate-selected' AND NOT EXISTS(SELECT 1 FROM society_entities f,json_each(f.body,'$.formalPopPosts') j JOIN society_receipts r ON r.actor=json_extract(j.value,'$.employerUid') AND r.request_id=NEW.post_receipt WHERE f.kind='firms' AND f.entity_id=NEW.firm_key AND json_extract(f.body,'$.open')=1 AND json_extract(f.body,'$.hiring')=1 AND COALESCE(json_extract(f.body,'$.sealed'),0)=0 AND json_extract(j.value,'$.requestId')=NEW.post_receipt AND json_extract(j.value,'$.ordinal')=NEW.ordinal AND json_extract(j.value,'$.roleKey')=NEW.role_key AND json_extract(j.value,'$.siteId')=NEW.site_id AND json_extract(j.value,'$.shiftStart')=NEW.shift_start AND json_extract(j.value,'$.shiftEnd')=NEW.shift_end AND NEW.world_ms<NEW.shift_end AND json_extract(j.value,'$.rangeApprovalId')=NEW.admission_approval AND r.delta=0 AND r.version<=f.revision AND r.world_ms=json_extract(j.value,'$.issuedAt') AND json_valid(r.command) AND json_extract(r.command,'$.type')='works' AND json_extract(r.command,'$.request')=NEW.post_receipt AND json_extract(r.command,'$.city')=NEW.city AND json_extract(r.command,'$.ordinal')=NEW.ordinal AND json_extract(r.command,'$.roleKey')=NEW.role_key AND json_extract(r.command,'$.rangeApprovalId')=NEW.admission_approval AND json_extract(r.command,'$.shiftStart')=NEW.shift_start AND json_extract(r.command,'$.shiftEnd')=NEW.shift_end AND NOT EXISTS(SELECT 1 FROM json_each(f.body,'$.staff') x LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=x.value WHERE p.entity_id IS NULL OR json_extract(p.body,'$.role')=NEW.role_index OR json_type(p.body,'$.role') IS NOT 'integer')));
 SELECT RAISE(ABORT,'overlapping candidate selection') WHERE NEW.outcome='candidate-selected' AND EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts x WHERE x.epoch_id=NEW.epoch_id AND x.epoch_at=NEW.epoch_at AND x.outcome='candidate-selected' AND (x.ordinal=NEW.ordinal OR (x.firm_key=NEW.firm_key AND x.site_id=NEW.site_id)) AND x.shift_start<NEW.shift_end AND x.shift_end>NEW.shift_start);
END;
CREATE TRIGGER world63_formal_job_choice_no_update BEFORE UPDATE ON world63_formal_job_choice_receipts BEGIN SELECT RAISE(ABORT,'immutable job choice'); END;
CREATE TRIGGER world63_formal_job_choice_no_delete BEFORE DELETE ON world63_formal_job_choice_receipts BEGIN SELECT RAISE(ABORT,'immutable job choice'); END;
