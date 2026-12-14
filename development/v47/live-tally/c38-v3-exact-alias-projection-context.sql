DROP VIEW xile_ref_station_v3_new_projection_context;
CREATE VIEW xile_ref_station_v3_new_projection_context AS
 SELECT e.id election_id,a.plan_digest,a.npc_manifest,
   json_extract(x.body,'$.binding.crosswalkRoot') crosswalk_root,
   json_extract(x.body,'$.binding.directoryRoot') directory_root,
   json_array_length(a.npc_plan_json) part_count,a.npc_registered
 FROM civic_elections e
 JOIN civic_publications quarantine ON quarantine.election_id=e.id
 JOIN xile_ref_national_drafts d ON d.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=a.election_id AND o.plan_digest=a.plan_digest
 LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_national_packages n ON n.election_id=COALESCE(i.roster_id,e.id) AND n.manifest=a.npc_manifest
 LEFT JOIN xile_ref_npc_v2_authority src ON src.contest_id=n.election_id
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
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
 AND (i.election_id IS NULL OR (
    i.election_id=e.id AND n.election_id=i.roster_id AND n.election_id<>e.id
    AND n.vault_ref=a.vault_ref AND n.expires_utc_ms>=v.expires_at_utc_ms
    AND n.manifest=i.npc_manifest AND src.manifest_digest=i.authority_pin
    AND json_extract(x.body,'$.binding.authorityPin')=i.authority_pin
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=n.election_id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=n.election_id)
 ));
