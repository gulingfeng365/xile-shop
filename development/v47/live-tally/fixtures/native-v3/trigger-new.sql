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
       WHERE i.election_id=e.id AND i.roster_id<>e.id AND r.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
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
END
