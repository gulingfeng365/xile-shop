CREATE VIEW xile_ref_v3_live_permanent_archive AS
 SELECT z.source_id,z.source_manifest,z.authority_pin
 FROM xile_ref_v3_permanent_roster_archive z
 JOIN xile_ref_national_packages p ON p.manifest=z.source_manifest AND p.election_id=z.source_id
 JOIN xile_ref_npc_v2_authority a ON a.contest_id=z.source_id AND a.manifest_digest=z.authority_pin
 WHERE NOT EXISTS(SELECT 1 FROM xile_ref_v3_permanent_roster_revocation q WHERE q.source_manifest=z.source_manifest)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id=z.source_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id=z.source_id);

DROP TRIGGER xile_ref_owner_plan_insert;

CREATE TRIGGER xile_ref_owner_plan_insert BEFORE INSERT ON xile_ref_owner_plan
WHEN EXISTS(SELECT 1 FROM xile_ref_owner_plan WHERE election_id=NEW.election_id)
 OR NOT EXISTS(SELECT 1 FROM xile_ref_owner_custody g JOIN xile_ref_publication_approval a ON a.election_id=g.election_id
 LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=g.election_id
 JOIN xile_ref_npc_v2_authority n ON n.contest_id=COALESCE(i.roster_id,g.election_id)
 WHERE g.election_id=NEW.election_id AND a.registry=g.registry AND g.commitment=a.commitment AND a.plan_digest=NEW.plan_digest
 AND (i.election_id IS NULL OR (i.roster_id<>g.election_id AND i.npc_manifest=a.npc_manifest AND i.authority_pin=g.npc_authority_digest
  AND EXISTS(SELECT 1 FROM xile_ref_national_packages p WHERE p.election_id=i.roster_id AND p.manifest=i.npc_manifest AND p.vault_ref=a.vault_ref AND (p.expires_utc_ms>=g.expires_utc_ms OR EXISTS(SELECT 1 FROM xile_ref_v3_live_permanent_archive z WHERE z.source_id=i.roster_id AND z.source_manifest=i.npc_manifest AND z.authority_pin=i.authority_pin)))
  AND json_extract(n.manifest_json,'$.registry')=g.registry
  AND (CAST(json_extract(n.manifest_json,'$.expiresAtUtcMs') AS INTEGER)>=g.expires_utc_ms OR EXISTS(SELECT 1 FROM xile_ref_v3_live_permanent_archive z WHERE z.source_id=i.roster_id AND z.source_manifest=i.npc_manifest AND z.authority_pin=i.authority_pin))
  AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=i.roster_id)))
 AND n.manifest_digest=g.npc_authority_digest AND g.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='trust-root' AND digest=g.trust_root)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='approval-epoch' AND digest=g.approval_epoch)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=g.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id IN (g.election_id,n.contest_id)))
BEGIN SELECT RAISE(ABORT,'mismatched, duplicate or inactive release'); END;

DROP TRIGGER xile_ref_draft_integrity;

