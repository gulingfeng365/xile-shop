-- ADDITIVE CANDIDATE ONLY. Apply after live-tally/schema.sql to an isolated DB.
-- A trusted service verifies canonical signed bytes, digests and ballot roots
-- BEFORE writes. SQLite enforces provenance binding, eligibility and immutability;
-- it does not implement signature verification or grant any writer permission.

CREATE TABLE IF NOT EXISTS xile_ref_signer (
  key_id TEXT PRIMARY KEY NOT NULL CHECK(length(key_id) BETWEEN 1 AND 80 AND substr(key_id,1,1) GLOB '[A-Za-z0-9]' AND key_id NOT GLOB '*[^A-Za-z0-9._-]*'),
  signer_scope TEXT NOT NULL CHECK(signer_scope IN ('player','political-npc','certifier')),
  algorithm TEXT NOT NULL CHECK(algorithm='Ed25519'),
  public_key TEXT UNIQUE NOT NULL CHECK(length(public_key)=64 AND public_key NOT GLOB '*[^a-f0-9]*'),
  not_before_utc_ms INTEGER NOT NULL CHECK(typeof(not_before_utc_ms)='integer' AND not_before_utc_ms>=0),
  not_after_utc_ms INTEGER NOT NULL CHECK(typeof(not_after_utc_ms)='integer' AND not_after_utc_ms>not_before_utc_ms)
);
CREATE TABLE IF NOT EXISTS xile_ref_signer_revocation (
  key_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_signer(key_id),
  revoked_at_utc_ms INTEGER NOT NULL CHECK(typeof(revoked_at_utc_ms)='integer' AND revoked_at_utc_ms>=0)
);
CREATE TABLE IF NOT EXISTS xile_ref_basis (
  election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_new_referendum(id),
  player_roll_root TEXT NOT NULL CHECK(length(player_roll_root)=64 AND player_roll_root NOT GLOB '*[^a-f0-9]*'),
  npc_manifest TEXT NOT NULL CHECK(length(npc_manifest)=64 AND npc_manifest NOT GLOB '*[^a-f0-9]*'),
  political_population INTEGER NOT NULL CHECK(typeof(political_population)='integer' AND political_population BETWEEN 1 AND 100000000),
  npc_plan_json TEXT NOT NULL CHECK(length(npc_plan_json)<=600000 AND json_valid(npc_plan_json) AND json_type(npc_plan_json)='array'),
  frozen_at_game_ms INTEGER NOT NULL CHECK(typeof(frozen_at_game_ms)='integer' AND frozen_at_game_ms>=0)
);
CREATE TABLE IF NOT EXISTS xile_ref_receipt_proof (
  election_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('player','political-npc')),
  part INTEGER NOT NULL CHECK(typeof(part)='integer' AND part>=0 AND (source!='player' OR part=0)),
  progress_digest TEXT NOT NULL CHECK(length(progress_digest)=64 AND progress_digest NOT GLOB '*[^a-f0-9]*'),
  payload_digest TEXT NOT NULL CHECK(length(payload_digest)=64 AND payload_digest NOT GLOB '*[^a-f0-9]*'),
  ballot_root TEXT NOT NULL CHECK(length(ballot_root)=64 AND ballot_root NOT GLOB '*[^a-f0-9]*'),
  signed_payload_json TEXT NOT NULL CHECK(length(signed_payload_json)<=8192 AND json_valid(signed_payload_json) AND json_type(signed_payload_json)='object'),
  signer_key_id TEXT NOT NULL REFERENCES xile_ref_signer(key_id),
  signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*'),
  verified_at_utc_ms INTEGER NOT NULL CHECK(typeof(verified_at_utc_ms)='integer' AND verified_at_utc_ms>=0),
  PRIMARY KEY(election_id,source,part),
  FOREIGN KEY(election_id,source,part) REFERENCES xile_new_referendum_progress(election_id,source,part)
);
CREATE TABLE IF NOT EXISTS xile_ref_certificate (
  election_id TEXT PRIMARY KEY NOT NULL REFERENCES xile_ref_basis(election_id),
  evidence_digest TEXT NOT NULL CHECK(length(evidence_digest)=64 AND evidence_digest NOT GLOB '*[^a-f0-9]*'),
  evidence_json TEXT NOT NULL CHECK(length(CAST(evidence_json AS BLOB))<=1900000 AND json_valid(evidence_json) AND json_type(evidence_json)='object'),
  signer_key_id TEXT NOT NULL REFERENCES xile_ref_signer(key_id),
  signature TEXT NOT NULL CHECK(length(signature)=128 AND signature NOT GLOB '*[^a-f0-9]*'),
  certified_at_game_ms INTEGER NOT NULL CHECK(typeof(certified_at_game_ms)='integer' AND certified_at_game_ms>=0),
  verified_at_utc_ms INTEGER NOT NULL CHECK(typeof(verified_at_utc_ms)='integer' AND verified_at_utc_ms>=0)
);

