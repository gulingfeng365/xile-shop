-- Dormant candidate. Do not install in production without an approved SKU,
-- a certified rack and an authoritative movement compare-and-set owner.
CREATE TABLE IF NOT EXISTS world63_bicycle_titles(
  asset_id TEXT PRIMARY KEY,
  uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  order_line_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
  unit_index INTEGER NOT NULL CHECK(unit_index BETWEEN 0 AND 19),
  contract_version TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind='bike'),
  rack_id TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
  lease_id TEXT UNIQUE,
  lease_generation INTEGER CHECK(lease_generation>=1),
  lease_session TEXT,
  CHECK((lease_id IS NULL AND lease_generation IS NULL AND lease_session IS NULL) OR
        (lease_id IS NOT NULL AND lease_generation IS NOT NULL AND lease_session IS NOT NULL)),
  UNIQUE(order_line_id,unit_index),
  UNIQUE(rack_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS world63_bicycle_one_active_by_uid
 ON world63_bicycle_titles(uid) WHERE lease_id IS NOT NULL;
