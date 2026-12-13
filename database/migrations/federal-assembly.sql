CREATE TABLE IF NOT EXISTS assembly_proposals(
 id TEXT PRIMARY KEY CHECK(id IN ('essentials-relief','archive-bulletin')),
 stage TEXT NOT NULL DEFAULT 'open' CHECK(stage IN ('open','closed','enacted')),
 opened_at TEXT NOT NULL,closes_at TEXT NOT NULL,closed_at TEXT,enacted_at TEXT,ends_at TEXT,
 yes INTEGER NOT NULL DEFAULT 0,no INTEGER NOT NULL DEFAULT 0,abstain INTEGER NOT NULL DEFAULT 0,
 CHECK(closes_at>opened_at)
);
CREATE TABLE IF NOT EXISTS assembly_ballots(
 proposal_id TEXT NOT NULL REFERENCES assembly_proposals(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 choice TEXT NOT NULL CHECK(choice IN ('yes','no','abstain')),
 created_at TEXT NOT NULL,
 PRIMARY KEY(proposal_id,user_id)
);
CREATE INDEX IF NOT EXISTS assembly_ballots_counts ON assembly_ballots(proposal_id,choice);
CREATE TABLE IF NOT EXISTS assembly_events(
 id TEXT PRIMARY KEY,proposal_id TEXT NOT NULL REFERENCES assembly_proposals(id),
 officer_uid TEXT NOT NULL REFERENCES users(id),
 action TEXT NOT NULL CHECK(action IN ('close','enact')),created_at TEXT NOT NULL,
 UNIQUE(proposal_id,action)
);
INSERT INTO assembly_proposals(id,opened_at,closes_at)
SELECT 'essentials-relief',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now','+2 days')
WHERE 1 ON CONFLICT(id) DO NOTHING;
INSERT INTO assembly_proposals(id,opened_at,closes_at)
SELECT 'archive-bulletin',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now','+2 days')
WHERE 1 ON CONFLICT(id) DO NOTHING;