CREATE TRIGGER IF NOT EXISTS xile_ref_signer_insert BEFORE INSERT ON xile_ref_signer
WHEN EXISTS(SELECT 1 FROM xile_ref_signer s WHERE s.key_id=NEW.key_id OR s.public_key=NEW.public_key) BEGIN
  SELECT RAISE(ABORT,'immutable signing key');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_signer_update BEFORE UPDATE ON xile_ref_signer BEGIN
  SELECT RAISE(ABORT,'immutable signing key');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_signer_delete BEFORE DELETE ON xile_ref_signer BEGIN
  SELECT RAISE(ABORT,'immutable signing key');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_revocation_insert BEFORE INSERT ON xile_ref_signer_revocation
WHEN EXISTS(SELECT 1 FROM xile_ref_signer_revocation s WHERE s.key_id=NEW.key_id) BEGIN
  SELECT RAISE(ABORT,'immutable key revocation');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_revocation_update BEFORE UPDATE ON xile_ref_signer_revocation BEGIN
  SELECT RAISE(ABORT,'immutable key revocation');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_revocation_delete BEFORE DELETE ON xile_ref_signer_revocation BEGIN
  SELECT RAISE(ABORT,'immutable key revocation');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_basis_insert BEFORE INSERT ON xile_ref_basis BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_basis b WHERE b.election_id=NEW.election_id
    AND b.player_roll_root=NEW.player_roll_root AND b.npc_manifest=NEW.npc_manifest
    AND b.political_population=NEW.political_population AND b.npc_plan_json=NEW.npc_plan_json
    AND b.frozen_at_game_ms=NEW.frozen_at_game_ms) THEN RAISE(IGNORE) END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_basis b WHERE b.election_id=NEW.election_id)
    THEN RAISE(ABORT,'conflicting frozen basis') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_new_referendum e WHERE e.id=NEW.election_id
    AND e.closed_by_ms IS NULL AND NEW.frozen_at_game_ms<=e.start_ms
    AND e.chunks=json_array_length(NEW.npc_plan_json)
    AND e.npc_roll=(SELECT SUM(json_extract(value,'$.registered')) FROM json_each(NEW.npc_plan_json))
    AND NEW.political_population=(SELECT SUM(json_extract(value,'$.count')) FROM json_each(NEW.npc_plan_json)))
    THEN RAISE(ABORT,'unmatched frozen basis') END;
  SELECT CASE WHEN EXISTS(
    SELECT 1 FROM (
      SELECT json_extract(value,'$.first') AS ord, json_extract(value,'$.count') AS n,
        json_extract(value,'$.registered') AS eligible,
        1+COALESCE(SUM(json_extract(value,'$.count')) OVER(ORDER BY key ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS expected
      FROM json_each(NEW.npc_plan_json)
    ) WHERE typeof(ord)!='integer' OR typeof(n)!='integer' OR typeof(eligible)!='integer'
      OR ord!=expected OR n<1 OR eligible<0 OR eligible>n
  ) THEN RAISE(ABORT,'invalid frozen part ranges') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_basis_update BEFORE UPDATE ON xile_ref_basis BEGIN
  SELECT RAISE(ABORT,'immutable frozen basis');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_basis_delete BEFORE DELETE ON xile_ref_basis BEGIN
  SELECT RAISE(ABORT,'immutable frozen basis');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_receipt_insert BEFORE INSERT ON xile_ref_receipt_proof BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_receipt_proof r WHERE r.election_id=NEW.election_id AND r.source=NEW.source AND r.part=NEW.part
    AND r.progress_digest=NEW.progress_digest AND r.payload_digest=NEW.payload_digest
    AND r.ballot_root=NEW.ballot_root AND r.signed_payload_json=NEW.signed_payload_json
    AND r.signer_key_id=NEW.signer_key_id AND r.signature=NEW.signature) THEN RAISE(IGNORE) END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_receipt_proof r WHERE r.election_id=NEW.election_id AND r.source=NEW.source AND r.part=NEW.part)
    THEN RAISE(ABORT,'conflicting receipt provenance') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_ref_signer s LEFT JOIN xile_ref_signer_revocation v ON v.key_id=s.key_id
    WHERE s.key_id=NEW.signer_key_id AND s.signer_scope=NEW.source AND s.algorithm='Ed25519'
    AND NEW.verified_at_utc_ms>=s.not_before_utc_ms AND NEW.verified_at_utc_ms<s.not_after_utc_ms
    AND (v.key_id IS NULL OR NEW.verified_at_utc_ms<v.revoked_at_utc_ms))
    THEN RAISE(ABORT,'ineligible receipt signing key') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_new_referendum_progress p
    JOIN xile_new_referendum e ON e.id=p.election_id JOIN xile_ref_basis b ON b.election_id=e.id
    WHERE p.election_id=NEW.election_id AND p.source=NEW.source AND p.part=NEW.part AND p.digest=NEW.progress_digest
    AND p.registered=CASE p.source WHEN 'player' THEN e.player_roll ELSE json_extract(b.npc_plan_json,'$['||p.part||'].registered') END
    AND json_extract(NEW.signed_payload_json,'$.electionId') IS e.id
    AND json_extract(NEW.signed_payload_json,'$.source') IS p.source
    AND json_extract(NEW.signed_payload_json,'$.part') IS p.part
    AND json_extract(NEW.signed_payload_json,'$.registry') IS e.registry
    AND json_extract(NEW.signed_payload_json,'$.commitment') IS e.commitment
    AND json_extract(NEW.signed_payload_json,'$.ballotRoot') IS NEW.ballot_root
    AND json_extract(NEW.signed_payload_json,'$.counts.registered') IS p.registered
    AND json_extract(NEW.signed_payload_json,'$.counts.yes') IS p.yes
    AND json_extract(NEW.signed_payload_json,'$.counts.no') IS p.no
    AND json_extract(NEW.signed_payload_json,'$.counts.invalid') IS p.invalid
    AND json_extract(NEW.signed_payload_json,'$.counts.blank') IS p.blank)
    THEN RAISE(ABORT,'receipt proof does not bind a sealed progress row') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_receipt_update BEFORE UPDATE ON xile_ref_receipt_proof BEGIN
  SELECT RAISE(ABORT,'immutable receipt provenance');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_receipt_delete BEFORE DELETE ON xile_ref_receipt_proof BEGIN
  SELECT RAISE(ABORT,'immutable receipt provenance');
