-- XILE_ELECTION_DB only; after authoring, frozen lifecycle, approval and entropy.
-- One aggregate attestation per 50,000 fictional NPCs. No individual roster,
-- plaintext seed, payment, account identity, ballot or vote is stored here.
CREATE TABLE IF NOT EXISTS xile_ref_national_roll_leases(
 election_id TEXT NOT NULL REFERENCES xile_ref_national_fences(election_id),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 token TEXT NOT NULL CHECK(length(token)=36 AND token NOT GLOB '*[^a-f0-9-]*'),
 until_ms INTEGER NOT NULL CHECK(until_ms BETWEEN 1767225600000 AND 253402271999999),
 attempt INTEGER NOT NULL CHECK(attempt IN(1,2)),
 PRIMARY KEY(election_id,part)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_ref_national_roll_parts(
 election_id TEXT NOT NULL REFERENCES xile_ref_national_fences(election_id),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 authority_pin TEXT NOT NULL CHECK(length(authority_pin)=64 AND authority_pin NOT GLOB '*[^a-f0-9]*'),
 commitment TEXT NOT NULL CHECK(length(commitment)=64 AND commitment NOT GLOB '*[^a-f0-9]*'),
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999),
 first_ordinal INTEGER NOT NULL CHECK(first_ordinal=part*50000+1),
 person_count INTEGER NOT NULL CHECK(person_count BETWEEN 1 AND 50000),
 registered INTEGER NOT NULL CHECK(registered BETWEEN 0 AND person_count),
 first_cid INTEGER NOT NULL CHECK(first_cid BETWEEN 1 AND 999999999),
 last_cid INTEGER NOT NULL CHECK(last_cid BETWEEN first_cid+person_count-1 AND 999999999),
 roll_root TEXT NOT NULL CHECK(length(roll_root)=64 AND roll_root NOT GLOB '*[^a-f0-9]*'),
 signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*'),
 lease_token TEXT NOT NULL CHECK(length(lease_token)=36 AND lease_token NOT GLOB '*[^a-f0-9-]*'),
 PRIMARY KEY(election_id,part), UNIQUE(election_id,roll_root)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_national_roll_lease_update BEFORE UPDATE ON xile_ref_national_roll_leases
BEGIN
 SELECT RAISE(ABORT,'invalid roll lease advance') WHERE NEW.election_id<>OLD.election_id OR NEW.part<>OLD.part
  OR OLD.until_ms>(unixepoch('subsec')*1000) OR NEW.attempt<>OLD.attempt+1 OR NEW.token=OLD.token OR NEW.until_ms<=OLD.until_ms;
END;
CREATE TRIGGER IF NOT EXISTS xile_national_roll_lease_no_delete BEFORE DELETE ON xile_ref_national_roll_leases
BEGIN SELECT RAISE(ABORT,'immutable roll lease'); END;
CREATE TRIGGER IF NOT EXISTS xile_national_roll_part_add BEFORE INSERT ON xile_ref_national_roll_parts
BEGIN
 SELECT RAISE(ABORT,'unbound or nonsequential roll shard') WHERE
  EXISTS(SELECT 1 FROM xile_ref_publication_approval WHERE election_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=NEW.election_id)
  OR EXISTS(SELECT 1 FROM xile_ref_national_roll_parts WHERE election_id=NEW.election_id AND part=NEW.part)
  OR NOT EXISTS(
   SELECT 1 FROM xile_ref_national_fences f
   JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
   JOIN xile_ref_npc_v2_authority a ON a.contest_id=f.election_id
   JOIN xile_ref_entropy_lock e ON e.contest_id=f.election_id
   JOIN civic_elections c ON c.id=f.election_id
   JOIN xile_ref_national_roll_leases t ON t.election_id=f.election_id AND t.part=NEW.part
   WHERE f.election_id=NEW.election_id AND c.kind='referendum' AND c.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND f.basis_digest=NEW.basis_digest AND a.manifest_digest=NEW.authority_pin AND e.commitment=NEW.commitment
    AND t.token=NEW.lease_token AND t.until_ms>unixepoch('subsec')*1000
    AND t.until_ms<=unixepoch('subsec')*1000+120000
    AND NEW.person_count=min(50000,json_extract(f.fence_json,'$.population')-NEW.first_ordinal+1))
  OR (NEW.part>0 AND NOT EXISTS(SELECT 1 FROM xile_ref_national_roll_parts r
   WHERE r.election_id=NEW.election_id AND r.part=NEW.part-1 AND r.last_cid<NEW.first_cid
    AND r.basis_digest=NEW.basis_digest AND r.authority_pin=NEW.authority_pin AND r.commitment=NEW.commitment));
END;
CREATE TRIGGER IF NOT EXISTS xile_national_roll_part_no_update BEFORE UPDATE ON xile_ref_national_roll_parts
BEGIN SELECT RAISE(ABORT,'immutable audited roll shard'); END;
CREATE TRIGGER IF NOT EXISTS xile_national_roll_part_no_delete BEFORE DELETE ON xile_ref_national_roll_parts
BEGIN SELECT RAISE(ABORT,'immutable audited roll shard'); END;
