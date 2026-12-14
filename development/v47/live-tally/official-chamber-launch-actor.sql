-- Additive candidate for the chamber World D1 only, after chamber-ballot-persistence.sql.
-- One authenticated principal per contest, even across independent CID batches.
-- Assumes the existing stable contest receipt HMAC key; no rekey while open.
-- Any existing conflict aborts index creation: never rewrite or drop receipts.
CREATE UNIQUE INDEX IF NOT EXISTS xile_chamber_one_principal_per_contest
 ON xile_chamber_ballot_receipt(contest_id, actor_tag);
