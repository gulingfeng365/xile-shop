-- Apply only to the dedicated private ops D1 AFTER quota-reservations.SCHEMA.
-- This allocation intentionally remains charged against the original maximum
-- in ops_job (running, actual NULL), pending real telemetry/reconciliation.
-- Never replace NULL with a wall-time/estimated "actual". No game records here.
CREATE TABLE IF NOT EXISTS xile_c38_ceiling (
 account TEXT NOT NULL, job TEXT NOT NULL, observed_at INTEGER NOT NULL,
 statements INTEGER NOT NULL CHECK(statements BETWEEN 1 AND 192),
 rows_read INTEGER NOT NULL CHECK(rows_read BETWEEN 0 AND 1000000),
 rows_written INTEGER NOT NULL CHECK(rows_written BETWEEN 0 AND 1000),
 version TEXT NOT NULL, checkpointed INTEGER NOT NULL CHECK(checkpointed IN (0,1)),
 PRIMARY KEY(account,job), FOREIGN KEY(account,job) REFERENCES ops_job(account,job)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_c38_debit_at ON ops_job(account,born)
 WHERE job GLOB 'civic2:*' AND state IN ('running','finished');
-- Atomic with the ledger claim: no overlapping attempts, no continuation after
-- missing telemetry, and a non-resetting rolling 32-day maximum. The ledger's
-- fresh signed account check and per-job cost ceilings are separate gates.
CREATE TRIGGER IF NOT EXISTS xile_c38_debit_guard
 BEFORE UPDATE OF state ON ops_job
 WHEN NEW.state='running' AND OLD.state='held' AND NEW.job GLOB 'civic2:*'
 BEGIN
  SELECT CASE WHEN NEW.kind!='population' OR json_extract(NEW.estimate,'$.worker_requests') IS NOT 3
    OR json_extract(NEW.estimate,'$.worker_cpu_ms') IS NOT 4000
    OR json_extract(NEW.estimate,'$.d1_rows_read') IS NOT 1000000
    OR json_extract(NEW.estimate,'$.d1_rows_written') IS NOT 1000
    OR json_extract(NEW.estimate,'$.d1_storage_bytes') IS NOT 524288
    OR json_extract(NEW.estimate,'$.do_requests') IS NOT 0
    OR json_extract(NEW.estimate,'$.do_gb_seconds') IS NOT 0
    THEN RAISE(ABORT,'c38-unknown-ceiling') END;
  SELECT CASE WHEN EXISTS(
   SELECT 1 FROM ops_job j WHERE j.account=NEW.account AND j.job GLOB 'civic2:*' AND j.state='running'
   AND NOT EXISTS(SELECT 1 FROM xile_c38_ceiling m WHERE m.account=j.account AND m.job=j.job)
  ) THEN RAISE(ABORT,'c38-unresolved') END;
  SELECT CASE WHEN (
    SELECT count(*) FROM ops_job WHERE account=NEW.account AND born>=NEW.born-2764800000
     AND job GLOB 'civic2:*' AND state IN ('running','finished')
  )>=4000 THEN RAISE(ABORT,'c38-month-limit') END;
  SELECT CASE WHEN (
    SELECT count(*) FROM ops_job WHERE account=NEW.account AND born>=NEW.born-86400000
     AND job GLOB 'civic2:*' AND state IN ('running','finished')
  )>=1200 THEN RAISE(ABORT,'c38-day-limit') END;
 END;
CREATE TRIGGER IF NOT EXISTS xile_c38_ceiling_no_update BEFORE UPDATE ON xile_c38_ceiling
 BEGIN SELECT RAISE(ABORT,'c38-immutable-bound'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_ceiling_no_delete BEFORE DELETE ON xile_c38_ceiling
 BEGIN SELECT RAISE(ABORT,'c38-immutable-bound'); END;
