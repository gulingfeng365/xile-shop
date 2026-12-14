
-- National chamber extension. Apply to WORLD D1 after the existing chamber schema,
-- signed release pins, and unique principal index. Never run this on referendum D1.
CREATE TABLE IF NOT EXISTS xile_chamber_national_party (
 party_id TEXT PRIMARY KEY, display_name TEXT NOT NULL UNIQUE,
 CHECK((party_id='democratic-alliance' AND display_name='民主联盟党')
 OR (party_id='social-democratic' AND display_name='社会民主党')
 OR (party_id='conservative' AND display_name='保守党'))
) STRICT, WITHOUT ROWID;
INSERT INTO xile_chamber_national_party(party_id,display_name) VALUES
 ('democratic-alliance','民主联盟党'),('social-democratic','社会民主党'),('conservative','保守党')
 ON CONFLICT(party_id) DO NOTHING;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_party_nochange BEFORE UPDATE ON xile_chamber_national_party
BEGIN SELECT RAISE(ABORT,'national_party_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_party_nodel BEFORE DELETE ON xile_chamber_national_party
BEGIN SELECT RAISE(ABORT,'national_party_immutable'); END;

CREATE TABLE IF NOT EXISTS xile_chamber_national_release (
 contest_id TEXT PRIMARY KEY REFERENCES xile_chamber_contest(contest_id),
 approved_proposal_root TEXT NOT NULL CHECK(length(approved_proposal_root)=64 AND approved_proposal_root NOT GLOB '*[^0-9a-f]*'),
 approved_world_ms INTEGER NOT NULL,
 poll_clock TEXT NOT NULL DEFAULT 'server' CHECK(poll_clock IN('server','game')),
 poll_open_ms INTEGER NOT NULL, poll_close_ms INTEGER NOT NULL CHECK(poll_close_ms>poll_open_ms)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_release_guard BEFORE INSERT ON xile_chamber_national_release
BEGIN
 SELECT RAISE(ABORT,'national_invalid_release') WHERE NOT EXISTS(
 SELECT 1 FROM xile_chamber_contest c CROSS JOIN xile_world_now w WHERE c.contest_id=NEW.contest_id
 AND c.tier='federal' AND c.rule_version='xile-civic-ballot-policy-2026-12-14'
 AND w.world_ms=NEW.approved_world_ms AND c.frozen_world_ms<=w.world_ms AND w.world_ms<c.nomination_opens_ms
 AND (CASE NEW.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)<NEW.poll_open_ms
 AND (NEW.poll_clock='server' OR (NEW.poll_open_ms=c.polls_open_ms AND NEW.poll_close_ms=c.polls_close_ms)));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_release_nochange BEFORE UPDATE ON xile_chamber_national_release
BEGIN SELECT RAISE(ABORT,'national_release_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_release_nodel BEFORE DELETE ON xile_chamber_national_release
BEGIN SELECT RAISE(ABORT,'national_release_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_party_nomination BEFORE INSERT ON xile_chamber_nomination
WHEN NEW.lane='party-list' AND EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id)
BEGIN
 SELECT RAISE(ABORT,'national_unknown_party')
 WHERE NOT EXISTS(SELECT 1 FROM xile_chamber_national_party WHERE party_id=NEW.slate_id);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_party_choice BEFORE INSERT ON xile_chamber_ballot_party
WHEN EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id)
BEGIN
 SELECT RAISE(ABORT,'national_unknown_party')
 WHERE NOT EXISTS(SELECT 1 FROM xile_chamber_national_party WHERE party_id=NEW.slate_id);
END;

CREATE TABLE IF NOT EXISTS xile_chamber_national_station (
 contest_id TEXT NOT NULL REFERENCES xile_chamber_national_release(contest_id),
 station_id TEXT NOT NULL CHECK(length(station_id) BETWEEN 1 AND 96),
 registered INTEGER NOT NULL CHECK(registered>=0 AND registered<=200000000),
 staffed_booths INTEGER NOT NULL CHECK(staffed_booths BETWEEN 1 AND 100000),
 service_ms INTEGER NOT NULL CHECK(service_ms BETWEEN 1000 AND 3600000),
 capacity_per_minute INTEGER GENERATED ALWAYS AS ((60000*staffed_booths+service_ms-1)/service_ms) STORED,
 -- Remote ballot box can be displayed only in combined totals, never on its own.
 publish_individually INTEGER NOT NULL CHECK(publish_individually IN(0,1)),
 PRIMARY KEY(contest_id,station_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_station_frozen BEFORE INSERT ON xile_chamber_national_station
WHEN EXISTS(SELECT 1 FROM xile_chamber_ballot_seal WHERE contest_id=NEW.contest_id)
BEGIN SELECT RAISE(ABORT,'national_station_roster_frozen'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_station_nochange BEFORE UPDATE ON xile_chamber_national_station
BEGIN SELECT RAISE(ABORT,'national_station_roster_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_station_nodel BEFORE DELETE ON xile_chamber_national_station
BEGIN SELECT RAISE(ABORT,'national_station_roster_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_station_seal_guard BEFORE INSERT ON xile_chamber_ballot_seal
WHEN EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id)
BEGIN
 SELECT RAISE(ABORT,'national_station_coverage')
 WHERE NOT EXISTS(SELECT 1 FROM xile_chamber_national_station p WHERE p.contest_id=NEW.contest_id AND p.publish_individually=1)
 OR (SELECT coalesce(sum(registered),0) FROM xile_chamber_national_station s WHERE s.contest_id=NEW.contest_id)
    <> (SELECT player_registered+npc_registered FROM xile_chamber_ballot_basis WHERE contest_id=NEW.contest_id);
END;

CREATE TABLE IF NOT EXISTS xile_chamber_national_station_minute (
 contest_id TEXT NOT NULL, station_id TEXT NOT NULL, world_minute INTEGER NOT NULL, ballots_received INTEGER NOT NULL CHECK(ballots_received>0),
 PRIMARY KEY(contest_id,station_id,world_minute),
 FOREIGN KEY(contest_id,station_id) REFERENCES xile_chamber_national_station(contest_id,station_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_national_station_total (
 contest_id TEXT NOT NULL, station_id TEXT NOT NULL, ballots_received INTEGER NOT NULL CHECK(ballots_received>0),
 PRIMARY KEY(contest_id,station_id),
 FOREIGN KEY(contest_id,station_id) REFERENCES xile_chamber_national_station(contest_id,station_id)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_chamber_national_station_ballot (
 contest_id TEXT NOT NULL, station_id TEXT NOT NULL, ballot_nonce TEXT NOT NULL,
 PRIMARY KEY(contest_id,ballot_nonce),
 FOREIGN KEY(contest_id,station_id) REFERENCES xile_chamber_national_station(contest_id,station_id),
 FOREIGN KEY(contest_id,ballot_nonce) REFERENCES xile_chamber_anonymous_ballot(contest_id,ballot_nonce)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_chamber_national_station_rows ON xile_chamber_national_station_ballot(contest_id,station_id,ballot_nonce);
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_station_ballot_nochange BEFORE UPDATE ON xile_chamber_national_station_ballot
BEGIN SELECT RAISE(ABORT,'national_station_ballot_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_station_ballot_nodel BEFORE DELETE ON xile_chamber_national_station_ballot
BEGIN SELECT RAISE(ABORT,'national_station_ballot_immutable'); END;

-- Only exists within one atomic INSTEAD OF trigger, never a persisted marker or
-- public join between the voter receipt and the anonymous station ballot.
CREATE TABLE IF NOT EXISTS xile_chamber_national_cast_scope (
 contest_id TEXT PRIMARY KEY, cid TEXT NOT NULL, ballot_nonce TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_receipt_gate BEFORE INSERT ON xile_chamber_ballot_receipt
WHEN EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id)
BEGIN
 SELECT RAISE(ABORT,'national_station_required') WHERE NOT EXISTS(
 SELECT 1 FROM xile_chamber_national_cast_scope x WHERE x.contest_id=NEW.contest_id AND x.cid=NEW.cid);
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_anonymous_gate BEFORE INSERT ON xile_chamber_anonymous_ballot
WHEN EXISTS(SELECT 1 FROM xile_chamber_national_release WHERE contest_id=NEW.contest_id)
BEGIN
 SELECT RAISE(ABORT,'national_station_required') WHERE NOT EXISTS(
 SELECT 1 FROM xile_chamber_national_cast_scope x WHERE x.contest_id=NEW.contest_id AND x.ballot_nonce=NEW.ballot_nonce);
END;
CREATE VIEW IF NOT EXISTS xile_chamber_national_station_cast AS
SELECT b.*,NULL checked_station_id,NULL nonce FROM xile_chamber_ballot_cast b WHERE 0;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_cast_pair INSTEAD OF INSERT ON xile_chamber_national_station_cast
BEGIN
 SELECT RAISE(ABORT,'xile_chamber_ballot_stale_or_closed') WHERE NOT EXISTS(
 SELECT 1 FROM xile_chamber_national_release n JOIN xile_chamber_contest c USING(contest_id)
 JOIN xile_chamber_ballot_basis b USING(contest_id) JOIN xile_chamber_ballot_seal q USING(contest_id)
 JOIN xile_chamber_national_station p USING(contest_id) CROSS JOIN xile_world_now w
 WHERE c.contest_id=NEW.contest_id AND p.station_id=NEW.checked_station_id
 AND n.poll_open_ms<=(CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)
 AND (CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)<n.poll_close_ms
 AND b.roster_revision=NEW.checked_roster_revision AND b.directory_revision=NEW.checked_directory_revision
 AND b.ballot_format='one-of-two-v1' AND b.ballot_format=NEW.checked_ballot_format
 AND ((NEW.source='player' AND b.player_root=NEW.checked_root AND b.player_registered>0)
  OR (NEW.source='npc' AND b.npc_root=NEW.checked_root AND b.npc_registered>0))
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop s WHERE s.contest_id=c.contest_id));
 SELECT RAISE(ABORT,'xile_chamber_ballot_duplicate') WHERE EXISTS(
 SELECT 1 FROM xile_chamber_ballot_receipt WHERE contest_id=NEW.contest_id AND cid=NEW.cid);
 SELECT RAISE(ABORT,'national_station_minute_full') WHERE 
 (SELECT coalesce(max(m.ballots_received),0) FROM xile_chamber_national_station_minute m JOIN xile_chamber_national_release n USING(contest_id) CROSS JOIN xile_world_now w
  WHERE m.contest_id=NEW.contest_id AND m.station_id=NEW.checked_station_id AND m.world_minute=((CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)-n.poll_open_ms)/60000)
 >= (SELECT capacity_per_minute FROM xile_chamber_national_station WHERE contest_id=NEW.contest_id AND station_id=NEW.checked_station_id);
 -- A voter cannot finish before a staffed booth can physically complete service.
 SELECT RAISE(ABORT,'national_station_service_pending') WHERE
 (SELECT coalesce(max(ballots_received),0) FROM xile_chamber_national_station_total WHERE contest_id=NEW.contest_id AND station_id=NEW.checked_station_id)
 >= (SELECT (((CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)-n.poll_open_ms)/s.service_ms)*s.staffed_booths
  FROM xile_chamber_national_station s JOIN xile_chamber_national_release n USING(contest_id) CROSS JOIN xile_world_now w
  WHERE s.contest_id=NEW.contest_id AND s.station_id=NEW.checked_station_id);
 SELECT RAISE(ABORT,'national_station_register_full') WHERE
 (SELECT coalesce(max(ballots_received),0) FROM xile_chamber_national_station_total WHERE contest_id=NEW.contest_id AND station_id=NEW.checked_station_id)
 >= (SELECT registered FROM xile_chamber_national_station WHERE contest_id=NEW.contest_id AND station_id=NEW.checked_station_id);
 INSERT INTO xile_chamber_national_cast_scope VALUES(NEW.contest_id,NEW.cid,NEW.nonce);
 INSERT INTO xile_chamber_ballot_receipt(contest_id,cid,source,request_id,actor_tag,request_tag)
 VALUES(NEW.contest_id,NEW.cid,NEW.source,NEW.request_id,NEW.actor_tag,NEW.request_tag);
 INSERT INTO xile_chamber_anonymous_ballot(contest_id,ballot_nonce,source,independent_nomination_id,party_slate_id)
 VALUES(NEW.contest_id,NEW.nonce,NEW.source,NEW.independent_nomination_id,NEW.party_slate_id);
 INSERT INTO xile_chamber_national_station_ballot VALUES(NEW.contest_id,NEW.checked_station_id,NEW.nonce);
 INSERT INTO xile_chamber_national_station_minute(contest_id,station_id,world_minute,ballots_received)
 SELECT NEW.contest_id,NEW.checked_station_id ,((CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END)-n.poll_open_ms)/60000,1
 FROM xile_chamber_national_release n CROSS JOIN xile_world_now w WHERE n.contest_id=NEW.contest_id
 ON CONFLICT(contest_id,station_id,world_minute) DO UPDATE SET ballots_received=ballots_received+1;
 INSERT INTO xile_chamber_national_station_total(contest_id,station_id,ballots_received) VALUES(NEW.contest_id,NEW.checked_station_id,1)
 ON CONFLICT(contest_id,station_id) DO UPDATE SET ballots_received=ballots_received+1;
 DELETE FROM xile_chamber_national_cast_scope WHERE contest_id=NEW.contest_id;
 UPDATE xile_world_floor SET server_ms=(SELECT server_ms FROM xile_world_now),day_index=(SELECT day_index FROM xile_world_now)
 WHERE singleton=1 AND server_ms<(SELECT server_ms FROM xile_world_now);
END;

CREATE TABLE IF NOT EXISTS xile_chamber_national_station_report (
 contest_id TEXT NOT NULL, station_id TEXT NOT NULL, ballots_received INTEGER NOT NULL CHECK(ballots_received>=0),
 choices_json TEXT NOT NULL CHECK(json_valid(choices_json) AND json_type(choices_json)='array'),
 reported_world_ms INTEGER NOT NULL, PRIMARY KEY(contest_id,station_id),
 FOREIGN KEY(contest_id,station_id) REFERENCES xile_chamber_national_station(contest_id,station_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_report_gate BEFORE INSERT ON xile_chamber_national_station_report
BEGIN
 SELECT RAISE(ABORT,'national_station_not_verified') WHERE NOT EXISTS(
 SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_national_station s USING(contest_id)
 JOIN xile_chamber_national_release n USING(contest_id) JOIN xile_chamber_ballot_seal b USING(contest_id) CROSS JOIN xile_world_now w
 WHERE c.contest_id=NEW.contest_id AND s.station_id=NEW.station_id AND NEW.reported_world_ms=w.world_ms
 AND n.poll_close_ms<=(CASE n.poll_clock WHEN 'server' THEN w.server_ms ELSE w.world_ms END) AND NEW.ballots_received<=s.registered
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop WHERE contest_id=c.contest_id))
 OR NEW.ballots_received<>(SELECT coalesce(max(j.ballots_received),0) FROM xile_chamber_national_station_total j
   WHERE j.contest_id=NEW.contest_id AND j.station_id=NEW.station_id)
 OR NEW.ballots_received<>(SELECT coalesce(sum(j.ballots_received),0) FROM xile_chamber_national_station_minute j 
   WHERE j.contest_id=NEW.contest_id AND j.station_id=NEW.station_id)
 OR NEW.ballots_received<>(SELECT count(*) FROM xile_chamber_national_station_ballot j 
   WHERE j.contest_id=NEW.contest_id AND j.station_id=NEW.station_id)
 OR NEW.ballots_received<>(SELECT coalesce(sum(json_extract(j.value,'$.votes')),0) FROM json_each(NEW.choices_json) j)
 OR NEW.choices_json<>(WITH entries AS (
  SELECT a.independent_nomination_id independent,a.party_slate_id party
  FROM xile_chamber_national_station_ballot j JOIN xile_chamber_anonymous_ballot a USING(contest_id,ballot_nonce)
  WHERE j.contest_id=NEW.contest_id AND j.station_id=NEW.station_id
 ), choices AS (
  SELECT 'independent' lane,independent id,count(*) votes FROM entries WHERE independent IS NOT NULL GROUP BY independent
  UNION ALL SELECT 'party',party,count(*) FROM entries WHERE party IS NOT NULL GROUP BY party
 ) SELECT json_group_array(json_object('lane',lane,'id',id,'votes',votes))
  FROM (SELECT lane,id,votes FROM choices ORDER BY lane,id));
END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_report_nochange BEFORE UPDATE ON xile_chamber_national_station_report
BEGIN SELECT RAISE(ABORT,'national_station_report_immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_chamber_national_report_nodel BEFORE DELETE ON xile_chamber_national_station_report
BEGIN SELECT RAISE(ABORT,'national_station_report_immutable'); END;
