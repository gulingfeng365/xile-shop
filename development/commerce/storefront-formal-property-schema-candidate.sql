-- DRAFT ONLY. No deployment or migration runner must pick up this file.
-- No seed rows. A mapped retail building, closed counter, undeveloped plot
-- or enterprise registration does not confer property/lease rights.
-- Future rights registrar and economic owner must be independently approved.
CREATE TABLE world63_commercial_right_v1 (
  right_id TEXT PRIMARY KEY,
  land_id TEXT NOT NULL,
  building_id TEXT NOT NULL,
  district TEXT NOT NULL,
  holder_kind TEXT NOT NULL CHECK(holder_kind IN ('person','legal-entity','public-body')),
  holder_id TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  source_digest TEXT NOT NULL CHECK(length(source_digest)=64 AND source_digest NOT GLOB '*[^0-9a-f]*'),
  source_revision TEXT NOT NULL,
  can_let INTEGER NOT NULL CHECK(can_let IN (0,1)),
  starts_elapsed_ms INTEGER NOT NULL CHECK(typeof(starts_elapsed_ms)='integer' AND starts_elapsed_ms>=0),
  ends_elapsed_ms INTEGER CHECK(ends_elapsed_ms IS NULL OR (typeof(ends_elapsed_ms)='integer' AND ends_elapsed_ms>starts_elapsed_ms)),
  state TEXT NOT NULL CHECK(state IN ('active','revoked')),
  UNIQUE(right_id,land_id,building_id,district)
);
-- The first safe shape is ONE WHOLE existing retail building, not a guessed
-- set of rentable rooms; future subdivision needs explicit legal/nonoverlap
-- and signed geometry evidence. Stable keys must survive map migration.
CREATE TABLE world63_commercial_unit_v1 (
  unit_id TEXT PRIMARY KEY,
  right_id TEXT NOT NULL,
  land_id TEXT NOT NULL,
  building_id TEXT NOT NULL,
  district TEXT NOT NULL,
  map_revision TEXT NOT NULL,
  map_manifest_digest TEXT NOT NULL CHECK(length(map_manifest_digest)=64 AND map_manifest_digest NOT GLOB '*[^0-9a-f]*'),
  subdivision TEXT NOT NULL CHECK(subdivision='whole-building'),
  usable_milli_m2 INTEGER NOT NULL CHECK(typeof(usable_milli_m2)='integer' AND usable_milli_m2>0),
  occupancy TEXT NOT NULL CHECK(occupancy IN ('unknown','vacant','occupied')),
  occupancy_revision TEXT NOT NULL,
  vacancy_source_ref TEXT,
  vacancy_source_digest TEXT CHECK(vacancy_source_digest IS NULL OR (length(vacancy_source_digest)=64 AND vacancy_source_digest NOT GLOB '*[^0-9a-f]*')),
  CHECK(occupancy<>'vacant' OR (vacancy_source_ref IS NOT NULL AND vacancy_source_digest IS NOT NULL)),
  state TEXT NOT NULL CHECK(state IN ('active','retired')),
  UNIQUE(unit_id,right_id),
  UNIQUE(unit_id,right_id,district),
  FOREIGN KEY(right_id,land_id,building_id,district)
    REFERENCES world63_commercial_right_v1(right_id,land_id,building_id,district)
);
CREATE UNIQUE INDEX world63_commercial_whole_active_v1 ON world63_commercial_unit_v1(building_id) WHERE state='active';
CREATE INDEX world63_commercial_unit_district_v1 ON world63_commercial_unit_v1(district,state,unit_id);
-- A published listing needs its own authorization and versioned real quote.
-- An unlisted vacant unit does not produce a public offer.
CREATE TABLE world63_commercial_offer_v1 (
  offer_id TEXT PRIMARY KEY CHECK(length(offer_id) BETWEEN 1 AND 160 AND offer_id NOT GLOB '*[^A-Za-z0-9_./:-]*'),
  unit_id TEXT NOT NULL,
  right_id TEXT NOT NULL,
  district TEXT NOT NULL,
  revision TEXT NOT NULL,
  approval_ref TEXT NOT NULL,
  approval_digest TEXT NOT NULL CHECK(length(approval_digest)=64 AND approval_digest NOT GLOB '*[^0-9a-f]*'),
  rent INTEGER NOT NULL CHECK(typeof(rent)='integer' AND rent>=0),
  deposit INTEGER NOT NULL CHECK(typeof(deposit)='integer' AND deposit>=0),
  currency TEXT NOT NULL CHECK(currency='联邦币'),
  period_ms INTEGER NOT NULL CHECK(typeof(period_ms)='integer' AND period_ms>0),
  starts_elapsed_ms INTEGER NOT NULL CHECK(typeof(starts_elapsed_ms)='integer' AND starts_elapsed_ms>=0),
  ends_elapsed_ms INTEGER NOT NULL CHECK(typeof(ends_elapsed_ms)='integer' AND ends_elapsed_ms>starts_elapsed_ms),
  state TEXT NOT NULL CHECK(state IN ('active','closed','revoked')),
  UNIQUE(offer_id,unit_id,right_id),
  FOREIGN KEY(unit_id,right_id,district) REFERENCES world63_commercial_unit_v1(unit_id,right_id,district)
);
CREATE UNIQUE INDEX world63_commercial_one_offer_v1 ON world63_commercial_offer_v1(unit_id) WHERE state='active';
CREATE INDEX world63_commercial_offer_page_v1 ON world63_commercial_offer_v1(district,state,offer_id);
-- An eventual lease is only a link to the original owner transaction and
-- original society receipt, not a second cash/credit/escrow ledger. No
-- automatic expiry releases a unit; the approved transaction must end it.
CREATE TABLE world63_commercial_lease_v1 (
  lease_id TEXT PRIMARY KEY,
  offer_id TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  right_id TEXT NOT NULL,
  tenant_firm_id TEXT NOT NULL,
  starts_elapsed_ms INTEGER NOT NULL CHECK(typeof(starts_elapsed_ms)='integer' AND starts_elapsed_ms>=0),
  ends_elapsed_ms INTEGER NOT NULL CHECK(typeof(ends_elapsed_ms)='integer' AND ends_elapsed_ms>starts_elapsed_ms),
  state TEXT NOT NULL CHECK(state IN ('active','ended')),
  receipt_actor TEXT NOT NULL,
  receipt_request_id TEXT NOT NULL,
  UNIQUE(receipt_actor,receipt_request_id),
  FOREIGN KEY(offer_id,unit_id,right_id) REFERENCES world63_commercial_offer_v1(offer_id,unit_id,right_id),
  FOREIGN KEY(receipt_actor,receipt_request_id) REFERENCES society_receipts(actor,request_id)
);
CREATE UNIQUE INDEX world63_commercial_one_active_lease_v1 ON world63_commercial_lease_v1(unit_id) WHERE state='active';
-- A later formal transaction must atomically validate rights and occupancy,
-- bind the exact authorized enterprise, reserve/debit/settle through the
-- EXISTING financial/escrow owner, and write the existing receipt.
-- This file does not implement, run or authorize that transaction.
