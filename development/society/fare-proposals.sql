-- The game company's appointment/charter service, not this public-facing
-- interface, grants or revokes a fare mandate to a current executive.
CREATE TABLE transit_fare_mandates (
 firm_id TEXT NOT NULL, uid TEXT NOT NULL,
 may_propose INTEGER NOT NULL CHECK(may_propose IN (0,1)),
 may_approve INTEGER NOT NULL CHECK(may_approve IN (0,1)),
 PRIMARY KEY(firm_id,uid)
) STRICT;
CREATE TABLE transit_fare_proposals (
 id TEXT PRIMARY KEY, line_id TEXT NOT NULL REFERENCES transit_fare_lines(id),
 operator_firm_id TEXT NOT NULL, fare_coins INTEGER NOT NULL CHECK(fare_coins>=0),
 base_revision INTEGER NOT NULL CHECK(base_revision>=0), effective_world_ms INTEGER NOT NULL,
 submitted_by TEXT NOT NULL, submitted_at TEXT NOT NULL, reason TEXT NOT NULL,
 submitted_at_world_ms INTEGER NOT NULL, CHECK(effective_world_ms>=submitted_at_world_ms)
) STRICT;
CREATE TABLE transit_fare_decisions (
 proposal_id TEXT PRIMARY KEY REFERENCES transit_fare_proposals(id),
 verdict TEXT NOT NULL CHECK(verdict IN ('approve','reject')),
 reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL, reason TEXT NOT NULL,
 reviewed_at_world_ms INTEGER NOT NULL
) STRICT;
CREATE TRIGGER transit_fare_proposals_keep_update BEFORE UPDATE ON transit_fare_proposals
BEGIN SELECT RAISE(ABORT,'Fare proposal history is immutable'); END;
CREATE TRIGGER transit_fare_proposals_keep_delete BEFORE DELETE ON transit_fare_proposals
BEGIN SELECT RAISE(ABORT,'Fare proposal history is immutable'); END;
CREATE TRIGGER transit_fare_decisions_keep_update BEFORE UPDATE ON transit_fare_decisions
BEGIN SELECT RAISE(ABORT,'Fare decision history is immutable'); END;
CREATE TRIGGER transit_fare_decisions_keep_delete BEFORE DELETE ON transit_fare_decisions
BEGIN SELECT RAISE(ABORT,'Fare decision history is immutable'); END;
CREATE TRIGGER transit_fare_apply_decision AFTER INSERT ON transit_fare_decisions
WHEN NEW.verdict='approve'
BEGIN
 INSERT INTO transit_fare_revisions
 (line_id,revision,fare_coins,effective_world_ms,changed_by,changed_as,recorded_at)
 SELECT line_id,base_revision+1,fare_coins,MAX(effective_world_ms,NEW.reviewed_at_world_ms),NEW.reviewed_by,
 'company-approved',NEW.reviewed_at FROM transit_fare_proposals WHERE id=NEW.proposal_id;
END;
