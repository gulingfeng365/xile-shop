-- OFFLINE FIXTURE ONLY. Never apply to any account, world or elections database.
-- Requires isolated copy of M44 xile_world_now. No grants inferred from names.
CREATE TABLE cc_district(
 district INTEGER PRIMARY KEY CHECK(district BETWEEN 0 AND 7), city INTEGER NOT NULL CHECK(city=district/2),
 province INTEGER NOT NULL CHECK(province=city/2)
) STRICT;
CREATE TABLE cc_charter(
 key INTEGER PRIMARY KEY CHECK(key=1), frozen INTEGER NOT NULL, opens INTEGER NOT NULL, closes INTEGER NOT NULL,
 seed TEXT NOT NULL, source TEXT NOT NULL, sealed INTEGER NOT NULL DEFAULT 0 CHECK(sealed IN (0,1)),
 CHECK(frozen<opens AND opens<closes)
) STRICT;
CREATE TABLE cc_scope(
 scope TEXT PRIMARY KEY, tier INTEGER NOT NULL, region INTEGER NOT NULL, seats INTEGER NOT NULL, indie INTEGER NOT NULL,
 UNIQUE(tier,region), CHECK((tier=0 AND region=0 AND seats=500 AND indie=150) OR
 (tier=1 AND region BETWEEN 0 AND 1 AND seats=250 AND indie=100) OR
 (tier=2 AND region BETWEEN 0 AND 3 AND seats=150 AND indie=50) OR
 (tier=3 AND region BETWEEN 0 AND 7 AND seats=50 AND indie=20))
) STRICT;
CREATE TABLE cc_people(
 cid TEXT PRIMARY KEY, principal TEXT NOT NULL UNIQUE,
 channel TEXT NOT NULL CHECK(channel IN ('npc','player_fixture')),
 birth INTEGER NOT NULL, alive INTEGER NOT NULL CHECK(alive IN(0,1)), tier TEXT NOT NULL CHECK(tier IN ('interactive','life','political','background','player')),
 district INTEGER NOT NULL REFERENCES cc_district(district), rights INTEGER NOT NULL CHECK(rights BETWEEN 0 AND 15),
 station INTEGER NOT NULL CHECK(station/16=district AND station>=0),
 CHECK((channel='player_fixture')=(tier='player'))
) STRICT;
CREATE TABLE cc_roll(
 scope TEXT NOT NULL REFERENCES cc_scope(scope), cid TEXT NOT NULL REFERENCES cc_people(cid), PRIMARY KEY(scope,cid)
) STRICT, WITHOUT ROWID;
CREATE TABLE cc_lists(
 cid TEXT PRIMARY KEY, scope TEXT NOT NULL, slate INTEGER NOT NULL CHECK(slate BETWEEN -1 AND 3),
 rank INTEGER NOT NULL CHECK(rank>0), UNIQUE(scope,slate,rank), FOREIGN KEY(scope,cid) REFERENCES cc_roll(scope,cid)
) STRICT;
CREATE TABLE cc_incumbent(cid TEXT PRIMARY KEY REFERENCES cc_people(cid),scope TEXT NOT NULL REFERENCES cc_scope(scope)) STRICT;
CREATE TABLE cc_receipt(
 scope TEXT NOT NULL,cid TEXT NOT NULL, request TEXT NOT NULL,
 PRIMARY KEY(scope,cid), UNIQUE(cid,request), FOREIGN KEY(scope,cid) REFERENCES cc_roll(scope,cid)
) STRICT, WITHOUT ROWID;
-- No voter identifier, timestamp or request ID is copied into the ballot box.
CREATE TABLE cc_box(
 urn BLOB PRIMARY KEY, scope TEXT NOT NULL REFERENCES cc_scope(scope), channel TEXT NOT NULL CHECK(channel IN('npc','player_fixture')),
 party INTEGER CHECK(party BETWEEN 0 AND 3), independent TEXT REFERENCES cc_lists(cid)
) STRICT, WITHOUT ROWID;
CREATE INDEX cc_count ON cc_box(scope,channel,party,independent);
CREATE VIEW cc_request AS SELECT NULL AS principal,NULL AS cid,NULL AS scope,NULL AS request,NULL AS party,NULL AS independent WHERE 0;
CREATE TRIGGER cc_admit BEFORE INSERT ON cc_roll BEGIN
 SELECT CASE WHEN NOT EXISTS (
 SELECT 1 FROM cc_charter x CROSS JOIN xile_world_now t JOIN cc_people p ON p.cid=NEW.cid
 JOIN cc_district d ON d.district=p.district JOIN cc_scope s ON s.scope=NEW.scope
 WHERE x.sealed=0 AND x.frozen=t.world_ms AND p.alive=1 AND p.tier<>'background'
 AND date(p.birth/1000.0,'unixepoch','+8 hours','+18 years')<=date(x.frozen/1000.0,'unixepoch','+8 hours')
 AND (p.rights & (1<<s.tier))!=0
 AND s.region=CASE s.tier WHEN 0 THEN 0 WHEN 1 THEN d.province WHEN 2 THEN d.city WHEN 3 THEN d.district END
 ) THEN RAISE(ABORT,'not eligible') END;
END;
CREATE TRIGGER cc_nominate BEFORE INSERT ON cc_lists BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cc_incumbent WHERE cid=NEW.cid)
  OR NOT EXISTS(SELECT 1 FROM cc_roll WHERE scope=NEW.scope AND cid=NEW.cid)
  THEN RAISE(ABORT,'candidate not eligible') END;
