-- XILE_WORLD_DB only. Manual, append-only observations; no workload authority.
CREATE TABLE IF NOT EXISTS world_desk47_readings (
  rev INTEGER PRIMARY KEY CHECK (rev > 0),
  submitted_ms INTEGER NOT NULL,
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL,
  through_ms INTEGER NOT NULL,
  readings TEXT NOT NULL CHECK (length(readings) <= 512 AND json_valid(readings) AND json_type(readings)='object'),
  CHECK(period_start>0 AND period_start<=through_ms AND through_ms<period_end AND through_ms<=submitted_ms AND period_end-period_start<=2764800000)
);
