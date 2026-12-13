-- XILE_WORLD_DB only. Prerequisites: shared clock and street-101 ledger.
-- Grants and completed guides are events, never platform roles or payroll.
CREATE TABLE IF NOT EXISTS xile_jobs_events (
  actor TEXT NOT NULL CHECK(length(actor)=64),
  receipt TEXT NOT NULL CHECK(length(receipt)=64),
  proof TEXT NOT NULL CHECK(length(proof)=64),
  job TEXT NOT NULL CHECK(job IN ('map','archive')),
  action TEXT NOT NULL CHECK(action IN ('apply','leave','draw','catalogue')),
  outcome TEXT NOT NULL CHECK(outcome IN ('study','accepted','left','drawn','filed')),
  revision INTEGER NOT NULL CHECK(revision>0),
  route_key TEXT,
  material TEXT,
  world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
  server_ms INTEGER NOT NULL CHECK(server_ms BETWEEN 0 AND 253402271999999),
  PRIMARY KEY(actor,receipt),
  CHECK((action='apply' AND (outcome='accepted' OR (outcome='study' AND job='map')))
    OR (action='leave' AND outcome='left')
    OR (action='draw' AND job='map' AND outcome='drawn')
    OR (action='catalogue' AND job='archive' AND outcome='filed')),
  CHECK((action IN ('apply','leave') AND route_key IS NULL AND material IS NULL)
    OR (action IN ('draw','catalogue') AND length(route_key) BETWEEN 3 AND 64 AND route_key IS NOT NULL
      AND material IS NOT NULL AND length(material)<=1024 AND json_valid(material)))
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_jobs_appointment ON xile_jobs_events(actor,job,revision DESC)
  WHERE action IN ('apply','leave');
CREATE UNIQUE INDEX IF NOT EXISTS xile_jobs_public ON xile_jobs_events(action,route_key) WHERE route_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS xile_jobs_limit ON xile_jobs_events(actor,server_ms DESC);
