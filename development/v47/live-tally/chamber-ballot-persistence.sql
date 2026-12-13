-- Isolated migration candidate. Depends on the authoritative World D1 clock,
-- chamber contest and nomination tables. No data is seeded. Raw bindings are
-- private: the repository authenticates actors and verifies Merkle membership.
CREATE TABLE IF NOT EXISTS xile_chamber_ballot_basis (
 contest_id TEXT PRIMARY KEY REFERENCES xile_chamber_contest(contest_id),
 scope_id TEXT NOT NULL,
 rule_version TEXT NOT NULL,
 roster_revision TEXT NOT NULL,
 directory_revision TEXT NOT NULL,
 ballot_format TEXT NOT NULL CHECK(ballot_format IN ('one-of-two-v1','dual-lane-v1')),
 player_root TEXT NOT NULL CHECK(length(player_root)=64 AND player_root NOT GLOB '*[^0-9a-f]*'),
 npc_root TEXT NOT NULL CHECK(length(npc_root)=64 AND npc_root NOT GLOB '*[^0-9a-f]*'),
 player_registered INTEGER NOT NULL CHECK(player_registered BETWEEN 0 AND 100000000),
 npc_registered INTEGER NOT NULL CHECK(npc_registered BETWEEN 0 AND 100000000),
 independent_choices INTEGER NOT NULL CHECK(independent_choices BETWEEN 0 AND 10000),
 party_choices INTEGER NOT NULL CHECK(party_choices BETWEEN 0 AND 10000),
 CHECK(player_registered+npc_registered>0 AND independent_choices+party_choices>0)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_ballot_independent (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_ballot_basis(contest_id),
 nomination_id TEXT NOT NULL REFERENCES xile_chamber_nomination(nomination_id),
 PRIMARY KEY(contest_id,nomination_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_ballot_party (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_ballot_basis(contest_id),
 slate_id TEXT NOT NULL CHECK(length(slate_id) BETWEEN 1 AND 96),
 PRIMARY KEY(contest_id,slate_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_ballot_seal (
 contest_id TEXT PRIMARY KEY REFERENCES xile_chamber_ballot_basis(contest_id),
 sealed_world_ms INTEGER NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_ballot_receipt (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_ballot_seal(contest_id),
 cid TEXT NOT NULL CHECK(length(cid) BETWEEN 1 AND 96),
 source TEXT NOT NULL CHECK(source IN ('player','npc')),
 request_id TEXT NOT NULL CHECK(length(request_id)=36),
 actor_tag TEXT NOT NULL CHECK(length(actor_tag)=64 AND actor_tag NOT GLOB '*[^0-9a-f]*'),
 request_tag TEXT NOT NULL CHECK(length(request_tag)=64 AND request_tag NOT GLOB '*[^0-9a-f]*'),
 PRIMARY KEY(contest_id,cid)
) STRICT, WITHOUT ROWID;
-- No CID, receipt ID, request ID, receipt tag or exact cast time is shared.
-- Source channel is retained for audited totals; this is not anonymity against
-- a privileged operator observing the live write or sparse electorate metadata.
CREATE TABLE IF NOT EXISTS xile_chamber_anonymous_ballot (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_ballot_seal(contest_id),
 ballot_nonce TEXT NOT NULL CHECK(length(ballot_nonce)=32 AND ballot_nonce NOT GLOB '*[^0-9a-f]*'),
 source TEXT NOT NULL CHECK(source IN ('player','npc')),
 independent_nomination_id TEXT,
 party_slate_id TEXT,
 CHECK(independent_nomination_id IS NOT NULL OR party_slate_id IS NOT NULL),
 PRIMARY KEY(contest_id,ballot_nonce),
 FOREIGN KEY(contest_id,independent_nomination_id) REFERENCES xile_chamber_ballot_independent(contest_id,nomination_id),
 FOREIGN KEY(contest_id,party_slate_id) REFERENCES xile_chamber_ballot_party(contest_id,slate_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_chamber_ballot_tally ON xile_chamber_anonymous_ballot
 (contest_id,source,independent_nomination_id,party_slate_id);
CREATE INDEX IF NOT EXISTS xile_chamber_ballot_receipt_source ON xile_chamber_ballot_receipt(contest_id,source);

CREATE TRIGGER IF NOT EXISTS xile_chamber_basis_guard BEFORE INSERT ON xile_chamber_ballot_basis
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_bad_basis')
 WHERE EXISTS(SELECT 1 FROM xile_chamber_ballot_basis WHERE contest_id=NEW.contest_id)
  OR NOT EXISTS(SELECT 1 FROM xile_chamber_contest c CROSS JOIN xile_world_now w
   WHERE c.contest_id=NEW.contest_id AND c.scope_id=NEW.scope_id AND c.rule_version=NEW.rule_version
   AND c.roster_revision=NEW.roster_revision AND c.directory_revision=NEW.directory_revision
   AND c.nomination_closes_ms<=w.world_ms AND w.world_ms<c.polls_open_ms
   AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_choice_ind_guard BEFORE INSERT ON xile_chamber_ballot_independent
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_invalid_independent')
 WHERE EXISTS(SELECT 1 FROM xile_chamber_ballot_seal WHERE contest_id=NEW.contest_id)
  OR EXISTS(SELECT 1 FROM xile_chamber_ballot_independent WHERE contest_id=NEW.contest_id AND nomination_id=NEW.nomination_id)
  OR NOT EXISTS(SELECT 1 FROM xile_chamber_nomination n WHERE n.nomination_id=NEW.nomination_id
   AND n.contest_id=NEW.contest_id AND n.lane='reserved-independent'
   AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_choice_party_guard BEFORE INSERT ON xile_chamber_ballot_party
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_invalid_slate')
 WHERE EXISTS(SELECT 1 FROM xile_chamber_ballot_seal WHERE contest_id=NEW.contest_id)
  OR EXISTS(SELECT 1 FROM xile_chamber_ballot_party WHERE contest_id=NEW.contest_id AND slate_id=NEW.slate_id)
  OR NOT EXISTS(SELECT 1 FROM xile_chamber_nomination n WHERE n.contest_id=NEW.contest_id
   AND n.lane='party-list' AND n.slate_id=NEW.slate_id
   AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_seal_guard BEFORE INSERT ON xile_chamber_ballot_seal
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_cannot_seal')
 WHERE EXISTS(SELECT 1 FROM xile_chamber_ballot_seal WHERE contest_id=NEW.contest_id)
  OR NOT EXISTS(SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
   CROSS JOIN xile_world_now w WHERE c.contest_id=NEW.contest_id AND NEW.sealed_world_ms=w.world_ms
    AND c.nomination_closes_ms<=w.world_ms AND w.world_ms<c.polls_open_ms
    AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id)
    AND b.independent_choices=(SELECT count(*) FROM xile_chamber_ballot_independent WHERE contest_id=c.contest_id)
    AND b.party_choices=(SELECT count(*) FROM xile_chamber_ballot_party WHERE contest_id=c.contest_id)
    AND NOT EXISTS(SELECT 1 FROM xile_chamber_ballot_independent i JOIN xile_chamber_nomination_end e USING(nomination_id)
                    WHERE i.contest_id=c.contest_id)
    AND NOT EXISTS(SELECT 1 FROM xile_chamber_ballot_party p WHERE p.contest_id=c.contest_id AND NOT EXISTS(
      SELECT 1 FROM xile_chamber_nomination n WHERE n.contest_id=c.contest_id AND n.lane='party-list' AND n.slate_id=p.slate_id
       AND NOT EXISTS(SELECT 1 FROM xile_chamber_nomination_end e WHERE e.nomination_id=n.nomination_id))));
END;

-- The repository must submit the checked roll basis and legal choice IDs here.
-- A failure anywhere rolls back both inserts. No raw ballot writer is exposed.
CREATE VIEW IF NOT EXISTS xile_chamber_ballot_cast AS
 SELECT NULL AS contest_id,NULL AS cid,NULL AS source,NULL AS request_id,NULL AS actor_tag,NULL AS request_tag,
  NULL AS checked_root,NULL AS checked_roster_revision,NULL AS checked_directory_revision,NULL AS checked_ballot_format,
  NULL AS independent_nomination_id,NULL AS party_slate_id WHERE 0;
CREATE TRIGGER IF NOT EXISTS xile_chamber_cast_pair INSTEAD OF INSERT ON xile_chamber_ballot_cast
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_stale_or_closed') WHERE NOT EXISTS(
  SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
  JOIN xile_chamber_ballot_seal q USING(contest_id) CROSS JOIN xile_world_now w
  WHERE c.contest_id=NEW.contest_id AND c.polls_open_ms<=w.world_ms AND w.world_ms<c.polls_close_ms
    AND b.roster_revision=NEW.checked_roster_revision AND b.directory_revision=NEW.checked_directory_revision
    AND b.ballot_format=NEW.checked_ballot_format
    AND ((NEW.source='player' AND b.player_root=NEW.checked_root AND b.player_registered>0)
      OR (NEW.source='npc' AND b.npc_root=NEW.checked_root AND b.npc_registered>0))
    AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id));
 SELECT RAISE(ABORT,'xile_chamber_ballot_duplicate') WHERE EXISTS(
   SELECT 1 FROM xile_chamber_ballot_receipt WHERE contest_id=NEW.contest_id AND cid=NEW.cid);
 INSERT INTO xile_chamber_ballot_receipt(contest_id,cid,source,request_id,actor_tag,request_tag)
  VALUES(NEW.contest_id,NEW.cid,NEW.source,NEW.request_id,NEW.actor_tag,NEW.request_tag);
 INSERT INTO xile_chamber_anonymous_ballot(contest_id,ballot_nonce,source,independent_nomination_id,party_slate_id)
  VALUES(NEW.contest_id,lower(hex(randomblob(16))),NEW.source,NEW.independent_nomination_id,NEW.party_slate_id);
 UPDATE xile_world_floor
  SET server_ms=(SELECT server_ms FROM xile_world_now),day_index=(SELECT day_index FROM xile_world_now)
  WHERE singleton=1 AND server_ms<(SELECT server_ms FROM xile_world_now);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_receipt_no_replace BEFORE INSERT ON xile_chamber_ballot_receipt
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_duplicate') WHERE EXISTS(
   SELECT 1 FROM xile_chamber_ballot_receipt WHERE contest_id=NEW.contest_id AND cid=NEW.cid);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_choice_guard BEFORE INSERT ON xile_chamber_anonymous_ballot
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_invalid_choice')
 WHERE EXISTS(SELECT 1 FROM xile_chamber_anonymous_ballot WHERE contest_id=NEW.contest_id AND ballot_nonce=NEW.ballot_nonce)
  OR NOT EXISTS(SELECT 1 FROM xile_chamber_ballot_basis b WHERE b.contest_id=NEW.contest_id
    AND ((NEW.independent_nomination_id IS NOT NULL) OR (NEW.party_slate_id IS NOT NULL))
    AND (b.ballot_format='dual-lane-v1' OR NEW.independent_nomination_id IS NULL OR NEW.party_slate_id IS NULL)
    AND (NEW.independent_nomination_id IS NULL OR EXISTS(
      SELECT 1 FROM xile_chamber_ballot_independent WHERE contest_id=b.contest_id AND nomination_id=NEW.independent_nomination_id))
    AND (NEW.party_slate_id IS NULL OR EXISTS(
      SELECT 1 FROM xile_chamber_ballot_party WHERE contest_id=b.contest_id AND slate_id=NEW.party_slate_id)));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_basis_no_update BEFORE UPDATE ON xile_chamber_ballot_basis
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_basis_no_delete BEFORE DELETE ON xile_chamber_ballot_basis
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_independent_no_update BEFORE UPDATE ON xile_chamber_ballot_independent
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_independent_no_delete BEFORE DELETE ON xile_chamber_ballot_independent
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_party_no_update BEFORE UPDATE ON xile_chamber_ballot_party
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_party_no_delete BEFORE DELETE ON xile_chamber_ballot_party
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_seal_no_update BEFORE UPDATE ON xile_chamber_ballot_seal
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_seal_no_delete BEFORE DELETE ON xile_chamber_ballot_seal
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_receipt_no_update BEFORE UPDATE ON xile_chamber_ballot_receipt
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_receipt_no_delete BEFORE DELETE ON xile_chamber_ballot_receipt
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_anonymous_no_update BEFORE UPDATE ON xile_chamber_anonymous_ballot
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_ballot_anonymous_no_delete BEFORE DELETE ON xile_chamber_anonymous_ballot
BEGIN SELECT RAISE(ABORT,'xile_chamber_ballot_immutable'); END;
