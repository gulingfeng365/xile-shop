-- XILE_WORLD_DB • library v1. Requires xile_world_now. Safe to re-run.
-- Receipts retain the proof, never the text of a reader's notes.
CREATE TABLE IF NOT EXISTS xile_library_receipts (
  member TEXT NOT NULL CHECK(length(member)=64),
  request_key TEXT NOT NULL CHECK(length(request_key)=64),
  verifier TEXT NOT NULL CHECK(length(verifier)=64),
  operation_token TEXT NOT NULL CHECK(length(operation_token)=36),
  book TEXT NOT NULL CHECK(book IN ('rain','lamp','ferry')),
  action TEXT NOT NULL CHECK(action IN ('borrow','return','mark','erase')),
  world_ms INTEGER NOT NULL CHECK(typeof(world_ms)='integer' AND world_ms BETWEEN 0 AND 253402271999999),
  server_ms INTEGER NOT NULL CHECK(typeof(server_ms)='integer' AND server_ms BETWEEN 0 AND 253402271999999),
  PRIMARY KEY(member,request_key)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_library_frequency ON xile_library_receipts(member,server_ms DESC);
CREATE TABLE IF NOT EXISTS xile_library_loans (
  member TEXT NOT NULL CHECK(length(member)=64),
  book TEXT NOT NULL CHECK(book IN ('rain','lamp','ferry')),
  borrowed_ms INTEGER NOT NULL CHECK(typeof(borrowed_ms)='integer' AND borrowed_ms BETWEEN 0 AND 253401062399999),
  ends_ms INTEGER NOT NULL CHECK(typeof(ends_ms)='integer' AND ends_ms BETWEEN borrowed_ms AND borrowed_ms+1209600000),
  returned INTEGER NOT NULL CHECK(returned IN (0,1)),
  revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision>0),
  PRIMARY KEY(member,book)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_library_available ON xile_library_loans(book,ends_ms);
CREATE TABLE IF NOT EXISTS xile_library_marks (
  member TEXT NOT NULL CHECK(length(member)=64),
  book TEXT NOT NULL CHECK(book IN ('rain','lamp','ferry')),
  page INTEGER NOT NULL CHECK(typeof(page)='integer' AND page BETWEEN 0 AND 4),
  note TEXT NOT NULL CHECK(length(note)<=500 AND (page>0 OR note='')),
  updated_ms INTEGER NOT NULL CHECK(typeof(updated_ms)='integer' AND updated_ms BETWEEN 0 AND 253402271999999),
  revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision>0),
  PRIMARY KEY(member,book)
) WITHOUT ROWID;