END;
CREATE TRIGGER cc_no_dual BEFORE INSERT ON cc_incumbent WHEN EXISTS(SELECT 1 FROM cc_lists WHERE cid=NEW.cid)
BEGIN SELECT RAISE(ABORT,'conflicting office'); END;
CREATE TRIGGER cc_seal BEFORE UPDATE ON cc_charter BEGIN
 SELECT CASE WHEN OLD.sealed<>0 OR NEW.sealed<>1 OR NEW.frozen<>OLD.frozen OR NEW.opens<>OLD.opens OR NEW.closes<>OLD.closes OR NEW.seed<>OLD.seed OR NEW.source<>OLD.source
   OR NEW.frozen<>(SELECT world_ms FROM xile_world_now) OR (SELECT COUNT(*) FROM cc_scope)<>15
   THEN RAISE(ABORT,'constitution frozen') END;
END;
CREATE TRIGGER cc_cast INSTEAD OF INSERT ON cc_request BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM cc_charter c CROSS JOIN xile_world_now w
   JOIN cc_people p ON p.cid=NEW.cid JOIN cc_roll r ON r.cid=p.cid AND r.scope=NEW.scope
  WHERE p.principal=NEW.principal AND c.sealed=1 AND c.opens<=w.world_ms AND w.world_ms<c.closes
 ) THEN RAISE(ABORT,'clock or franchise') END;
 SELECT CASE WHEN NEW.independent IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM cc_lists WHERE scope=NEW.scope AND cid=NEW.independent AND slate=-1
 ) THEN RAISE(ABORT,'not an independent here') END;
 INSERT INTO cc_receipt VALUES(NEW.scope,NEW.cid,NEW.request);
 INSERT INTO cc_box SELECT randomblob(16),NEW.scope,channel,NEW.party,NEW.independent FROM cc_people WHERE cid=NEW.cid;
END;
-- Different experiments cannot create two seats for one person in one scenario.
CREATE TABLE cc_award(
 scenario TEXT NOT NULL, scope TEXT NOT NULL REFERENCES cc_scope(scope), cid TEXT NOT NULL REFERENCES cc_lists(cid), 
 lane INTEGER NOT NULL CHECK(lane IN(0,1)), seat_no INTEGER NOT NULL CHECK(seat_no>0),
 PRIMARY KEY(scenario,cid), UNIQUE(scenario,scope,lane,seat_no)
) STRICT;
CREATE TRIGGER cc_certify BEFORE INSERT ON cc_award BEGIN
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM cc_lists n JOIN cc_scope s ON s.scope=n.scope CROSS JOIN cc_charter c CROSS JOIN xile_world_now w
  WHERE c.sealed=1 AND w.world_ms>=c.closes AND n.scope=NEW.scope AND n.cid=NEW.cid AND (n.slate=-1)=NEW.lane
   AND NEW.seat_no<=CASE NEW.lane WHEN 1 THEN s.indie ELSE s.seats-s.indie END
   AND NOT EXISTS(SELECT 1 FROM cc_incumbent h WHERE h.cid=n.cid)
 ) THEN RAISE(ABORT,'unauthorized office') END;
END;
CREATE TRIGGER cc_block_district_INSERT BEFORE INSERT ON cc_district WHEN (SELECT sealed FROM cc_charter)=1 BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_district_UPDATE BEFORE UPDATE ON cc_district BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_district_DELETE BEFORE DELETE ON cc_district BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_scope_INSERT BEFORE INSERT ON cc_scope WHEN (SELECT sealed FROM cc_charter)=1 BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_scope_UPDATE BEFORE UPDATE ON cc_scope BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_scope_DELETE BEFORE DELETE ON cc_scope BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_people_INSERT BEFORE INSERT ON cc_people WHEN (SELECT sealed FROM cc_charter)=1 BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_people_UPDATE BEFORE UPDATE ON cc_people BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_people_DELETE BEFORE DELETE ON cc_people BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_roll_INSERT BEFORE INSERT ON cc_roll WHEN (SELECT sealed FROM cc_charter)=1 BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_roll_UPDATE BEFORE UPDATE ON cc_roll BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_roll_DELETE BEFORE DELETE ON cc_roll BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_lists_INSERT BEFORE INSERT ON cc_lists WHEN (SELECT sealed FROM cc_charter)=1 BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_lists_UPDATE BEFORE UPDATE ON cc_lists BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_lists_DELETE BEFORE DELETE ON cc_lists BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_incumbent_INSERT BEFORE INSERT ON cc_incumbent WHEN (SELECT sealed FROM cc_charter)=1 BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_incumbent_UPDATE BEFORE UPDATE ON cc_incumbent BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_incumbent_DELETE BEFORE DELETE ON cc_incumbent BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_receipt_UPDATE BEFORE UPDATE ON cc_receipt BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_receipt_DELETE BEFORE DELETE ON cc_receipt BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_box_UPDATE BEFORE UPDATE ON cc_box BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_box_DELETE BEFORE DELETE ON cc_box BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_award_UPDATE BEFORE UPDATE ON cc_award BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_award_DELETE BEFORE DELETE ON cc_award BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
CREATE TRIGGER cc_block_charter_DELETE BEFORE DELETE ON cc_charter BEGIN SELECT RAISE(ABORT,'immutable ledger'); END;