END;

CREATE TRIGGER IF NOT EXISTS xile_ref_certificate_insert BEFORE INSERT ON xile_ref_certificate BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_certificate c WHERE c.election_id=NEW.election_id AND c.evidence_digest=NEW.evidence_digest
    AND c.evidence_json=NEW.evidence_json AND c.signer_key_id=NEW.signer_key_id AND c.signature=NEW.signature) THEN RAISE(IGNORE) END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM xile_ref_certificate c WHERE c.election_id=NEW.election_id)
    THEN RAISE(ABORT,'conflicting final certificate') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_ref_signer s LEFT JOIN xile_ref_signer_revocation v ON v.key_id=s.key_id
    WHERE s.key_id=NEW.signer_key_id AND s.signer_scope='certifier' AND s.algorithm='Ed25519'
    AND NEW.verified_at_utc_ms>=s.not_before_utc_ms AND NEW.verified_at_utc_ms<s.not_after_utc_ms
    AND (v.key_id IS NULL OR NEW.verified_at_utc_ms<v.revoked_at_utc_ms)) THEN RAISE(ABORT,'ineligible certifier') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM xile_new_referendum e JOIN xile_ref_basis b ON b.election_id=e.id
    WHERE e.id=NEW.election_id AND e.closed_by_ms IS NOT NULL AND NEW.certified_at_game_ms>=e.closed_by_ms
    AND json_extract(NEW.evidence_json,'$.format') IS 'xile-referendum-certified-count/1'
    AND json_extract(NEW.evidence_json,'$.id') IS e.id AND json_extract(NEW.evidence_json,'$.rule') IS e.rule
    AND json_extract(NEW.evidence_json,'$.registry') IS e.registry AND json_extract(NEW.evidence_json,'$.commitment') IS e.commitment
    AND json_extract(NEW.evidence_json,'$.opensAt') IS e.start_ms AND json_extract(NEW.evidence_json,'$.closesAt') IS e.end_ms
    AND json_extract(NEW.evidence_json,'$.closedAt') IS e.closed_by_ms
    AND json_extract(NEW.evidence_json,'$.playerRoll') IS e.player_roll
    AND json_extract(NEW.evidence_json,'$.playerRollRoot') IS b.player_roll_root
    AND json_extract(NEW.evidence_json,'$.npcManifest') IS b.npc_manifest
    AND json_extract(NEW.evidence_json,'$.politicalPopulation') IS b.political_population
    AND json_extract(NEW.evidence_json,'$.npcParts') IS json(b.npc_plan_json)
    AND json_array_length(NEW.evidence_json,'$.receipts')=e.chunks+1
    AND e.chunks+1=(SELECT COUNT(*) FROM xile_ref_receipt_proof r WHERE r.election_id=e.id))
    THEN RAISE(ABORT,'incomplete or unmatched certification basis') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.evidence_json,'$.receipts') j
    LEFT JOIN xile_new_referendum_progress p ON p.election_id=NEW.election_id
      AND p.source=(CASE j.key WHEN 0 THEN 'player' ELSE 'political-npc' END)
      AND p.part=(CASE j.key WHEN 0 THEN 0 ELSE j.key-1 END)
    LEFT JOIN xile_ref_receipt_proof r ON r.election_id=p.election_id AND r.source=p.source AND r.part=p.part
    WHERE p.election_id IS NULL OR r.election_id IS NULL
      OR json_extract(j.value,'$.source') IS NOT p.source OR json_extract(j.value,'$.part') IS NOT p.part
      OR json_extract(j.value,'$.ballotRoot') IS NOT r.ballot_root
      OR json_extract(j.value,'$.counts.registered') IS NOT p.registered OR json_extract(j.value,'$.counts.yes') IS NOT p.yes
      OR json_extract(j.value,'$.counts.no') IS NOT p.no OR json_extract(j.value,'$.counts.blank') IS NOT p.blank
      OR json_extract(j.value,'$.counts.invalid') IS NOT p.invalid
      OR json_extract(j.value,'$.counts.valid') IS NOT (p.yes+p.no)
      OR json_extract(j.value,'$.counts.cast') IS NOT (p.yes+p.no+p.blank+p.invalid)
      OR json_extract(j.value,'$.counts.abstain') IS NOT (p.registered-p.yes-p.no-p.blank-p.invalid))
    THEN RAISE(ABORT,'certificate receipt evidence mismatch') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM (
    SELECT CASE source WHEN 'player' THEN '$.player' ELSE '$.politicalNpc' END AS path,
      SUM(registered) AS registered,SUM(yes) AS yes,SUM(no) AS no,SUM(blank) AS blank,SUM(invalid) AS invalid
      FROM xile_new_referendum_progress WHERE election_id=NEW.election_id GROUP BY source
    UNION ALL
    SELECT '$.combined',SUM(registered),SUM(yes),SUM(no),SUM(blank),SUM(invalid)
      FROM xile_new_referendum_progress WHERE election_id=NEW.election_id
  ) g WHERE json_extract(NEW.evidence_json,g.path||'.registered') IS NOT g.registered
      OR json_extract(NEW.evidence_json,g.path||'.yes') IS NOT g.yes OR json_extract(NEW.evidence_json,g.path||'.no') IS NOT g.no
      OR json_extract(NEW.evidence_json,g.path||'.blank') IS NOT g.blank OR json_extract(NEW.evidence_json,g.path||'.invalid') IS NOT g.invalid
      OR json_extract(NEW.evidence_json,g.path||'.valid') IS NOT (g.yes+g.no)
      OR json_extract(NEW.evidence_json,g.path||'.cast') IS NOT (g.yes+g.no+g.blank+g.invalid)
      OR json_extract(NEW.evidence_json,g.path||'.abstain') IS NOT (g.registered-g.yes-g.no-g.blank-g.invalid)
      OR (g.path='$.combined' AND json_extract(NEW.evidence_json,'$.decision') IS NOT
        CASE WHEN g.yes+g.no=0 THEN 'no-valid-ballots' WHEN g.yes>g.no THEN 'pass' ELSE 'does-not-pass' END))
    THEN RAISE(ABORT,'certificate totals or majority mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_certificate_update BEFORE UPDATE ON xile_ref_certificate BEGIN
  SELECT RAISE(ABORT,'immutable final certificate');
END;
CREATE TRIGGER IF NOT EXISTS xile_ref_certificate_delete BEFORE DELETE ON xile_ref_certificate BEGIN
  SELECT RAISE(ABORT,'immutable final certificate');
END;
