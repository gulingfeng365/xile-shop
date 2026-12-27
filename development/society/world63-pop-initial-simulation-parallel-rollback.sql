-- DRAFT only. Atomic D1 batch; fail closed on any outstanding wave.
-- Keep immutable rounds as audit evidence; old controller may resume same job.
CREATE TABLE world63_pop_init_parallel_migration_guard(n INTEGER NOT NULL CHECK(n=0));
INSERT INTO world63_pop_init_parallel_migration_guard
 SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE o.wave_id IS NULL OR o.state='blocked';
INSERT INTO world63_pop_init_parallel_migration_guard
 SELECT count(*) FROM world63_pop_initial_simulation_parallel_round_v1 p WHERE (SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w WHERE w.job_id=p.job_id AND w.sequence BETWEEN p.first_sequence AND p.first_sequence+json_array_length(p.waves_json)-1)<>json_array_length(p.waves_json);
DROP TABLE world63_pop_init_parallel_migration_guard;
DROP TRIGGER world63_pop_init_parallel_partition_guard;
DROP TRIGGER world63_pop_init_wave_insert_guard;
DROP TRIGGER world63_pop_init_parallel_round_guard;
CREATE TRIGGER world63_pop_init_parallel_round_guard BEFORE INSERT ON world63_pop_initial_simulation_parallel_round_v1 BEGIN SELECT RAISE(ABORT,'parallel mode disabled'); END;
CREATE TRIGGER world63_pop_init_wave_insert_guard BEFORE INSERT ON world63_pop_initial_simulation_wave_v1 BEGIN
 SELECT RAISE(ABORT,'initialization wave unresolved') WHERE EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_wave_v1 x LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 y ON y.wave_id=x.wave_id WHERE y.wave_id IS NULL OR (x.job_id=NEW.job_id AND y.state='blocked'));
 SELECT RAISE(ABORT,'wave sequence conflict') WHERE NEW.sequence<>1+(SELECT count(*) FROM world63_pop_initial_simulation_wave_v1 w WHERE w.job_id=NEW.job_id);
 SELECT RAISE(ABORT,'duplicate wave receipt') WHERE EXISTS(SELECT 1 FROM json_each(NEW.receipts_json) n JOIN world63_pop_initial_simulation_wave_v1 w JOIN json_each(w.receipts_json) o ON o.value=n.value);
 SELECT RAISE(ABORT,'duplicate wave receipt in same wave') WHERE (SELECT count(DISTINCT value) FROM json_each(NEW.receipts_json))<>json_array_length(NEW.receipts_json);
 SELECT RAISE(ABORT,'wave receipt already initialized or not admitted') WHERE EXISTS(SELECT 1 FROM json_each(NEW.receipts_json) n WHERE NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 a WHERE a.receipt_id=n.value) OR EXISTS(SELECT 1 FROM world63_pop_initial_simulation_partition_v1 p WHERE p.receipt_id=n.value));
END;
