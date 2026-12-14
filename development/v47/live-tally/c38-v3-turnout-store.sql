
CREATE TABLE IF NOT EXISTS xile_c38_v3_turnout_part(
 election_id TEXT NOT NULL, manifest TEXT NOT NULL, plan_digest TEXT NOT NULL,
 part INTEGER NOT NULL CHECK(part BETWEEN 0 AND 1999), roll_root TEXT NOT NULL CHECK(length(roll_root)=64),
 receipt_digest TEXT NOT NULL CHECK(length(receipt_digest)=64),
 PRIMARY KEY(election_id,manifest,plan_digest,part)
) STRICT, WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS xile_c38_v3_turnout_block(
 election_id TEXT NOT NULL, manifest TEXT NOT NULL, plan_digest TEXT NOT NULL,
 part INTEGER NOT NULL, block INTEGER NOT NULL CHECK(block BETWEEN 0 AND 129),
 body TEXT NOT NULL CHECK(json_valid(body) AND json_type(body)='object' AND length(CAST(body AS BLOB))<850000),
 PRIMARY KEY(election_id,manifest,plan_digest,part,block),
 FOREIGN KEY(election_id,manifest,plan_digest,part) REFERENCES xile_c38_v3_turnout_part(election_id,manifest,plan_digest,part)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_turnout_no_changed_receipt BEFORE UPDATE ON xile_c38_v3_turnout_part BEGIN SELECT RAISE(ABORT,'V3 turnout receipt immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_turnout_no_changed_block BEFORE UPDATE ON xile_c38_v3_turnout_block BEGIN SELECT RAISE(ABORT,'V3 turnout block immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_turnout_no_deleted_receipt BEFORE DELETE ON xile_c38_v3_turnout_part BEGIN SELECT RAISE(ABORT,'V3 turnout receipt immutable'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_v3_turnout_no_deleted_block BEFORE DELETE ON xile_c38_v3_turnout_block BEGIN SELECT RAISE(ABORT,'V3 turnout block immutable'); END;
