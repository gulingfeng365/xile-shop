-- Additive internal archive. Apply after certification persistence and
-- publication/revocation tables. Never expose this table via HTTP.
CREATE TABLE IF NOT EXISTS xile_ref_npc_private_ballots(
 election_id TEXT NOT NULL,
 source TEXT NOT NULL DEFAULT 'political-npc' CHECK(source='political-npc'),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 progress_digest TEXT NOT NULL CHECK(length(progress_digest)=64 AND progress_digest NOT GLOB '*[^a-f0-9]*'),
 key_id TEXT NOT NULL CHECK(length(key_id) BETWEEN 1 AND 64),
 first_ordinal INTEGER NOT NULL CHECK(first_ordinal=part*50000+1),
 ordinal_count INTEGER NOT NULL CHECK(ordinal_count BETWEEN 1 AND 50000),
 context_digest TEXT NOT NULL CHECK(length(context_digest)=64 AND context_digest NOT GLOB '*[^a-f0-9]*'),
 nonce TEXT NOT NULL CHECK(length(nonce)=24 AND nonce NOT GLOB '*[^a-f0-9]*'),
 ciphertext TEXT NOT NULL CHECK(length(ciphertext)=2*((ordinal_count+3)/4+16) AND ciphertext NOT GLOB '*[^a-f0-9]*'),
 PRIMARY KEY(election_id,source,part),
 FOREIGN KEY(election_id,source,part) REFERENCES xile_ref_receipt_proof(election_id,source,part)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_private_ballot_guard BEFORE INSERT ON xile_ref_npc_private_ballots BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_ref_receipt_proof p JOIN xile_ref_basis b ON b.election_id=p.election_id
  WHERE p.election_id=NEW.election_id AND p.source=NEW.source AND p.part=NEW.part AND p.progress_digest=NEW.progress_digest
   AND json_extract(b.npc_plan_json,'$['||NEW.part||'].count')=NEW.ordinal_count
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=NEW.election_id))
 THEN RAISE(ABORT,'private ballot archive requires an active signed frozen receipt') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_npc_private_ballots WHERE election_id=NEW.election_id AND source=NEW.source AND part=NEW.part
   AND progress_digest=NEW.progress_digest AND context_digest=NEW.context_digest AND ordinal_count=NEW.ordinal_count)
 THEN RAISE(IGNORE) END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_npc_private_ballots WHERE election_id=NEW.election_id AND source=NEW.source AND part=NEW.part)
 THEN RAISE(ABORT,'private ballot archive context mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_private_ballot_no_update BEFORE UPDATE ON xile_ref_npc_private_ballots BEGIN
 SELECT RAISE(ABORT,'immutable private ballot archive');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_npc_private_ballot_no_delete BEFORE DELETE ON xile_ref_npc_private_ballots BEGIN
 SELECT RAISE(ABORT,'immutable private ballot archive');
END;
