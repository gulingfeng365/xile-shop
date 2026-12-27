-- DRAFT only. Requires explicit migration approval and drained predecessor.
-- Every statement MUST be applied in one native D1 atomic batch.
CREATE TABLE world63_pop_init_parallel_migration_guard(n INTEGER NOT NULL CHECK(n=0));
INSERT INTO world63_pop_init_parallel_migration_guard
 SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE o.wave_id IS NULL OR o.state='blocked';
DROP TABLE world63_pop_init_parallel_migration_guard;
CREATE TABLE world63_pop_initial_simulation_parallel_round_v1(
 round_id TEXT PRIMARY KEY CHECK(length(round_id)=64),
 job_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_job_v1(job_id),
 first_sequence INTEGER NOT NULL CHECK(first_sequence>=1),
 waves_json TEXT NOT NULL CHECK(json_valid(waves_json) AND json_array_length(waves_json) BETWEEN 1 AND 2),
 reserved_real_ms INTEGER NOT NULL CHECK(reserved_real_ms>0),
 UNIQUE(job_id,first_sequence)
);
CREATE TRIGGER world63_pop_init_parallel_round_guard BEFORE INSERT ON world63_pop_initial_simulation_parallel_round_v1 BEGIN
 SELECT RAISE(ABORT,'parallel round unresolved') WHERE EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE o.wave_id IS NULL OR (w.job_id=NEW.job_id AND o.state='blocked'));
 SELECT RAISE(ABORT,'incomplete previous parallel round') WHERE EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_parallel_round_v1 p WHERE p.job_id=NEW.job_id AND p.first_sequence=(SELECT max(first_sequence) FROM world63_pop_initial_simulation_parallel_round_v1 WHERE job_id=NEW.job_id)
  AND (SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w WHERE w.job_id=p.job_id AND w.sequence BETWEEN p.first_sequence AND p.first_sequence+json_array_length(p.waves_json)-1)<>json_array_length(p.waves_json));
 SELECT RAISE(ABORT,'parallel round sequence conflict') WHERE NEW.first_sequence<>1+(SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w WHERE w.job_id=NEW.job_id);
 SELECT RAISE(ABORT,'parallel job revoked or expired') WHERE NOT EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_job_v1 j
  WHERE j.job_id=NEW.job_id AND NEW.reserved_real_ms>=json_extract(j.manifest_json,'$.issuedRealMs') AND NEW.reserved_real_ms<json_extract(j.manifest_json,'$.expiresRealMs')
  AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=j.job_id)
  AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=json_extract(j.manifest_json,'$.manifestId'))
  AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a WHERE a.tranche_id=json_extract(j.manifest_json,'$.appendTrancheId') AND a.approval_id=z.approval_id)));
 SELECT RAISE(ABORT,'parallel plan malformed') WHERE EXISTS(
  SELECT 1 FROM json_each(NEW.waves_json) w WHERE json_type(w.value)<>'array' OR json_array_length(w.value)<>2 OR coalesce(length(json_extract(w.value,'$[0]')),0)<>64 OR coalesce(json_array_length(json_extract(w.value,'$[1]')),0) NOT BETWEEN 1 AND 3);
 SELECT RAISE(ABORT,'parallel duplicate wave id') WHERE (SELECT count(DISTINCT json_extract(w.value,'$[0]')) FROM json_each(NEW.waves_json) w)<>json_array_length(NEW.waves_json);
 SELECT RAISE(ABORT,'parallel missing or repeated district') WHERE
  (SELECT count(*) FROM json_each(NEW.waves_json) w JOIN json_each(json_extract(w.value,'$[1]')) x)
  <>(SELECT count(DISTINCT r.origin_district) FROM json_each(NEW.waves_json) w JOIN json_each(json_extract(w.value,'$[1]')) x JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=x.value JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id);
 -- Every receipt must be an exact 512-or-tail subdivision of the immutable
 -- approved manifest, not merely an admitted district receipt.
 SELECT RAISE(ABORT,'parallel receipt outside exact approved range or consumed') WHERE EXISTS(
  SELECT 1 FROM json_each(NEW.waves_json) w JOIN json_each(json_extract(w.value,'$[1]')) x
  WHERE NOT EXISTS(
   SELECT 1 FROM world63_pop_initial_simulation_job_v1 j
   JOIN json_each(json_extract(j.manifest_json,'$.ranges')) t
   JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=x.value
   JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
   WHERE j.job_id=NEW.job_id AND r.epoch_id=json_extract(j.manifest_json,'$.epochId') AND r.epoch_at=json_extract(j.manifest_json,'$.epochAt')
    AND r.manifest_id=json_extract(j.manifest_json,'$.manifestId') AND r.source_identity_root=json_extract(j.manifest_json,'$.sourceIdentityRoot')
    AND r.allocation_hash=json_extract(j.manifest_json,'$.allocationHash') AND r.base_range_plan_hash=json_extract(j.manifest_json,'$.baseRangePlanHash') AND r.append_tranche_id=json_extract(j.manifest_json,'$.appendTrancheId')
    AND r.origin_district=json_extract(t.value,'$.originDistrict') AND r.first_ordinal>=json_extract(t.value,'$.firstOrdinal')
    AND (r.first_ordinal-json_extract(t.value,'$.firstOrdinal'))%512=0
    AND r.last_ordinal=min(r.first_ordinal+511,json_extract(t.value,'$.lastOrdinal')) AND r.reviewed_count=r.last_ordinal-r.first_ordinal+1
    AND (json_extract(t.value,'$.campaignId') IS NULL OR r.campaign_id=json_extract(t.value,'$.campaignId'))
    AND (json_extract(t.value,'$.approvalId') IS NULL OR a.approval_id=json_extract(t.value,'$.approvalId'))
    AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
    AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
    AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_partition_v1 z WHERE z.receipt_id=r.receipt_id)
    AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_wave_v1 v JOIN json_each(v.receipts_json) ids ON ids.value=r.receipt_id)
  ));
