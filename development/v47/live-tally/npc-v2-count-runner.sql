-- Apply only after the approved publication, referendum, and proof schemas.
CREATE TABLE IF NOT EXISTS xile_npc_v2_count_cursor (
 contest_id TEXT PRIMARY KEY REFERENCES xile_new_referendum(id),
 commitment TEXT NOT NULL CHECK(length(commitment)=64),
 manifest TEXT NOT NULL CHECK(length(manifest)=64),
 key_id TEXT NOT NULL REFERENCES xile_ref_signer(key_id),
 next_part INTEGER NOT NULL CHECK(next_part BETWEEN 0 AND 2000),
 last_digest TEXT CHECK(last_digest IS NULL OR length(last_digest)=64)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_npc_v2_count_gate (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 token TEXT CHECK(token IS NULL OR length(token)=32),
 contest_id TEXT REFERENCES xile_npc_v2_count_cursor(contest_id),
 part INTEGER CHECK(part BETWEEN 0 AND 1999),
 expires_at INTEGER NOT NULL CHECK(expires_at>=0)
) STRICT;
INSERT OR IGNORE INTO xile_npc_v2_count_gate(singleton,expires_at) VALUES(1,0);
CREATE TABLE IF NOT EXISTS xile_npc_v2_count_budget (
 utc_day INTEGER PRIMARY KEY CHECK(utc_day>=0),
 reserved_units INTEGER NOT NULL CHECK(reserved_units BETWEEN 1 AND 10000000000)
) STRICT;
CREATE TRIGGER IF NOT EXISTS xile_v2_no_npc_proof_after_revocation
BEFORE INSERT ON xile_ref_receipt_proof
WHEN NEW.source='political-npc' AND EXISTS(
 SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id
)
BEGIN
 SELECT RAISE(ABORT,'official NPC count revoked');
END;

