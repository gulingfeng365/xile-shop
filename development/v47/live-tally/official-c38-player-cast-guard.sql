-- Election D1 only; apply after legacy civic and official publication schemas.
-- The legacy tables are shared, but only the reserved new c38-ref- ID namespace
-- requires a new seal. The existing civic_cast receipt+ballot transaction stays.
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_receipt_seal_guard
BEFORE INSERT ON civic_receipts
WHEN NEW.election_id GLOB 'c38-ref-*' AND NOT EXISTS(
  SELECT 1 FROM xile_new_referendum e
  JOIN xile_ref_publication_seal s ON s.election_id=e.id
  JOIN xile_ref_publication_approval a ON a.election_id=e.id
  LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'
    AND r.election_id IS NULL AND e.closed_by_ms IS NULL
    AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision
    AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
    AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=a.utc_at_anchor
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50>=e.start_ms
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50<e.end_ms
)
BEGIN SELECT RAISE(ABORT,'official C38 vote requires a sealed active game window'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_civic_ballot_seal_guard
BEFORE INSERT ON civic_ballots
WHEN NEW.election_id GLOB 'c38-ref-*' AND NOT EXISTS(
  SELECT 1 FROM xile_new_referendum e
  JOIN xile_ref_publication_seal s ON s.election_id=e.id
  JOIN xile_ref_publication_approval a ON a.election_id=e.id
  LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
  WHERE e.id=NEW.election_id AND e.rule='xile-next-referendum-equal-v1'
    AND r.election_id IS NULL AND e.closed_by_ms IS NULL
    AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision
    AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
    AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=a.utc_at_anchor
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50>=e.start_ms
    AND a.world_at_anchor+(CAST(unixepoch('subsec')*1000 AS INTEGER)-a.utc_at_anchor)*50<e.end_ms
)
BEGIN SELECT RAISE(ABORT,'official C38 vote requires a sealed active game window'); END;
