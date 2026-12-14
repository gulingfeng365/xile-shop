CREATE TRIGGER xile_ref_station_v3_issue_preopen BEFORE INSERT ON xile_ref_station_v3_issue_policy
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e JOIN xile_ref_owner_plan o ON o.election_id=e.id JOIN civic_publications draft ON draft.election_id=e.id
 LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_national_packages k ON k.election_id=COALESCE(i.roster_id,e.id)
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=k.election_id
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND o.plan_digest=NEW.plan_digest AND k.manifest=NEW.npc_manifest AND a.manifest_digest=NEW.authority_pin
 AND (i.election_id IS NULL OR
  (i.npc_manifest=NEW.npc_manifest AND i.authority_pin=NEW.authority_pin AND i.private_seed=NEW.private_seed
   AND json_array_length(i.options_json)=json_array_length(NEW.option_ids_json)
   AND NOT EXISTS(SELECT 1 FROM civic_options o WHERE o.election_id=e.id AND o.id IS NOT json_extract(NEW.option_ids_json,'$['||CAST(o.position-1 AS INTEGER)||']'))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked v WHERE v.election_id=i.roster_id)))
 AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked p WHERE p.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked p WHERE p.contest_id IN (e.id,k.election_id)))
BEGIN SELECT RAISE(ABORT,'signed future issue policy required'); END;

CREATE TRIGGER xile_ref_station_v3_extension_preopen BEFORE INSERT ON xile_ref_station_v3_owner_extension
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e
 JOIN civic_publications draft_quarantine ON draft_quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=e.id AND o.plan_digest=NEW.plan_digest
 JOIN xile_ref_publication_approval a ON a.election_id=o.election_id AND a.plan_digest=o.plan_digest
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',NEW.approved_at_utc_ms/1000.0,'unixepoch')<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND strftime('%Y-%m-%dT%H:%M:%fZ',NEW.expires_at_utc_ms/1000.0,'unixepoch')>e.closes_at
 AND (NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i WHERE i.election_id=e.id)
  OR EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i JOIN xile_ref_station_v3_issue_policy v ON v.election_id=e.id
    WHERE i.election_id=e.id AND v.plan_digest=NEW.plan_digest AND v.issue_digest=NEW.issue_policy_digest
     AND v.npc_manifest=i.npc_manifest AND v.authority_pin=i.authority_pin AND v.private_seed=i.private_seed
     AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id=i.roster_id)
     AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=i.roster_id)))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
)
BEGIN SELECT RAISE(ABORT,'exact owner-approved unopened V3 extension required'); END;

CREATE TRIGGER xile_ref_station_v3_preopen BEFORE INSERT ON xile_ref_station_v3_evidence
WHEN NOT EXISTS (
 SELECT 1 FROM civic_elections e
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=NEW.plan_digest
 JOIN xile_ref_owner_plan o ON o.election_id=e.id AND o.plan_digest=a.plan_digest
 LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_national_packages n ON n.election_id=COALESCE(i.roster_id,e.id) AND n.manifest=a.npc_manifest
 JOIN xile_ref_national_fences f ON f.election_id=n.election_id
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=n.election_id
 WHERE e.id=NEW.election_id AND e.kind='referendum' AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND (i.election_id IS NULL OR
  (i.npc_manifest=n.manifest AND i.authority_pin=w.manifest_digest
   AND EXISTS(SELECT 1 FROM xile_ref_station_v3_owner_extension x WHERE x.election_id=e.id AND x.plan_digest=NEW.plan_digest)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked v WHERE v.election_id=i.roster_id)))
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
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN (e.id,n.election_id))
 AND (NEW.kind='crosswalk' OR EXISTS(
   SELECT 1 FROM xile_ref_station_v3_evidence x WHERE x.election_id=e.id AND x.kind='crosswalk'
    AND x.plan_digest=NEW.plan_digest AND json_extract(x.body,'$.binding.crosswalkRoot')=json_extract(NEW.body,'$.binding.crosswalkRoot')))
 AND (NEW.kind<>'partitions' OR EXISTS(
   SELECT 1 FROM xile_ref_station_v3_evidence x WHERE x.election_id=e.id AND x.kind='station-plan'
    AND x.plan_digest=NEW.plan_digest AND json_extract(x.body,'$.data.planRoot')=json_extract(NEW.body,'$.data.approval.planRoot')))
)
BEGIN SELECT RAISE(ABORT,'independently authorised unopened new v3 contest required'); END;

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
BEGIN SELECT RAISE(ABORT,'v3 candidate projection artifact requires preopening authority'); END;

CREATE TRIGGER xile_ref_station_v3_proof_closed BEFORE INSERT ON xile_ref_station_v3_count_proof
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
 AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i WHERE i.election_id=e.id AND
  (EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked m WHERE m.contest_id=i.roster_id)
   OR EXISTS(SELECT 1 FROM xile_ref_publication_revoked m WHERE m.election_id=i.roster_id)))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id=e.id)
)
BEGIN SELECT RAISE(ABORT,'published independently signed and closed v3 event required'); END;
