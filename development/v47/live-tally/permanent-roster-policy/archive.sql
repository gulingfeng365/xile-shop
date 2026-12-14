CREATE TABLE xile_ref_v3_permanent_roster_archive(
 source_manifest TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_national_packages(manifest),
 source_id TEXT NOT NULL, authority_pin TEXT NOT NULL, station_seal_root TEXT NOT NULL,
 source_signer_key_id TEXT NOT NULL,source_evidence_version INTEGER NOT NULL,
 original_valid_until_utc_ms INTEGER NOT NULL,issued_at_utc_ms INTEGER NOT NULL,
 archive_key_id TEXT NOT NULL,claim_json TEXT NOT NULL CHECK(json_valid(claim_json) AND json_type(claim_json)='object' AND length(CAST(claim_json AS BLOB))<4096),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_ref_v3_permanent_roster_revocation(
 source_manifest TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_v3_permanent_roster_archive(source_manifest),
 revoked_at_utc_ms INTEGER NOT NULL CHECK(revoked_at_utc_ms>0)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER xile_ref_v3_permanent_roster_archive_insert BEFORE INSERT ON xile_ref_v3_permanent_roster_archive
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_v3_permanent_roster_archive WHERE source_manifest=NEW.source_manifest)
 THEN RAISE(ABORT,'permanent source proof is immutable') END;
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM xile_ref_national_packages p
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id AND a.manifest_digest=NEW.authority_pin
 JOIN xile_ref_v3_source_station_epoch_seals s ON s.source_manifest=p.manifest AND s.source_id=p.election_id
  AND s.signer_key_id=NEW.source_signer_key_id AND s.evidence_version=NEW.source_evidence_version
 WHERE p.manifest=NEW.source_manifest AND p.election_id=NEW.source_id
   AND s.part_count=json_array_length(p.package_json,'$.parts')
   AND json_extract(p.package_json,'$.authorityPin')=NEW.authority_pin
   AND NEW.original_valid_until_utc_ms=min(p.expires_utc_ms,json_extract(a.manifest_json,'$.expiresAtUtcMs'),json_extract(s.header_json,'$.expiresAtUtcMs'))
   AND NEW.issued_at_utc_ms>=json_extract(s.header_json,'$.issuedAtUtcMs')
   AND NEW.issued_at_utc_ms<=CAST(unixepoch('subsec')*1000 AS INTEGER)
   AND CAST(unixepoch('subsec')*1000 AS INTEGER)<NEW.original_valid_until_utc_ms
   AND json_extract(NEW.claim_json,'$.format')='xile-npc-source-archive-noexpiry/1'
   AND json_type(NEW.claim_json,'$.validUntilUtcMs')='null'
   AND json_extract(NEW.claim_json,'$.sourceId')=NEW.source_id
   AND json_extract(NEW.claim_json,'$.manifest')=NEW.source_manifest
   AND json_extract(NEW.claim_json,'$.authorityPin')=NEW.authority_pin
   AND json_extract(NEW.claim_json,'$.stationSealRoot')=NEW.station_seal_root
   AND json_extract(NEW.claim_json,'$.sourceSignerKeyId')=NEW.source_signer_key_id
   AND length(json_extract(NEW.claim_json,'$.stationPublicKey'))=64
   AND json_extract(NEW.claim_json,'$.stationPublicKey') NOT GLOB '*[^a-f0-9]*'
   AND json_extract(NEW.claim_json,'$.sourceEvidenceVersion')=NEW.source_evidence_version
   AND json_extract(NEW.claim_json,'$.sourceValidUntilUtcMs')=NEW.original_valid_until_utc_ms
   AND json_extract(NEW.claim_json,'$.issuedAtUtcMs')=NEW.issued_at_utc_ms
   AND json_extract(NEW.claim_json,'$.archiveKeyId')=NEW.archive_key_id
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=p.election_id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=p.election_id)
 ) THEN RAISE(ABORT,'no current verified source archive to endorse') END;
END;
CREATE TRIGGER xile_ref_v3_permanent_roster_archive_no_update BEFORE UPDATE ON xile_ref_v3_permanent_roster_archive
BEGIN SELECT RAISE(ABORT,'permanent source proof is immutable'); END;
CREATE TRIGGER xile_ref_v3_permanent_roster_archive_no_delete BEFORE DELETE ON xile_ref_v3_permanent_roster_archive
BEGIN SELECT RAISE(ABORT,'permanent source proof is immutable'); END;
CREATE TRIGGER xile_ref_v3_permanent_roster_revocation_no_update BEFORE UPDATE ON xile_ref_v3_permanent_roster_revocation
BEGIN SELECT RAISE(ABORT,'archive revocation is immutable'); END;
CREATE TRIGGER xile_ref_v3_permanent_roster_revocation_no_delete BEFORE DELETE ON xile_ref_v3_permanent_roster_revocation
BEGIN SELECT RAISE(ABORT,'archive revocation is immutable'); END;
