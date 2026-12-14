-- Additive private V3 prep tables, no production seed or public route. Only
-- independently attested future crosswalk + signed new owner V3 context.
CREATE VIEW IF NOT EXISTS xile_ref_station_v3_new_projection_context AS
 SELECT e.id election_id,a.plan_digest,a.npc_manifest,
   json_extract(x.body,'$.binding.crosswalkRoot') crosswalk_root,
   json_extract(x.body,'$.binding.directoryRoot') directory_root,
   json_array_length(a.npc_plan_json) part_count,a.npc_registered
 FROM civic_elections e
 JOIN civic_publications quarantine ON quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=a.election_id AND o.plan_digest=a.plan_digest
 JOIN xile_ref_national_packages n ON n.election_id=e.id AND n.manifest=a.npc_manifest
 JOIN xile_ref_station_v3_owner_extension v ON v.election_id=e.id AND v.plan_digest=a.plan_digest
 JOIN xile_ref_station_v3_evidence x ON x.election_id=e.id AND x.kind='crosswalk' AND x.plan_digest=a.plan_digest
 WHERE e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND json_extract(x.body,'$.binding.mappingVersion')='xile-national-station-policy-v3'
 AND json_extract(x.body,'$.binding.rollKind')='new-contest-signed-roll-v1'
 AND json_extract(x.body,'$.binding.npcManifest')=n.manifest
 AND json_extract(x.body,'$.data.approval.format')='xile-official-national-station-attestation/3'
 AND v.expires_at_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id);

CREATE TABLE IF NOT EXISTS xile_ref_station_v3_projection_checkpoint(
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
 crosswalk_root TEXT NOT NULL CHECK(length(crosswalk_root)=64 AND crosswalk_root NOT GLOB '*[^a-f0-9]*'),
 directory_root TEXT NOT NULL CHECK(length(directory_root)=64 AND directory_root NOT GLOB '*[^a-f0-9]*'),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object' AND length(CAST(body AS BLOB))<=32768
  AND json_extract(body,'$.part')=part AND json_extract(body,'$.crosswalkRoot')=crosswalk_root
  AND json_extract(body,'$.npcManifest')=npc_manifest AND json_extract(body,'$.mappingVersion')='xile-national-station-policy-v3'
  AND json_extract(body,'$.packed.format')='xile-station-row-varint/3'),
 PRIMARY KEY(election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,part)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_checkpoint_preopen BEFORE INSERT ON xile_ref_station_v3_projection_checkpoint
WHEN NOT EXISTS(SELECT 1 FROM xile_ref_station_v3_new_projection_context c WHERE c.election_id=NEW.election_id
 AND c.plan_digest=NEW.plan_digest AND c.npc_manifest=NEW.npc_manifest AND c.crosswalk_root=NEW.crosswalk_root
 AND c.directory_root=NEW.directory_root AND NEW.part<c.part_count)
BEGIN SELECT RAISE(ABORT,'new independently signed unopened projection required'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_checkpoint_replace BEFORE INSERT ON xile_ref_station_v3_projection_checkpoint
WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_projection_checkpoint c WHERE c.election_id=NEW.election_id AND c.plan_digest=NEW.plan_digest
 AND c.npc_manifest=NEW.npc_manifest AND c.crosswalk_root=NEW.crosswalk_root AND c.directory_root=NEW.directory_root AND c.part=NEW.part
 AND (c.digest<>NEW.digest OR c.body<>NEW.body))
BEGIN SELECT RAISE(ABORT,'v3 projection checkpoint immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_checkpoint_update BEFORE UPDATE ON xile_ref_station_v3_projection_checkpoint
BEGIN SELECT RAISE(ABORT,'v3 projection checkpoint immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_checkpoint_delete BEFORE DELETE ON xile_ref_station_v3_projection_checkpoint
BEGIN SELECT RAISE(ABORT,'v3 projection checkpoint immutable'); END;

CREATE TABLE IF NOT EXISTS xile_ref_station_v3_projection_candidate(
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
 crosswalk_root TEXT NOT NULL CHECK(length(crosswalk_root)=64 AND crosswalk_root NOT GLOB '*[^a-f0-9]*'),
 directory_root TEXT NOT NULL CHECK(length(directory_root)=64 AND directory_root NOT GLOB '*[^a-f0-9]*'),
 partition_root TEXT NOT NULL REFERENCES xile_ref_station_v3_artifact(digest),
 digest TEXT NOT NULL CHECK(length(digest)=64 AND digest NOT GLOB '*[^a-f0-9]*'),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object' AND length(CAST(body AS BLOB))<=32768
   AND json_extract(body,'$.id')=election_id AND json_extract(body,'$.planDigest')=plan_digest
   AND json_extract(body,'$.npcManifest')=npc_manifest AND json_extract(body,'$.crosswalkRoot')=crosswalk_root
   AND json_extract(body,'$.directoryRoot')=directory_root AND json_extract(body,'$.partitionRoot')=partition_root
   AND json_extract(body,'$.mappingVersion')='xile-national-station-policy-v3'
   AND json_extract(body,'$.rollKind')='new-contest-signed-roll-v1' AND json_array_length(body,'$.counts')=2080),
 PRIMARY KEY(election_id,plan_digest,npc_manifest,crosswalk_root,directory_root)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_candidate_preopen BEFORE INSERT ON xile_ref_station_v3_projection_candidate
WHEN NOT EXISTS(
 SELECT 1 FROM xile_ref_station_v3_new_projection_context c
 JOIN xile_ref_station_v3_artifact a ON a.digest=NEW.partition_root AND a.election_id=c.election_id
 WHERE c.election_id=NEW.election_id AND c.plan_digest=NEW.plan_digest AND c.npc_manifest=NEW.npc_manifest
 AND c.crosswalk_root=NEW.crosswalk_root AND c.directory_root=NEW.directory_root
 AND c.part_count=json_extract(NEW.body,'$.parts') AND c.npc_registered=json_extract(NEW.body,'$.npcRegistered')
 AND c.part_count=(SELECT count(*) FROM xile_ref_station_v3_projection_checkpoint b WHERE b.election_id=c.election_id
   AND b.plan_digest=c.plan_digest AND b.npc_manifest=c.npc_manifest AND b.crosswalk_root=c.crosswalk_root AND b.directory_root=c.directory_root)
 AND json_extract(a.body,'$.id')=NEW.election_id AND json_extract(a.body,'$.npcManifest')=NEW.npc_manifest
 AND json_extract(a.body,'$.crosswalkRoot')=NEW.crosswalk_root AND json_extract(a.body,'$.directoryRoot')=NEW.directory_root
)
BEGIN SELECT RAISE(ABORT,'incomplete or late new V3 projection'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_candidate_replace BEFORE INSERT ON xile_ref_station_v3_projection_candidate
WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_projection_candidate c WHERE c.election_id=NEW.election_id AND c.plan_digest=NEW.plan_digest
 AND c.npc_manifest=NEW.npc_manifest AND c.crosswalk_root=NEW.crosswalk_root AND c.directory_root=NEW.directory_root
 AND (c.partition_root<>NEW.partition_root OR c.digest<>NEW.digest OR c.body<>NEW.body))
BEGIN SELECT RAISE(ABORT,'v3 projection candidate immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_candidate_update BEFORE UPDATE ON xile_ref_station_v3_projection_candidate
BEGIN SELECT RAISE(ABORT,'v3 projection candidate immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_projection_candidate_delete BEFORE DELETE ON xile_ref_station_v3_projection_candidate
BEGIN SELECT RAISE(ABORT,'v3 projection candidate immutable'); END;
