-- Private verified-projection gate. Apply after v3-online-station-evidence.sql.
-- The already-deployed exact scheduled view stays intact; these unsigned cached
-- bytes become usable only for the same verified online crosswalk and seal.
CREATE VIEW IF NOT EXISTS xile_ref_station_v3_online_projection_context AS
 SELECT e.id election_id,a.plan_digest,a.npc_manifest,
   json_extract(x.body_json,'$.binding.release.crosswalkRoot') crosswalk_root,
   json_extract(x.body_json,'$.binding.release.directoryRoot') directory_root,
   json_array_length(a.npc_plan_json) part_count,a.npc_registered
 FROM civic_elections e
 JOIN civic_publications quarantine ON quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_station_v3_online_release m ON m.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=m.plan_digest
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision
  AND s.published_at_game_ms<a.opens_at_game_ms
 JOIN xile_ref_owner_plan o ON o.election_id=a.election_id AND o.plan_digest=a.plan_digest
 JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id AND i.npc_manifest=a.npc_manifest
 JOIN xile_ref_national_packages n ON n.election_id=i.roster_id AND n.manifest=i.npc_manifest
 JOIN xile_ref_npc_v2_authority f ON f.contest_id=n.election_id AND f.manifest_digest=i.authority_pin
 JOIN xile_ref_station_v3_owner_extension v ON v.election_id=e.id AND v.plan_digest=a.plan_digest AND v.issue_policy_digest=m.issue_digest
 JOIN xile_ref_station_v3_issue_policy p ON p.election_id=e.id AND p.plan_digest=a.plan_digest AND p.issue_digest=v.issue_policy_digest
  AND p.npc_manifest=i.npc_manifest AND p.authority_pin=i.authority_pin AND p.private_seed=i.private_seed
 JOIN xile_ref_station_v3_online_evidence x ON x.election_id=e.id AND x.kind='crosswalk' AND x.plan_digest=a.plan_digest AND x.issue_digest=m.issue_digest
 WHERE e.kind='referendum'
 AND v.expires_at_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND json_extract(x.body_json,'$.binding.format')='xile-c38-v3-online-derived-station-attestation/1'
 AND json_extract(x.body_json,'$.binding.release.processingExpiresAtUtcMs')=v.expires_at_utc_ms
 AND json_extract(x.body_json,'$.binding.release.npcRegistered')=a.npc_registered
 AND json_extract(x.body_json,'$.binding.release.partCount')=json_array_length(a.npc_plan_json)
 AND json_extract(x.body_json,'$.binding.release.npcManifest')=n.manifest
 AND json_extract(x.body_json,'$.binding.release.authorityPin')=f.manifest_digest
 AND json_extract(x.body_json,'$.binding.release.closesAtUtcMs')=CAST(unixepoch(e.closes_at,'subsec')*1000 AS INTEGER)
 AND json_extract(x.body_json,'$.binding.release.opensAtUtcMs')=CAST(unixepoch(e.opens_at,'subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,n.election_id))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(e.id,n.election_id))
 AND NOT EXISTS(
   SELECT 1 FROM json_each(x.body_json,'$.proofs') q
   WHERE EXISTS(SELECT 1 FROM xile_ref_crosswalk_v2_revoked_keys k WHERE k.key_id=json_extract(q.value,'$.keyId'))
    OR EXISTS(SELECT 1 FROM xile_ref_signer_revocation k WHERE k.key_id=json_extract(q.value,'$.keyId'))
 );

CREATE VIEW IF NOT EXISTS xile_ref_station_v3_verified_projection_context AS
 SELECT election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,part_count,npc_registered
 FROM xile_ref_station_v3_new_projection_context
 UNION ALL
 SELECT election_id,plan_digest,npc_manifest,crosswalk_root,directory_root,part_count,npc_registered
 FROM xile_ref_station_v3_online_projection_context;

DROP TRIGGER IF EXISTS xile_ref_station_v3_artifact_preopen;
CREATE TRIGGER xile_ref_station_v3_artifact_preopen BEFORE INSERT ON xile_ref_station_v3_artifact
WHEN NOT EXISTS (SELECT 1 FROM civic_elections e JOIN xile_ref_station_v3_evidence x ON x.election_id=e.id AND x.kind='crosswalk'
 WHERE e.id=NEW.election_id AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND EXISTS(SELECT 1 FROM civic_publications p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i WHERE i.election_id=e.id AND
  (EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked m WHERE m.contest_id=i.roster_id)
   OR EXISTS(SELECT 1 FROM xile_ref_publication_revoked m WHERE m.election_id=i.roster_id)))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
 AND ((json_type(NEW.body)='object' AND json_extract(NEW.body,'$.id')=e.id
  AND json_extract(NEW.body,'$.format')='xile-frozen-c38-station-partitions/3'
  AND json_extract(NEW.body,'$.crosswalkRoot')=json_extract(x.body,'$.binding.crosswalkRoot'))
 OR (json_type(NEW.body)='array' AND json_extract(NEW.body,'$[0]')='xile-frozen-c38-station-partitions/3'
  AND json_extract(NEW.body,'$[1]')='page'
  AND json_extract(NEW.body,'$[2]')=json_extract(x.body,'$.binding.crosswalkRoot'))))
AND NOT EXISTS (SELECT 1 FROM xile_ref_station_v3_online_projection_context x
 WHERE x.election_id=NEW.election_id AND
 ((json_type(NEW.body)='object' AND json_extract(NEW.body,'$.id')=x.election_id
  AND json_extract(NEW.body,'$.format')='xile-frozen-c38-station-partitions/3'
  AND json_extract(NEW.body,'$.crosswalkRoot')=x.crosswalk_root AND json_extract(NEW.body,'$.directoryRoot')=x.directory_root
  AND json_extract(NEW.body,'$.npcManifest')=x.npc_manifest)
 OR (json_type(NEW.body)='array' AND json_extract(NEW.body,'$[0]')='xile-frozen-c38-station-partitions/3'
  AND json_extract(NEW.body,'$[1]')='page' AND json_extract(NEW.body,'$[2]')=x.crosswalk_root)))
BEGIN SELECT RAISE(ABORT,'v3 candidate projection artifact requires preopening authority'); END;

DROP TRIGGER IF EXISTS xile_ref_v3_projection_candidate_preopen;
CREATE TRIGGER xile_ref_v3_projection_candidate_preopen BEFORE INSERT ON xile_ref_station_v3_projection_candidate
WHEN NOT EXISTS(
 SELECT 1 FROM xile_ref_station_v3_verified_projection_context c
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

DROP TRIGGER IF EXISTS xile_ref_v3_projection_checkpoint_preopen;
CREATE TRIGGER xile_ref_v3_projection_checkpoint_preopen BEFORE INSERT ON xile_ref_station_v3_projection_checkpoint
WHEN NOT EXISTS(SELECT 1 FROM xile_ref_station_v3_verified_projection_context c WHERE c.election_id=NEW.election_id
 AND c.plan_digest=NEW.plan_digest AND c.npc_manifest=NEW.npc_manifest AND c.crosswalk_root=NEW.crosswalk_root
 AND c.directory_root=NEW.directory_root AND NEW.part<c.part_count)
BEGIN SELECT RAISE(ABORT,'new independently signed unopened projection required'); END;
