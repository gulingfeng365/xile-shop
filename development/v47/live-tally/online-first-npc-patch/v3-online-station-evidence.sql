-- Separate immutable receipts for post-native-release current-clock station attestations.
-- Apply only where the exact native-release marker exists. The old pre-open tables,
-- triggers and roles are deliberately unmodified. Only the cryptographic authority
-- can write here; crypto validation occurs before registration and at each reader.
CREATE TABLE IF NOT EXISTS xile_ref_station_v3_online_evidence (
 election_id TEXT NOT NULL REFERENCES civic_elections(id),
 kind TEXT NOT NULL CHECK(kind IN ('crosswalk','station-plan','partitions')),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 issue_digest TEXT NOT NULL CHECK(length(issue_digest)=64 AND issue_digest NOT GLOB '*[^a-f0-9]*'),
 publication_seal_root TEXT NOT NULL CHECK(length(publication_seal_root)=64 AND publication_seal_root NOT GLOB '*[^a-f0-9]*'),
 receipt TEXT NOT NULL CHECK(length(receipt)=64 AND receipt NOT GLOB '*[^a-f0-9]*'),
 body_json TEXT NOT NULL CHECK(json_valid(body_json) AND json_type(body_json)='object' AND length(CAST(body_json AS BLOB))<=1980000),
 PRIMARY KEY(election_id,kind)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_online_evidence_before_insert
 BEFORE INSERT ON xile_ref_station_v3_online_evidence
 BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM xile_ref_station_v3_online_release m
  JOIN civic_elections e ON e.id=m.election_id AND e.kind='referendum'
  JOIN xile_ref_publication_approval a ON a.election_id=m.election_id AND a.plan_digest=m.plan_digest
  JOIN xile_ref_publication_seal p ON p.election_id=m.election_id AND p.plan_digest=m.plan_digest
   AND p.clock_revision=a.clock_revision AND p.published_at_game_ms<a.opens_at_game_ms
  JOIN xile_c38_v3_owner_form_intent i ON i.election_id=m.election_id
  JOIN xile_ref_station_v3_owner_extension x ON x.election_id=m.election_id AND x.plan_digest=m.plan_digest AND x.issue_policy_digest=m.issue_digest
  JOIN xile_ref_station_v3_issue_policy q ON q.election_id=m.election_id AND q.plan_digest=m.plan_digest AND q.issue_digest=m.issue_digest
   AND q.npc_manifest=i.npc_manifest AND q.authority_pin=i.authority_pin AND q.private_seed=i.private_seed AND a.npc_manifest=i.npc_manifest
  WHERE m.election_id=NEW.election_id AND m.plan_digest=NEW.plan_digest AND m.issue_digest=NEW.issue_digest
   AND CAST(unixepoch('subsec')*1000 AS INTEGER)<x.expires_at_utc_ms
   AND json_extract(NEW.body_json,'$.binding.format')='xile-c38-v3-online-derived-station-attestation/1'
   AND json_extract(NEW.body_json,'$.binding.kind')=NEW.kind
   AND json_extract(NEW.body_json,'$.binding.release.id')=m.election_id
   AND json_extract(NEW.body_json,'$.binding.release.publicationSealRoot')=NEW.publication_seal_root
   AND json_extract(NEW.body_json,'$.binding.release.planDigest')=m.plan_digest
   AND json_extract(NEW.body_json,'$.binding.release.onlineReleaseIssueDigest')=m.issue_digest
   AND json_extract(NEW.body_json,'$.binding.release.processingExpiresAtUtcMs')=x.expires_at_utc_ms
   AND json_extract(NEW.body_json,'$.binding.release.npcManifest')=q.npc_manifest
   AND json_extract(NEW.body_json,'$.binding.release.authorityPin')=q.authority_pin
   AND json_extract(NEW.body_json,'$.binding.release.clockRevision')=p.clock_revision
   AND json_extract(NEW.body_json,'$.binding.release.publishedAtUtcMs')=a.utc_at_anchor+(p.published_at_game_ms-a.world_at_anchor)/50
   AND json_extract(NEW.body_json,'$.binding.release.opensAtUtcMs')=CAST(unixepoch(e.opens_at,'subsec')*1000 AS INTEGER)
   AND json_extract(NEW.body_json,'$.binding.release.closesAtUtcMs')=CAST(unixepoch(e.closes_at,'subsec')*1000 AS INTEGER)
   AND json_type(NEW.body_json,'$.proofs')='array' AND json_array_length(NEW.body_json,'$.proofs')=2
   AND json_extract(NEW.body_json,'$.proofs[0].role')='directory'
   AND json_extract(NEW.body_json,'$.proofs[1].role')='roll-witness'
   AND json_extract(NEW.body_json,'$.proofs[0].keyId')<>json_extract(NEW.body_json,'$.proofs[1].keyId')
   AND NOT EXISTS(
    SELECT 1 FROM json_each(NEW.body_json,'$.proofs') b
    WHERE json_type(b.value,'$.signedAtUtcMs') IS NOT 'integer'
     OR json_extract(b.value,'$.signedAtUtcMs')<json_extract(NEW.body_json,'$.binding.release.publishedAtUtcMs')
     OR json_extract(b.value,'$.signedAtUtcMs')>CAST(unixepoch('subsec')*1000 AS INTEGER)
     OR json_extract(b.value,'$.signedAtUtcMs')>=x.expires_at_utc_ms
     OR COALESCE(length(json_extract(b.value,'$.signature')),0)<>128
     OR json_extract(b.value,'$.signature') GLOB '*[^a-f0-9]*'
     OR json_type(b.value,'$.keyId') IS NOT 'text'
     OR EXISTS(SELECT 1 FROM xile_ref_crosswalk_v2_revoked_keys k WHERE k.key_id=json_extract(b.value,'$.keyId'))
     OR EXISTS(SELECT 1 FROM xile_ref_signer_revocation k WHERE k.key_id=json_extract(b.value,'$.keyId'))
   )
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(m.election_id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(m.election_id,i.roster_id))
 ) THEN RAISE(ABORT,'c38 v3 online evidence requires exact active formal native release') END;
 SELECT CASE WHEN NEW.kind IN ('station-plan','partitions') AND NOT EXISTS(
  SELECT 1 FROM xile_ref_station_v3_online_evidence x
  WHERE x.election_id=NEW.election_id AND x.kind='crosswalk' AND x.plan_digest=NEW.plan_digest
   AND x.issue_digest=NEW.issue_digest AND x.publication_seal_root=NEW.publication_seal_root
 ) THEN RAISE(ABORT,'c38 v3 online evidence requires independent crosswalk') END;
 SELECT CASE WHEN NEW.kind='partitions' AND NOT EXISTS(
  SELECT 1 FROM xile_ref_station_v3_online_evidence x
  WHERE x.election_id=NEW.election_id AND x.kind='station-plan' AND x.plan_digest=NEW.plan_digest
   AND x.issue_digest=NEW.issue_digest AND x.publication_seal_root=NEW.publication_seal_root
   AND json_extract(x.body_json,'$.binding.planRoot')=json_extract(NEW.body_json,'$.binding.planRoot')
 ) THEN RAISE(ABORT,'c38 v3 online partition evidence requires same independent station plan') END;
 END;

CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_online_evidence_immutable_update
 BEFORE UPDATE ON xile_ref_station_v3_online_evidence BEGIN SELECT RAISE(ABORT,'immutable c38 v3 online evidence'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_online_evidence_immutable_delete
 BEFORE DELETE ON xile_ref_station_v3_online_evidence BEGIN SELECT RAISE(ABORT,'immutable c38 v3 online evidence'); END;

-- REPLACE deletes implicit rows without DELETE triggers when recursive_triggers is off.
-- Treat an identical replay as a no-op, reject every write that would replace evidence.
CREATE TRIGGER IF NOT EXISTS xile_ref_station_v3_online_evidence_no_replace
 BEFORE INSERT ON xile_ref_station_v3_online_evidence
 WHEN EXISTS(SELECT 1 FROM xile_ref_station_v3_online_evidence x WHERE x.election_id=NEW.election_id AND x.kind=NEW.kind)
 BEGIN
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM xile_ref_station_v3_online_evidence x WHERE x.election_id=NEW.election_id AND x.kind=NEW.kind
   AND x.plan_digest=NEW.plan_digest AND x.issue_digest=NEW.issue_digest AND x.publication_seal_root=NEW.publication_seal_root
   AND x.receipt=NEW.receipt AND x.body_json=NEW.body_json
 ) THEN RAISE(IGNORE) ELSE RAISE(ABORT,'immutable c38 v3 online evidence replacement') END;
 END;
