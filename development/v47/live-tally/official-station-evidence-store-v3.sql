-- Candidate D1 migration only: independent V3 control evidence and compact
-- artifacts. Existing v1/v2 rows and triggers are not changed.
CREATE TABLE IF NOT EXISTS xile_ref_station_v3_evidence(
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 kind TEXT NOT NULL CHECK(kind IN ('crosswalk','station-plan','partitions')),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object'
   AND length(CAST(body AS BLOB))<=2000000
   AND json_extract(body,'$.binding.id')=election_id AND json_extract(body,'$.binding.planDigest')=plan_digest
   AND json_extract(body,'$.binding.mappingVersion')='xile-national-station-policy-v3'
   AND json_extract(body,'$.binding.rollKind')='new-contest-signed-roll-v1'),
 PRIMARY KEY(election_id,kind)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_preopen BEFORE INSERT ON xile_ref_station_v3_evidence
WHEN NOT EXISTS (
 SELECT 1 FROM civic_elections e
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=NEW.plan_digest
 JOIN xile_ref_owner_plan o ON o.election_id=e.id AND o.plan_digest=a.plan_digest
 JOIN xile_ref_national_fences f ON f.election_id=e.id
 JOIN xile_ref_national_packages n ON n.election_id=e.id AND n.manifest=a.npc_manifest
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND e.opens_at=strftime('%Y-%m-%dT%H:%M:%fZ',json_extract(NEW.body,'$.binding.opensAtUtcMs')/1000.0,'unixepoch')
 AND e.closes_at=strftime('%Y-%m-%dT%H:%M:%fZ',json_extract(NEW.body,'$.binding.closesAtUtcMs')/1000.0,'unixepoch')
 AND json_extract(NEW.body,'$.binding.registry')=a.registry
 AND json_extract(NEW.body,'$.binding.commitment')=a.commitment
 AND json_extract(NEW.body,'$.binding.npcManifest')=n.manifest
 AND json_extract(NEW.body,'$.binding.authorityPin')=w.manifest_digest
 AND json_extract(NEW.body,'$.binding.snapshotRoot')=json_extract(w.manifest_json,'$.snapshotRoot')
 AND json_extract(NEW.body,'$.binding.frozenWorldMs')=json_extract(f.fence_json,'$.cutoffWorldMs')
 AND json_extract(NEW.body,'$.binding.clockRevision')=CAST(a.clock_revision AS INTEGER)
 AND json_extract(NEW.body,'$.binding.playerRollRoot')=a.player_roll_root
 AND json_extract(NEW.body,'$.binding.playerRegistered')=a.player_registered
 AND json_extract(NEW.body,'$.binding.npcRegistered')=a.npc_registered
 AND json_extract(NEW.body,'$.binding.partCount')=json_array_length(a.npc_plan_json)
 -- C38 civic_publications is quarantine registration, not formal release.
 AND EXISTS(SELECT 1 FROM civic_publications b WHERE b.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal b WHERE b.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
 AND (NEW.kind='crosswalk' OR EXISTS(
   SELECT 1 FROM xile_ref_station_v3_evidence x WHERE x.election_id=e.id AND x.kind='crosswalk'
    AND x.plan_digest=NEW.plan_digest AND json_extract(x.body,'$.binding.crosswalkRoot')=json_extract(NEW.body,'$.binding.crosswalkRoot')))
 AND (NEW.kind<>'partitions' OR EXISTS(
   SELECT 1 FROM xile_ref_station_v3_evidence x WHERE x.election_id=e.id AND x.kind='station-plan'
    AND x.plan_digest=NEW.plan_digest AND json_extract(x.body,'$.data.planRoot')=json_extract(NEW.body,'$.data.approval.planRoot')))
)
BEGIN SELECT RAISE(ABORT,'independently authorised unopened new v3 contest required'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_evidence_replace BEFORE INSERT ON xile_ref_station_v3_evidence
WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_evidence o WHERE o.election_id=NEW.election_id AND o.kind=NEW.kind
  AND (o.plan_digest<>NEW.plan_digest OR o.digest<>NEW.digest OR o.body<>NEW.body))
BEGIN SELECT RAISE(ABORT,'v3 evidence is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_evidence_update BEFORE UPDATE ON xile_ref_station_v3_evidence
BEGIN SELECT RAISE(ABORT,'v3 evidence is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_evidence_delete BEFORE DELETE ON xile_ref_station_v3_evidence
BEGIN SELECT RAISE(ABORT,'v3 evidence is immutable'); END;
CREATE TABLE IF NOT EXISTS xile_ref_station_v3_artifact(
 digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 body TEXT NOT NULL CHECK(json_valid(body) AND length(CAST(body AS BLOB))<=2000000)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_artifact_preopen BEFORE INSERT ON xile_ref_station_v3_artifact
WHEN NOT EXISTS (SELECT 1 FROM civic_elections e JOIN xile_ref_station_v3_evidence x ON x.election_id=e.id AND x.kind='crosswalk'
 WHERE e.id=NEW.election_id AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND EXISTS(SELECT 1 FROM civic_publications p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
 AND ((json_type(NEW.body)='object' AND json_extract(NEW.body,'$.id')=e.id
  AND json_extract(NEW.body,'$.format')='xile-frozen-c38-station-partitions/3'
  AND json_extract(NEW.body,'$.crosswalkRoot')=json_extract(x.body,'$.binding.crosswalkRoot'))
 OR (json_type(NEW.body)='array' AND json_extract(NEW.body,'$[0]')='xile-frozen-c38-station-partitions/3'
  AND json_extract(NEW.body,'$[1]')='page'
  AND json_extract(NEW.body,'$[2]')=json_extract(x.body,'$.binding.crosswalkRoot'))))
BEGIN SELECT RAISE(ABORT,'v3 candidate projection artifact requires preopening authority'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_artifact_replace BEFORE INSERT ON xile_ref_station_v3_artifact
WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_artifact o WHERE o.digest=NEW.digest AND (o.election_id<>NEW.election_id OR o.body<>NEW.body))
BEGIN SELECT RAISE(ABORT,'v3 artifact is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_artifact_update BEFORE UPDATE ON xile_ref_station_v3_artifact
BEGIN SELECT RAISE(ABORT,'v3 artifact is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_artifact_delete BEFORE DELETE ON xile_ref_station_v3_artifact
BEGIN SELECT RAISE(ABORT,'v3 artifact is immutable'); END;

-- V3 tally checkpoints are a separate lane, possible only after both clocks
-- indicate a closed and genuinely published contest. The service validates MAC.
CREATE TABLE IF NOT EXISTS xile_ref_station_v3_count_proof(
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 plan_root TEXT NOT NULL CHECK(length(plan_root)=64 AND plan_root NOT GLOB '*[^a-f0-9]*'),
 closure_root TEXT NOT NULL CHECK(length(closure_root)=64 AND closure_root NOT GLOB '*[^a-f0-9]*'),
 payload TEXT NOT NULL CHECK(json_valid(payload) AND length(CAST(payload AS BLOB))<=32768
  AND json_extract(payload,'$.encoding')='xile-npc-c38-compact-proof/3'
  AND json_extract(payload,'$.id')=election_id AND json_extract(payload,'$.part')=part
  AND json_extract(payload,'$.planRoot')=plan_root AND json_extract(payload,'$.source')='political-npc'),
 mac TEXT NOT NULL CHECK(length(mac)=64 AND mac NOT GLOB '*[^a-f0-9]*'),
 PRIMARY KEY(election_id,part)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_proof_closed BEFORE INSERT ON xile_ref_station_v3_count_proof
WHEN NOT EXISTS (
 SELECT 1 FROM civic_elections e
 JOIN civic_publications u ON u.election_id=e.id
 JOIN xile_new_referendum r ON r.id=e.id AND r.closed_by_ms>=r.end_ms
 JOIN xile_ref_station_v3_evidence j ON j.election_id=e.id AND j.kind='partitions'
 JOIN xile_ref_publication_seal p ON p.election_id=e.id AND p.plan_digest=j.plan_digest
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND e.closes_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND json_extract(j.body,'$.data.approval.planRoot')=NEW.plan_root
 AND json_extract(j.body,'$.data.approval.partitionRoot')=json_extract(NEW.payload,'$.partitionRoot')
 AND json_extract(j.body,'$.binding.registry')=json_extract(NEW.payload,'$.registry')
 AND json_extract(j.body,'$.binding.commitment')=json_extract(NEW.payload,'$.commitment')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',json_extract(NEW.payload,'$.closedAt')/1000.0,'unixepoch')>=e.closes_at
 AND strftime('%Y-%m-%dT%H:%M:%fZ',json_extract(NEW.payload,'$.verifiedAt')/1000.0,'unixepoch')<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id=e.id)
)
BEGIN SELECT RAISE(ABORT,'published independently signed and closed v3 event required'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_proof_replace BEFORE INSERT ON xile_ref_station_v3_count_proof
WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_count_proof o WHERE o.election_id=NEW.election_id AND o.part=NEW.part
 AND (o.plan_root<>NEW.plan_root OR o.closure_root<>NEW.closure_root OR o.payload<>NEW.payload OR o.mac<>NEW.mac))
BEGIN SELECT RAISE(ABORT,'v3 count proof is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_proof_update BEFORE UPDATE ON xile_ref_station_v3_count_proof
BEGIN SELECT RAISE(ABORT,'v3 count proof is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_proof_delete BEFORE DELETE ON xile_ref_station_v3_count_proof
BEGIN SELECT RAISE(ABORT,'v3 count proof is immutable'); END;
