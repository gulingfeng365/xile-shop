-- XILE_WORLD_DB. Requires the M47 diary first. No public or external mail.
CREATE TABLE IF NOT EXISTS xile_nmail_consent (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 revision INTEGER NOT NULL CHECK(revision>0),
 key TEXT NOT NULL CHECK(length(key)=64),
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 since INTEGER NOT NULL CHECK(since>=0),
 server_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,revision),
 UNIQUE(actor,key)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_nmail_churn ON xile_nmail_consent(actor,server_ms DESC);
CREATE TABLE IF NOT EXISTS xile_nmail_letters (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 letter TEXT NOT NULL CHECK(length(letter)=36),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 revision INTEGER NOT NULL,
 uid TEXT NOT NULL CHECK(uid GLOB 'NPC-[0-9][0-9][0-9]' AND uid BETWEEN 'NPC-001' AND 'NPC-150'),
 eligible INTEGER NOT NULL,
 delivered INTEGER NOT NULL CHECK(delivered>=eligible),
 seen INTEGER CHECK(seen>=delivered),
 edition INTEGER NOT NULL DEFAULT 1 CHECK(edition=1),
 PRIMARY KEY(actor,letter),
 UNIQUE(actor,receipt),
 FOREIGN KEY(actor,revision) REFERENCES xile_nmail_consent(actor,revision),
 FOREIGN KEY(actor,receipt) REFERENCES xile_diary_events(actor,receipt)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_nmail_inbox ON xile_nmail_letters(actor,delivered DESC);
CREATE INDEX IF NOT EXISTS xile_nmail_person ON xile_nmail_letters(actor,uid,delivered DESC);
CREATE UNIQUE INDEX IF NOT EXISTS xile_nmail_unread ON xile_nmail_letters(actor) WHERE seen IS NULL;
