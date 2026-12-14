CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_form_intent_lock_update BEFORE UPDATE ON xile_c38_v3_owner_form_intent BEGIN SELECT RAISE(ABORT,'immutable V3 native intent'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_owner_form_intent_lock_delete BEFORE DELETE ON xile_c38_v3_owner_form_intent BEGIN SELECT RAISE(ABORT,'immutable V3 native intent'); END;
DROP TRIGGER xile_ref_owner_plan_insert;
CREATE TRIGGER xile_ref_owner_plan_insert BEFORE INSERT ON xile_ref_owner_plan
WHEN EXISTS(SELECT 1 FROM xile_ref_owner_plan WHERE election_id=NEW.election_id)
 OR NOT EXISTS(SELECT 1 FROM xile_ref_owner_custody g JOIN xile_ref_publication_approval a ON a.election_id=g.election_id
 LEFT JOIN xile_c38_v3_owner_form_intent i ON i.election_id=g.election_id
 JOIN xile_ref_npc_v2_authority n ON n.contest_id=COALESCE(i.roster_id,g.election_id)
 WHERE g.election_id=NEW.election_id AND a.registry=g.registry AND g.commitment=a.commitment AND a.plan_digest=NEW.plan_digest
 AND (i.election_id IS NULL OR (i.roster_id<>g.election_id AND i.npc_manifest=a.npc_manifest AND i.authority_pin=g.npc_authority_digest
  AND EXISTS(SELECT 1 FROM xile_ref_national_packages p WHERE p.election_id=i.roster_id AND p.manifest=i.npc_manifest AND p.vault_ref=a.vault_ref AND p.expires_utc_ms>=g.expires_utc_ms)
  AND json_extract(n.manifest_json,'$.registry')=g.registry
  AND CAST(json_extract(n.manifest_json,'$.expiresAtUtcMs') AS INTEGER)>=g.expires_utc_ms
  AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=i.roster_id)))
 AND n.manifest_digest=g.npc_authority_digest AND g.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='trust-root' AND digest=g.trust_root)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='approval-epoch' AND digest=g.approval_epoch)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=g.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id IN (g.election_id,n.contest_id)))
BEGIN SELECT RAISE(ABORT,'mismatched, duplicate or inactive release'); END;