END;
CREATE TRIGGER world63_pop_init_parallel_round_no_update BEFORE UPDATE ON world63_pop_initial_simulation_parallel_round_v1 BEGIN SELECT RAISE(ABORT,'parallel round immutable'); END;
CREATE TRIGGER world63_pop_init_parallel_round_no_delete BEFORE DELETE ON world63_pop_initial_simulation_parallel_round_v1 BEGIN SELECT RAISE(ABORT,'parallel round immutable'); END;
DROP TRIGGER world63_pop_init_wave_insert_guard;
CREATE TRIGGER world63_pop_init_wave_insert_guard BEFORE INSERT ON world63_pop_initial_simulation_wave_v1 BEGIN
 SELECT RAISE(ABORT,'wave outside immutable parallel round') WHERE NOT EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_parallel_round_v1 p JOIN json_each(p.waves_json) j
  WHERE p.job_id=NEW.job_id AND p.first_sequence+CAST(j.key AS INTEGER)=NEW.sequence AND json_extract(j.value,'$[0]')=NEW.wave_id AND json(json_extract(j.value,'$[1]'))=json(NEW.receipts_json));
 SELECT RAISE(ABORT,'initialization outside round unresolved') WHERE EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_wave_v1 x LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 y ON y.wave_id=x.wave_id
  WHERE (y.wave_id IS NULL OR (x.job_id=NEW.job_id AND y.state='blocked')) AND NOT EXISTS(
   SELECT 1 FROM world63_pop_initial_simulation_parallel_round_v1 p WHERE p.job_id=NEW.job_id AND p.job_id=x.job_id
    AND NEW.sequence BETWEEN p.first_sequence AND p.first_sequence+json_array_length(p.waves_json)-1
    AND x.sequence BETWEEN p.first_sequence AND p.first_sequence+json_array_length(p.waves_json)-1
    AND y.wave_id IS NULL));
 SELECT RAISE(ABORT,'wave sequence conflict') WHERE NEW.sequence<>1+(SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w WHERE w.job_id=NEW.job_id);
 SELECT RAISE(ABORT,'duplicate wave receipt') WHERE EXISTS(SELECT 1 FROM json_each(NEW.receipts_json) n JOIN world63_pop_initial_simulation_wave_v1 w JOIN json_each(w.receipts_json) o ON o.value=n.value);
 SELECT RAISE(ABORT,'duplicate wave receipt in same wave') WHERE (SELECT count(DISTINCT value) FROM json_each(NEW.receipts_json))<>json_array_length(NEW.receipts_json);
 SELECT RAISE(ABORT,'wave receipt already initialized or not admitted') WHERE EXISTS(SELECT 1 FROM json_each(NEW.receipts_json) n WHERE NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 a WHERE a.receipt_id=n.value) OR EXISTS(SELECT 1 FROM world63_pop_initial_simulation_partition_v1 p WHERE p.receipt_id=n.value));
END;
CREATE TRIGGER world63_pop_init_parallel_partition_guard BEFORE INSERT ON world63_pop_initial_simulation_partition_v1 WHEN EXISTS(SELECT 1 FROM world63_pop_initial_simulation_parallel_round_v1 p WHERE p.job_id=NEW.initialization_approval_id) BEGIN
 SELECT RAISE(ABORT,'partition outside unresolved reserved wave') WHERE NOT EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_parallel_round_v1 p JOIN world63_pop_initial_simulation_wave_v1 w ON w.job_id=p.job_id AND w.sequence BETWEEN p.first_sequence AND p.first_sequence+json_array_length(p.waves_json)-1
  JOIN json_each(w.receipts_json) x ON x.value=NEW.receipt_id LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE p.job_id=NEW.initialization_approval_id AND o.wave_id IS NULL);
END;
