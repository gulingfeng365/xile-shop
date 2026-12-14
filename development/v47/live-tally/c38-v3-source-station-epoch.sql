-- Private, additive artifact storage. Authorization still comes from current
-- original source status, original audit signature and independent map seal.
CREATE TABLE IF NOT EXISTS xile_ref_v3_source_station_epoch_parts(
 source_manifest TEXT NOT NULL CHECK(length(source_manifest)=64),
 mapping_version TEXT NOT NULL CHECK(mapping_version='xile-national-station-policy-v3'),
 directory_root TEXT NOT NULL CHECK(length(directory_root)=64),
 signer_key_id TEXT NOT NULL CHECK(length(signer_key_id) BETWEEN 1 AND 64 AND signer_key_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 evidence_version INTEGER NOT NULL CHECK(evidence_version BETWEEN 1 AND 2147483647),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 packed TEXT NOT NULL CHECK(length(packed) BETWEEN 1 AND 32768),
 PRIMARY KEY(source_manifest,mapping_version,directory_root,signer_key_id,evidence_version,part)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_v3_source_station_epoch_seals(
 source_manifest TEXT NOT NULL CHECK(length(source_manifest)=64),
 mapping_version TEXT NOT NULL CHECK(mapping_version='xile-national-station-policy-v3'),
 directory_root TEXT NOT NULL CHECK(length(directory_root)=64),
 signer_key_id TEXT NOT NULL CHECK(length(signer_key_id) BETWEEN 1 AND 64 AND signer_key_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 evidence_version INTEGER NOT NULL CHECK(evidence_version BETWEEN 1 AND 2147483647),
 source_id TEXT NOT NULL,
 part_count INTEGER NOT NULL CHECK(part_count BETWEEN 1 AND 2000),
 header_json TEXT NOT NULL CHECK(length(header_json) BETWEEN 1 AND 900000 AND json_valid(header_json)
  AND coalesce(json_extract(header_json,'$.format')='xile-c38-source-station-seal/2',0)
  AND coalesce(json_extract(header_json,'$.signerScope.keyId')=signer_key_id,0)
  AND coalesce(json_extract(header_json,'$.signerScope.evidenceVersion')=evidence_version,0)),
 signature TEXT NOT NULL CHECK(length(signature)=128),
 PRIMARY KEY(source_manifest,mapping_version,directory_root,signer_key_id,evidence_version)) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_parts_lock_update
 BEFORE UPDATE ON xile_ref_v3_source_station_epoch_parts BEGIN SELECT RAISE(ABORT,'immutable source station part'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_parts_lock_delete
 BEFORE DELETE ON xile_ref_v3_source_station_epoch_parts BEGIN SELECT RAISE(ABORT,'immutable source station part'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_seals_lock_update
 BEFORE UPDATE ON xile_ref_v3_source_station_epoch_seals BEGIN SELECT RAISE(ABORT,'immutable source station seal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_seals_lock_delete
 BEFORE DELETE ON xile_ref_v3_source_station_epoch_seals BEGIN SELECT RAISE(ABORT,'immutable source station seal'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_parts_scope
 BEFORE INSERT ON xile_ref_v3_source_station_epoch_parts WHEN NOT EXISTS(
  SELECT 1 FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a
   ON a.contest_id=p.election_id AND a.manifest_digest=json_extract(p.package_json,'$.authorityPin')
  WHERE p.manifest=NEW.source_manifest AND NEW.part<json_array_length(p.package_json,'$.parts')
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id))
 BEGIN SELECT RAISE(ABORT,'not a sealed, unrevoked source package shard'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_seals_complete
 BEFORE INSERT ON xile_ref_v3_source_station_epoch_seals
 WHEN NOT EXISTS(SELECT 1 FROM xile_ref_national_packages p WHERE p.election_id=NEW.source_id
   AND p.manifest=NEW.source_manifest AND json_array_length(p.package_json,'$.parts')=NEW.part_count
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id))
 OR (SELECT count(*) FROM xile_ref_v3_source_station_epoch_parts t WHERE
  t.source_manifest=NEW.source_manifest AND t.mapping_version=NEW.mapping_version
  AND t.directory_root=NEW.directory_root AND t.signer_key_id=NEW.signer_key_id AND t.evidence_version=NEW.evidence_version AND t.part<NEW.part_count)<>NEW.part_count
 BEGIN SELECT RAISE(ABORT,'incomplete or revoked source station seal'); END;

-- Cover SQLite INSERT OR REPLACE too, even with recursive_triggers disabled.
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_parts_no_replace
 BEFORE INSERT ON xile_ref_v3_source_station_epoch_parts
 WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_epoch_parts x WHERE x.source_manifest=NEW.source_manifest
   AND x.mapping_version=NEW.mapping_version AND x.directory_root=NEW.directory_root AND x.signer_key_id=NEW.signer_key_id AND x.evidence_version=NEW.evidence_version AND x.part=NEW.part)
 BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_epoch_parts x WHERE x.source_manifest=NEW.source_manifest
   AND x.mapping_version=NEW.mapping_version AND x.directory_root=NEW.directory_root AND x.signer_key_id=NEW.signer_key_id AND x.evidence_version=NEW.evidence_version AND x.part=NEW.part AND x.packed=NEW.packed)
   THEN RAISE(IGNORE) ELSE RAISE(ABORT,'immutable source station part') END;
 END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_seals_no_replace
 BEFORE INSERT ON xile_ref_v3_source_station_epoch_seals
 WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_epoch_seals x WHERE x.source_manifest=NEW.source_manifest
   AND x.mapping_version=NEW.mapping_version AND x.directory_root=NEW.directory_root AND x.signer_key_id=NEW.signer_key_id AND x.evidence_version=NEW.evidence_version)
 BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_epoch_seals x WHERE x.source_manifest=NEW.source_manifest
   AND x.mapping_version=NEW.mapping_version AND x.directory_root=NEW.directory_root AND x.signer_key_id=NEW.signer_key_id AND x.evidence_version=NEW.evidence_version AND x.source_id=NEW.source_id
   AND x.part_count=NEW.part_count AND x.header_json=NEW.header_json AND x.signature=NEW.signature)
   THEN RAISE(IGNORE) ELSE RAISE(ABORT,'immutable source station seal') END;
 END;

CREATE TABLE IF NOT EXISTS xile_ref_v3_source_station_epoch_warmup(
 source_manifest TEXT NOT NULL, mapping_version TEXT NOT NULL, directory_root TEXT NOT NULL,
 signer_key_id TEXT NOT NULL CHECK(length(signer_key_id) BETWEEN 1 AND 64 AND signer_key_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 evidence_version INTEGER NOT NULL CHECK(evidence_version BETWEEN 1 AND 2147483647),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 leaf TEXT NOT NULL CHECK(length(leaf) BETWEEN 1 AND 1024 AND json_valid(leaf) AND json_extract(leaf,'$.part')=part),
 signature TEXT NOT NULL CHECK(length(signature)=128),
 PRIMARY KEY(source_manifest,mapping_version,directory_root,signer_key_id,evidence_version,part),
 FOREIGN KEY(source_manifest,mapping_version,directory_root,signer_key_id,evidence_version,part)
   REFERENCES xile_ref_v3_source_station_epoch_parts(source_manifest,mapping_version,directory_root,signer_key_id,evidence_version,part)
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_warmup_no_update
 BEFORE UPDATE ON xile_ref_v3_source_station_epoch_warmup BEGIN SELECT RAISE(ABORT,'immutable source station witness'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_warmup_no_delete
 BEFORE DELETE ON xile_ref_v3_source_station_epoch_warmup BEGIN SELECT RAISE(ABORT,'immutable source station witness'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_v3_source_station_epoch_warmup_no_replace
 BEFORE INSERT ON xile_ref_v3_source_station_epoch_warmup
 WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_epoch_warmup x WHERE x.source_manifest=NEW.source_manifest
   AND x.mapping_version=NEW.mapping_version AND x.directory_root=NEW.directory_root AND x.signer_key_id=NEW.signer_key_id AND x.evidence_version=NEW.evidence_version AND x.part=NEW.part)
 BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_v3_source_station_epoch_warmup x WHERE x.source_manifest=NEW.source_manifest
   AND x.mapping_version=NEW.mapping_version AND x.directory_root=NEW.directory_root AND x.signer_key_id=NEW.signer_key_id AND x.evidence_version=NEW.evidence_version AND x.part=NEW.part AND x.leaf=NEW.leaf AND x.signature=NEW.signature)
   THEN RAISE(IGNORE) ELSE RAISE(ABORT,'immutable source station witness') END;
 END;
