-- Source candidate: coordinator journal, layered over #966 immutable state.
-- No production writes, no canonical entity/household rights or assets.
CREATE TABLE world63_pop_initial_simulation_job_v1(
 job_id TEXT PRIMARY KEY CHECK(length(job_id) BETWEEN 1 AND 128),
 scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),
 manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),
 approved_count INTEGER NOT NULL CHECK(approved_count BETWEEN 1 AND 600000),
 created_real_ms INTEGER NOT NULL CHECK(created_real_ms>0)
);
CREATE TABLE world63_pop_initial_simulation_wave_v1(
 wave_id TEXT PRIMARY KEY CHECK(length(wave_id)=64),
 job_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_job_v1(job_id),
 sequence INTEGER NOT NULL CHECK(sequence>=1),
 receipts_json TEXT NOT NULL CHECK(json_valid(receipts_json) AND json_array_length(receipts_json) BETWEEN 1 AND 3),
 reserved_real_ms INTEGER NOT NULL CHECK(reserved_real_ms>0),
 UNIQUE(job_id,sequence)
);
CREATE TABLE world63_pop_initial_simulation_wave_outcome_v1(
 wave_id TEXT PRIMARY KEY REFERENCES world63_pop_initial_simulation_wave_v1(wave_id),
 state TEXT NOT NULL CHECK(state IN ('durable','blocked')),
 observed_real_ms INTEGER NOT NULL CHECK(observed_real_ms>0),
 historical_covered INTEGER NOT NULL CHECK(historical_covered BETWEEN 0 AND 1536),
 initialized INTEGER NOT NULL CHECK(initialized BETWEEN 0 AND historical_covered),
 reserved_overlay INTEGER NOT NULL CHECK(reserved_overlay BETWEEN 0 AND historical_covered),
 CHECK(initialized+reserved_overlay=historical_covered)
);
CREATE TRIGGER world63_pop_init_wave_insert_guard BEFORE INSERT ON world63_pop_initial_simulation_wave_v1 BEGIN
 SELECT RAISE(ABORT,'initialization wave unresolved') WHERE EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_wave_v1 x LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 y ON y.wave_id=x.wave_id WHERE y.wave_id IS NULL OR (x.job_id=NEW.job_id AND y.state='blocked'));
 SELECT RAISE(ABORT,'wave sequence conflict') WHERE NEW.sequence<>1+(SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w WHERE w.job_id=NEW.job_id);
 SELECT RAISE(ABORT,'duplicate wave receipt') WHERE EXISTS(SELECT 1 FROM json_each(NEW.receipts_json) n JOIN world63_pop_initial_simulation_wave_v1 w JOIN json_each(w.receipts_json) o ON o.value=n.value);
 SELECT RAISE(ABORT,'duplicate wave receipt in same wave') WHERE (SELECT count(DISTINCT value) FROM json_each(NEW.receipts_json))<>json_array_length(NEW.receipts_json);
 SELECT RAISE(ABORT,'wave receipt already initialized or not admitted') WHERE EXISTS(SELECT 1 FROM json_each(NEW.receipts_json) n WHERE NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 a WHERE a.receipt_id=n.value) OR EXISTS(SELECT 1 FROM world63_pop_initial_simulation_partition_v1 p WHERE p.receipt_id=n.value));
END;
CREATE TRIGGER world63_pop_init_job_no_update BEFORE UPDATE ON world63_pop_initial_simulation_job_v1 BEGIN SELECT RAISE(ABORT,'job immutable'); END;
CREATE TRIGGER world63_pop_init_job_no_delete BEFORE DELETE ON world63_pop_initial_simulation_job_v1 BEGIN SELECT RAISE(ABORT,'job immutable'); END;
CREATE TRIGGER world63_pop_init_wave_no_update BEFORE UPDATE ON world63_pop_initial_simulation_wave_v1 BEGIN SELECT RAISE(ABORT,'wave immutable'); END;
CREATE TRIGGER world63_pop_init_wave_no_delete BEFORE DELETE ON world63_pop_initial_simulation_wave_v1 BEGIN SELECT RAISE(ABORT,'wave immutable'); END;
CREATE TRIGGER world63_pop_init_outcome_no_update BEFORE UPDATE ON world63_pop_initial_simulation_wave_outcome_v1 BEGIN SELECT RAISE(ABORT,'outcome immutable'); END;
CREATE TRIGGER world63_pop_init_outcome_no_delete BEFORE DELETE ON world63_pop_initial_simulation_wave_outcome_v1 BEGIN SELECT RAISE(ABORT,'outcome immutable'); END;
CREATE TRIGGER world63_pop_init_outcome_guard BEFORE INSERT ON world63_pop_initial_simulation_wave_outcome_v1 WHEN NEW.state='durable' BEGIN
 SELECT RAISE(ABORT,'wave durable state receipt mismatch') WHERE NOT EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_wave_v1 w
  WHERE w.wave_id=NEW.wave_id
   AND (SELECT count(*) FROM json_each(w.receipts_json) x JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=x.value AND p.initialization_approval_id=w.job_id)=json_array_length(w.receipts_json)
   AND (SELECT coalesce(sum(p.initialized_count),0) FROM json_each(w.receipts_json) x JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=x.value AND p.initialization_approval_id=w.job_id)=NEW.initialized
   AND (SELECT coalesce(sum(p.reserved_count),0) FROM json_each(w.receipts_json) x JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=x.value AND p.initialization_approval_id=w.job_id)=NEW.reserved_overlay);
END;
