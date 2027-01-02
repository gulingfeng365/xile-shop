-- Candidate migration only. Neither runtime nor read-only handler executes DDL.
-- Dedicated approved MODEL_LIFE_DB only; no official identity, wallet or world tables.
CREATE TABLE IF NOT EXISTS life_model_objects (
 namespace TEXT NOT NULL, object_key TEXT NOT NULL, digest TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>0), chunks INTEGER NOT NULL CHECK(chunks>0),
 etag TEXT NOT NULL, PRIMARY KEY(namespace,object_key)
);
CREATE TABLE IF NOT EXISTS life_model_chunks (
 namespace TEXT NOT NULL, digest TEXT NOT NULL, part INTEGER NOT NULL CHECK(part>=0),
 payload BLOB NOT NULL, PRIMARY KEY(namespace,digest,part)
);
