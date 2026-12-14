-- XILE_ELECTION_DB only. After legacy civic and the C38 cast guard migration.
-- No public listing or publication authority. The civic_publications row
-- freezes the private player evidence, never a seal on the joint referendum.
CREATE TABLE IF NOT EXISTS xile_ref_national_drafts (
 election_id TEXT PRIMARY KEY NOT NULL REFERENCES civic_publications(election_id)
   CHECK(length(election_id)=44 AND election_id GLOB 'c38-ref-*'),
 clock_revision INTEGER NOT NULL CHECK(typeof(clock_revision)='integer' AND clock_revision>=1),
 utc_at_anchor INTEGER NOT NULL CHECK(typeof(utc_at_anchor)='integer' AND utc_at_anchor BETWEEN 0 AND 253402271999999),
 world_at_anchor INTEGER NOT NULL CHECK(typeof(world_at_anchor)='integer' AND world_at_anchor BETWEEN 0 AND 253402271999999),
 opens_at_game_ms INTEGER NOT NULL CHECK(typeof(opens_at_game_ms)='integer' AND opens_at_game_ms>world_at_anchor),
 closes_at_game_ms INTEGER NOT NULL CHECK(typeof(closes_at_game_ms)='integer' AND closes_at_game_ms>opens_at_game_ms AND closes_at_game_ms<=253402271999999),
 registered INTEGER NOT NULL CHECK(typeof(registered)='integer' AND registered BETWEEN 1 AND 1000),
 draft_auth TEXT NOT NULL CHECK(length(draft_auth)=64 AND draft_auth NOT GLOB '*[^0-9a-f]*')
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_draft_integrity BEFORE INSERT ON xile_ref_national_drafts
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
   JOIN civic_options y ON y.election_id=e.id AND y.id='yes' AND y.position=1 AND y.label='赞成'
   JOIN civic_options z ON z.election_id=e.id AND z.id='no' AND z.position=2 AND z.label='反对'
   WHERE e.id=NEW.election_id AND e.kind='referendum'
    AND p.published_at<e.opens_at AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND (SELECT count(*) FROM civic_options o WHERE o.election_id=e.id)=2
    AND (SELECT count(*) FROM civic_roll c WHERE c.election_id=e.id)=NEW.registered
    AND NEW.opens_at_game_ms=NEW.world_at_anchor+50*(
      CAST(strftime('%s',e.opens_at) AS INTEGER)*1000+CAST(substr(e.opens_at,21,3) AS INTEGER)-NEW.utc_at_anchor)
    AND NEW.closes_at_game_ms=NEW.world_at_anchor+50*(
      CAST(strftime('%s',e.closes_at) AS INTEGER)*1000+CAST(substr(e.closes_at,21,3) AS INTEGER)-NEW.utc_at_anchor));
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_draft_no_change BEFORE UPDATE ON xile_ref_national_drafts
BEGIN SELECT RAISE(ABORT,'private draft is immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_ref_draft_no_delete BEFORE DELETE ON xile_ref_national_drafts
BEGIN SELECT RAISE(ABORT,'private draft is immutable'); END;
