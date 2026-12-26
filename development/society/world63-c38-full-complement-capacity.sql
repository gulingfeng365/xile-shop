-- Isolated capacity proof schema; deliberately not named formal registry tables.
-- No activation endpoint; rows are a hypothetical complement, not an identity admission.
CREATE TABLE audit_tranche_policy (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, range_hash TEXT NOT NULL,
 proposal_id TEXT NOT NULL, status TEXT NOT NULL CHECK(status='unapproved-capacity-only'),
 population INTEGER NOT NULL CHECK(population=25000000),
 old_count INTEGER NOT NULL CHECK(old_count=600000),
 proposed_count INTEGER NOT NULL CHECK(proposed_count=24400000),
 PRIMARY KEY(epoch_id,epoch_at,proposal_id)
);
CREATE TABLE audit_tranche_shards (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, proposal_id TEXT NOT NULL,
 origin_district TEXT NOT NULL, ordinal_first INTEGER NOT NULL, ordinal_last INTEGER NOT NULL,
 old_count INTEGER NOT NULL, proposed_count INTEGER NOT NULL,
 old_ranges TEXT NOT NULL CHECK(json_valid(old_ranges)),
 complement_ranges TEXT NOT NULL CHECK(json_valid(complement_ranges)),
 bitmap_hex TEXT NOT NULL,
 bitmap_blob BLOB NOT NULL,
 shard_sha TEXT NOT NULL,
 CHECK(ordinal_first>0 AND ordinal_last>=ordinal_first AND ordinal_last<=25000000),
 CHECK(old_count+proposed_count=ordinal_last-ordinal_first+1),
 CHECK(length(bitmap_blob)=(ordinal_last-ordinal_first+8)/8),
 CHECK(length(bitmap_hex)=2*length(bitmap_blob)),
 PRIMARY KEY(epoch_id,epoch_at,proposal_id,origin_district),
 UNIQUE(epoch_id,epoch_at,proposal_id,ordinal_first),
 FOREIGN KEY(epoch_id,epoch_at,proposal_id) REFERENCES audit_tranche_policy(epoch_id,epoch_at,proposal_id)
);
CREATE INDEX audit_tranche_shards_by_ordinal ON audit_tranche_shards(epoch_id,epoch_at,proposal_id,ordinal_first DESC);
CREATE TRIGGER audit_tranche_policy_immutable_update BEFORE UPDATE ON audit_tranche_policy BEGIN SELECT RAISE(ABORT,'audit scope immutable'); END;
CREATE TRIGGER audit_tranche_policy_immutable_delete BEFORE DELETE ON audit_tranche_policy BEGIN SELECT RAISE(ABORT,'audit scope immutable'); END;
CREATE TRIGGER audit_tranche_shards_immutable_update BEFORE UPDATE ON audit_tranche_shards BEGIN SELECT RAISE(ABORT,'audit shard immutable'); END;
CREATE TRIGGER audit_tranche_shards_immutable_delete BEFORE DELETE ON audit_tranche_shards BEGIN SELECT RAISE(ABORT,'audit shard immutable'); END;
