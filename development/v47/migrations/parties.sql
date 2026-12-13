-- M47 · voluntary game associations. No user table, money, public office or state election.
CREATE TABLE IF NOT EXISTS xile_pa_groups(
 club TEXT PRIMARY KEY,
 label INTEGER NOT NULL CHECK(label BETWEEN 0 AND 95),
 founded INTEGER NOT NULL,
 initial_policy INTEGER NOT NULL CHECK(initial_policy BETWEEN 0 AND 26),
 archived INTEGER,
 current_motion TEXT
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_pa_label ON xile_pa_groups(label) WHERE archived IS NULL;
CREATE TABLE IF NOT EXISTS xile_pa_members(
 actor TEXT PRIMARY KEY, club TEXT NOT NULL REFERENCES xile_pa_groups(club),
 joined INTEGER NOT NULL UNIQUE,
 ticket TEXT NOT NULL UNIQUE
) STRICT;
CREATE INDEX IF NOT EXISTS xile_pa_seniority ON xile_pa_members(club,joined);
CREATE TABLE IF NOT EXISTS xile_pa_motions(
 motion TEXT PRIMARY KEY,
 club TEXT NOT NULL REFERENCES xile_pa_groups(club),
 seq INTEGER NOT NULL UNIQUE,
 base INTEGER NOT NULL CHECK(base BETWEEN 0 AND 26),
 policy INTEGER NOT NULL CHECK(policy BETWEEN 0 AND 26 AND policy<>base),
 opened INTEGER NOT NULL,
 closes INTEGER NOT NULL CHECK(closes=opened+86400000),
 eligible INTEGER NOT NULL CHECK(eligible BETWEEN 2 AND 64),
 approvals INTEGER NOT NULL DEFAULT 0 CHECK(approvals>=0),
 objections INTEGER NOT NULL DEFAULT 0 CHECK(objections>=0),
 CHECK(approvals+objections<=eligible)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_pa_past ON xile_pa_motions(club,seq DESC);
CREATE TABLE IF NOT EXISTS xile_pa_actions(
 seq INTEGER PRIMARY KEY,
 actor TEXT NOT NULL,
 nonce TEXT NOT NULL,
 intent TEXT NOT NULL,
 op TEXT NOT NULL CHECK(op IN ('found','join','leave','propose','vote')),
 club TEXT NOT NULL,
 world INTEGER NOT NULL,
 realtime INTEGER NOT NULL,
 day INTEGER NOT NULL,
 label INTEGER, policy INTEGER, base INTEGER, motion TEXT, eligible INTEGER, choice INTEGER, ticket TEXT,
 CHECK(op<>'vote' OR (motion IS NOT NULL AND choice IS NOT NULL AND choice IN (0,1))),
 UNIQUE(actor,nonce)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_pa_unique_vote ON xile_pa_actions(actor,motion) WHERE op='vote';
CREATE INDEX IF NOT EXISTS xile_pa_rate ON xile_pa_actions(actor,realtime DESC);
CREATE UNIQUE INDEX IF NOT EXISTS xile_pa_found_day ON xile_pa_actions(actor,day) WHERE op='found';
CREATE TRIGGER IF NOT EXISTS xile_pa_apply
AFTER INSERT ON xile_pa_actions
BEGIN
 INSERT INTO xile_pa_groups(club,label,founded,initial_policy)
   SELECT NEW.club,NEW.label,NEW.world,NEW.policy WHERE NEW.op='found';
 INSERT INTO xile_pa_members(actor,club,joined,ticket)
   SELECT NEW.actor,NEW.club,NEW.seq,NEW.ticket WHERE NEW.op IN ('join','found');
 DELETE FROM xile_pa_members WHERE NEW.op='leave' AND club=NEW.club AND actor=NEW.actor AND ticket=NEW.ticket;
 UPDATE xile_pa_groups SET archived=NEW.world
   WHERE NEW.op='leave' AND club=NEW.club AND NOT EXISTS(SELECT 1 FROM xile_pa_members WHERE club=NEW.club);
 INSERT INTO xile_pa_motions(motion,club,seq,base,policy,opened,closes,eligible)
   SELECT NEW.motion,NEW.club,NEW.seq,NEW.base,NEW.policy,NEW.world,NEW.world+86400000,NEW.eligible WHERE NEW.op='propose';
 UPDATE xile_pa_groups SET current_motion=NEW.motion WHERE NEW.op='propose' AND club=NEW.club;
 UPDATE xile_pa_motions SET approvals=approvals+NEW.choice,objections=objections+1-NEW.choice
   WHERE NEW.op='vote' AND club=NEW.club AND motion=NEW.motion;
END;
