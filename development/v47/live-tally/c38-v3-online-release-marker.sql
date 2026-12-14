-- Online-first V3 publication marker, written atomically with the real seal.
CREATE TABLE xile_ref_station_v3_online_release(
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_elections(id),
 plan_digest TEXT NOT NULL CHECK(length(plan_digest)=64 AND plan_digest NOT GLOB '*[^a-f0-9]*'),
 issue_digest TEXT NOT NULL CHECK(length(issue_digest)=64 AND issue_digest NOT GLOB '*[^a-f0-9]*')
) STRICT, WITHOUT ROWID;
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
   AND rp.expires_utc_ms>=x.expires_at_utc_ms
   AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired r WHERE (r.target='trust-root' AND r.digest=g.trust_root)
      OR (r.target='approval-epoch' AND r.digest=g.approval_epoch))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(e.id,i.roster_id))
)
BEGIN SELECT RAISE(ABORT,'exact current signed V3 online release required'); END;
CREATE TRIGGER xile_ref_station_v3_online_release_update BEFORE UPDATE ON xile_ref_station_v3_online_release
BEGIN SELECT RAISE(ABORT,'online release immutable'); END;
CREATE TRIGGER xile_ref_station_v3_online_release_delete BEFORE DELETE ON xile_ref_station_v3_online_release
BEGIN SELECT RAISE(ABORT,'online release immutable'); END;
