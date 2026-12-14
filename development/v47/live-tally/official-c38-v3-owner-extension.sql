-- Additive candidate for the original authenticated owner workflow. This is
-- one V3 station-mode attestation for one future contest, never a new ballot.
CREATE TABLE IF NOT EXISTS xile_ref_station_v3_owner_extension(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 owner_key_id TEXT NOT NULL CHECK(length(owner_key_id) BETWEEN 1 AND 64 AND owner_key_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 owner_release_digest TEXT NOT NULL CHECK(length(owner_release_digest)=64 AND owner_release_digest NOT GLOB '*[^a-f0-9]*'),
 role_scope_digest TEXT NOT NULL CHECK(length(role_scope_digest)=64 AND role_scope_digest NOT GLOB '*[^a-f0-9]*'),
 issue_policy_digest TEXT NOT NULL CHECK(length(issue_policy_digest)=64 AND issue_policy_digest NOT GLOB '*[^a-f0-9]*'),
 approved_at_utc_ms INTEGER NOT NULL CHECK(approved_at_utc_ms BETWEEN 0 AND 253402271999999),
 expires_at_utc_ms INTEGER NOT NULL CHECK(expires_at_utc_ms BETWEEN 1 AND 253402271999999 AND expires_at_utc_ms>approved_at_utc_ms),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_extension_preopen BEFORE INSERT ON xile_ref_station_v3_owner_extension
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e
 JOIN civic_publications draft_quarantine ON draft_quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=e.id AND o.plan_digest=NEW.plan_digest
 JOIN xile_ref_publication_approval a ON a.election_id=o.election_id AND a.plan_digest=o.plan_digest
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',NEW.approved_at_utc_ms/1000.0,'unixepoch')<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',NEW.expires_at_utc_ms/1000.0,'unixepoch')>e.closes_at
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
)
BEGIN SELECT RAISE(ABORT,'exact owner-approved unopened V3 extension required'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_extension_replace BEFORE INSERT ON xile_ref_station_v3_owner_extension
WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_owner_extension s WHERE s.election_id=NEW.election_id)
BEGIN SELECT RAISE(ABORT,'v3 owner extension immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_extension_update BEFORE UPDATE ON xile_ref_station_v3_owner_extension
BEGIN SELECT RAISE(ABORT,'v3 owner extension immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_extension_delete BEFORE DELETE ON xile_ref_station_v3_owner_extension
BEGIN SELECT RAISE(ABORT,'v3 owner extension immutable'); END;
