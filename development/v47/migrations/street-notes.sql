-- Personal claims ledger in XILE_WORLD_DB. No copy of player identities or a newsroom byline.
CREATE TABLE IF NOT EXISTS xile_sn47_checks (
 actor TEXT NOT NULL CHECK(length(actor)=64),
 receipt TEXT NOT NULL CHECK(length(receipt)=64),
 proof TEXT NOT NULL CHECK(length(proof)=64),
 post TEXT NOT NULL CHECK(length(post)=36),
 npc TEXT NOT NULL CHECK(length(npc)=7),
 finding TEXT NOT NULL CHECK(finding IN ('present','relay','unknown','none')),
 calendar TEXT NOT NULL CHECK(calendar IN ('upcoming','running','elapsed','cancelled')),
 seen INTEGER,
 trace TEXT,
 activity TEXT,
 saved INTEGER NOT NULL,
 real_ms INTEGER NOT NULL,
 PRIMARY KEY(actor,receipt),
 UNIQUE(actor,post,npc,finding,calendar),
 CHECK((finding='present' AND trace IS NOT NULL AND seen IS NOT NULL AND activity IS NOT NULL AND seen<=saved)
   OR (finding<>'present' AND trace IS NULL AND seen IS NULL AND activity IS NULL))
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_sn47_recent ON xile_sn47_checks(actor,saved DESC,receipt);
CREATE INDEX IF NOT EXISTS xile_sn47_rate ON xile_sn47_checks(actor,real_ms DESC);
