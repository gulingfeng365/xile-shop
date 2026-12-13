-- M45. Dedicated XILE_WORLD_DB only. Requires the existing shared clock.
-- This migration imports no profiles, enrollment, grades, account balances or rewards.
CREATE TABLE IF NOT EXISTS xile_study_events (
  actor_key TEXT NOT NULL CHECK(length(actor_key)=64 AND actor_key NOT GLOB '*[^0-9a-f]*'),
  request_key TEXT NOT NULL CHECK(length(request_key)=64 AND request_key NOT GLOB '*[^0-9a-f]*'),
  verifier TEXT NOT NULL CHECK(length(verifier)=64 AND verifier NOT GLOB '*[^0-9a-f]*'),
  course_id TEXT NOT NULL CHECK(course_id='street-101'),
  step INTEGER NOT NULL CHECK(typeof(step)='integer' AND step BETWEEN 0 AND 3),
  passed INTEGER NOT NULL CHECK(typeof(passed)='integer' AND passed IN (0,1)),
  world_ms INTEGER NOT NULL CHECK(typeof(world_ms)='integer' AND world_ms BETWEEN 0 AND 253402271999999),
  server_ms INTEGER NOT NULL CHECK(typeof(server_ms)='integer' AND server_ms BETWEEN 0 AND 253402271999999),
  CHECK(step>0 OR passed=1),
  PRIMARY KEY(actor_key,request_key)
) WITHOUT ROWID;
-- Step zero is enrollment. Multiple attempts are allowed, but each milestone
-- is earned only once, even if the client creates a new request on each retry.
CREATE UNIQUE INDEX IF NOT EXISTS xile_study_completed
ON xile_study_events(actor_key,course_id,step) WHERE passed=1;
CREATE INDEX IF NOT EXISTS xile_study_recent
ON xile_study_events(actor_key,server_ms DESC);
