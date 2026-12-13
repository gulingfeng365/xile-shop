CREATE TABLE IF NOT EXISTS xile_mus47 (
  serial INTEGER PRIMARY KEY,
  post TEXT NOT NULL UNIQUE CHECK(length(post)=36),
  event TEXT NOT NULL CHECK(length(event)=36),
  mark TEXT NOT NULL CHECK(mark IN ('brief','guide','local')),
  kind TEXT NOT NULL CHECK(kind IN ('park-walk','book-club','photo-meet')),
  starts INTEGER NOT NULL,
  ends INTEGER NOT NULL CHECK(ends=starts+7200000),
  published INTEGER NOT NULL,
  frozen INTEGER NOT NULL CHECK(frozen>=published),
  edition INTEGER NOT NULL CHECK(edition=1),
  phase TEXT NOT NULL CHECK(phase IN ('plan','open','past')),
  nonce TEXT NOT NULL UNIQUE CHECK(length(nonce)=64),
  proof TEXT NOT NULL CHECK(length(proof)=64)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_mus47_year ON xile_mus47(frozen DESC,serial DESC);
