-- Dedicated single-role simulation D1 only; default off, no formal migration.
-- Active control is a durable, versioned intent, never a client position.
CREATE TABLE isolated_simulation_intent (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 domain TEXT NOT NULL, uid TEXT NOT NULL REFERENCES users(id), cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0), epoch TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>=0), run_id TEXT NOT NULL UNIQUE,
 session_hash TEXT NOT NULL CHECK(length(session_hash)=64),
 command_revision INTEGER NOT NULL CHECK(command_revision>0),
 action TEXT NOT NULL CHECK(action IN ('steer','hold','help','disconnect')),
 direction TEXT NOT NULL CHECK(direction IN ('north','south','east','west','none')),
 foot_seq INTEGER NOT NULL CHECK(foot_seq>=0),
 opened_ms INTEGER NOT NULL, issued_ms INTEGER NOT NULL,
 expires_ms INTEGER NOT NULL,
 writer_id TEXT, writer_until_ms INTEGER,
 CHECK((writer_id IS NULL AND writer_until_ms IS NULL) OR (writer_id IS NOT NULL AND writer_until_ms IS NOT NULL AND writer_until_ms<=expires_ms)),
 CHECK(issued_ms>=opened_ms AND expires_ms>opened_ms AND expires_ms-opened_ms<=300000),
 CHECK((action='steer' AND direction<>'none') OR (action<>'steer' AND direction='none'))
) STRICT;