CREATE TRIGGER xile_ref_draft_integrity BEFORE INSERT ON xile_ref_national_drafts
BEGIN
 SELECT RAISE(ABORT,'private draft rejected') WHERE
 EXISTS(SELECT 1 FROM xile_ref_national_drafts d WHERE d.election_id=NEW.election_id)
 OR EXISTS(SELECT 1 FROM xile_ref_publication_approval a WHERE a.election_id=NEW.election_id)
 OR EXISTS(SELECT 1 FROM xile_new_referendum n WHERE n.id=NEW.election_id)
 OR (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND
  ((name='xile_c38_civic_receipt_seal_guard' AND tbl_name='civic_receipts')
   OR (name='xile_c38_civic_ballot_seal_guard' AND tbl_name='civic_ballots')))<>2
 OR NOT EXISTS(
   SELECT 1 FROM civic_publications p JOIN civic_elections e ON e.id=p.election_id
   WHERE e.id=NEW.election_id AND e.kind='referendum'
    AND p.published_at<e.opens_at AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')

    AND (
     (NOT EXISTS(SELECT 1 FROM xile_c38_v3_owner_form_intent i WHERE i.election_id=e.id)
      AND (SELECT count(*) FROM civic_options o WHERE o.election_id=e.id)=2
      AND EXISTS(SELECT 1 FROM civic_options y WHERE y.election_id=e.id AND y.id='yes' AND y.position=1 AND y.label='赞成')
      AND EXISTS(SELECT 1 FROM civic_options z WHERE z.election_id=e.id AND z.id='no' AND z.position=2 AND z.label='反对'))
     OR EXISTS(
      SELECT 1 FROM xile_c38_v3_owner_form_intent i
       JOIN xile_ref_national_packages r ON r.election_id=i.roster_id AND r.manifest=i.npc_manifest
       JOIN xile_ref_npc_v2_authority n ON n.contest_id=i.roster_id AND n.manifest_digest=i.authority_pin
       WHERE i.election_id=e.id AND i.roster_id<>e.id AND (r.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER) OR EXISTS(SELECT 1 FROM xile_ref_v3_live_permanent_archive z WHERE z.source_id=i.roster_id AND z.source_manifest=i.npc_manifest AND z.authority_pin=i.authority_pin))
        AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked a WHERE a.contest_id=i.roster_id)
        AND json_array_length(i.options_json) BETWEEN 2 AND 20
        AND (SELECT COUNT(*) FROM civic_options o WHERE o.election_id=e.id)=json_array_length(i.options_json)
        AND NOT EXISTS(SELECT 1 FROM civic_options o WHERE o.election_id=e.id
          AND (o.id IS NOT 'option-'||o.position OR o.label IS NOT json_extract(i.options_json,'$['||(o.position-1)||']'))))
    )
    AND (SELECT count(*) FROM civic_roll c WHERE c.election_id=e.id)=NEW.registered
    AND NEW.opens_at_game_ms=NEW.world_at_anchor+50*(
      CAST(strftime('%s',e.opens_at) AS INTEGER)*1000+CAST(substr(e.opens_at,21,3) AS INTEGER)-NEW.utc_at_anchor)
    AND NEW.closes_at_game_ms=NEW.world_at_anchor+50*(
      CAST(strftime('%s',e.closes_at) AS INTEGER)*1000+CAST(substr(e.closes_at,21,3) AS INTEGER)-NEW.utc_at_anchor));
END;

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
    AND n.vault_ref=a.vault_ref AND (n.expires_utc_ms>=v.expires_at_utc_ms OR EXISTS(SELECT 1 FROM xile_ref_v3_live_permanent_archive z WHERE z.source_id=i.roster_id AND z.source_manifest=i.npc_manifest AND z.authority_pin=i.authority_pin))
    AND n.manifest=i.npc_manifest AND src.manifest_digest=i.authority_pin
    AND json_extract(x.body,'$.binding.authorityPin')=i.authority_pin
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=n.election_id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=n.election_id)
 ));

DROP TRIGGER xile_ref_station_v3_online_release_insert;

CREATE TRIGGER xile_ref_station_v3_online_release_insert BEFORE INSERT ON xile_ref_station_v3_online_release
WHEN NOT EXISTS(
 SELECT 1 FROM civic_elections e
 JOIN civic_publications d ON d.election_id=e.id
 JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=NEW.plan_digest
 JOIN xile_ref_owner_plan op ON op.election_id=e.id AND op.plan_digest=a.plan_digest
 JOIN xile_ref_owner_custody g ON g.election_id=e.id AND g.npc_authority_digest=i.authority_pin
 JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id AND x.plan_digest=a.plan_digest AND x.issue_policy_digest=NEW.issue_digest
 JOIN xile_ref_station_v3_issue_policy p ON p.election_id=e.id AND p.plan_digest=a.plan_digest AND p.issue_digest=NEW.issue_digest
 JOIN xile_ref_national_packages rp ON rp.election_id=i.roster_id AND rp.manifest=i.npc_manifest
 JOIN xile_ref_npc_v2_authority ra ON ra.contest_id=i.roster_id AND ra.manifest_digest=i.authority_pin
 WHERE e.id=NEW.election_id AND e.kind='referendum'
   AND a.npc_manifest=i.npc_manifest AND rp.vault_ref=a.vault_ref
   AND p.npc_manifest=i.npc_manifest AND p.authority_pin=i.authority_pin AND p.private_seed=i.private_seed
   AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
   AND x.expires_at_utc_ms>CAST(unixepoch(e.closes_at,'subsec')*1000 AS INTEGER)
   AND (rp.expires_utc_ms>=x.expires_at_utc_ms OR EXISTS(SELECT 1 FROM xile_ref_v3_live_permanent_archive z WHERE z.source_id=i.roster_id AND z.source_manifest=i.npc_manifest AND z.authority_pin=i.authority_pin))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired r WHERE (r.target='trust-root' AND r.digest=g.trust_root)
      OR (r.target='approval-epoch' AND r.digest=g.approval_epoch))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(e.id,i.roster_id))
)
BEGIN SELECT RAISE(ABORT,'exact current signed V3 online release required'); END;