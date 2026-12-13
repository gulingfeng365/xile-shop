-- Additive XILE_WORLD_DB only. Reads xile_jobs_events and xile_world_now.
CREATE TABLE IF NOT EXISTS xile_aid_actions (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 destination TEXT NOT NULL CHECK(destination IN ('bus','sq','nw','dh')),
 operation TEXT NOT NULL CHECK(operation IN ('pledge','review','pause','resume')),
 epoch INTEGER NOT NULL CHECK(epoch>=0),
 card TEXT,
 elapsed INTEGER,
 waiting INTEGER,
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 server_ms INTEGER NOT NULL CHECK(server_ms BETWEEN 0 AND 253402271999999),
 PRIMARY KEY(actor,receipt),
 CHECK((operation IN ('pause','resume') AND card IS NULL AND epoch>0)
   OR (operation IN ('pledge','review') AND card IS NOT NULL AND length(card) BETWEEN 7 AND 40)),
 CHECK((operation='review' AND elapsed IS NOT NULL AND waiting IS NOT NULL
       AND elapsed BETWEEN 1 AND 1440 AND waiting BETWEEN 0 AND elapsed)
    OR (operation<>'review' AND elapsed IS NULL AND waiting IS NULL))
) STRICT, WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS xile_aid_once ON xile_aid_actions(card,operation) WHERE card IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS xile_aid_gate ON xile_aid_actions(destination,epoch DESC) WHERE card IS NULL;
CREATE INDEX IF NOT EXISTS xile_aid_rate ON xile_aid_actions(actor,server_ms DESC);
