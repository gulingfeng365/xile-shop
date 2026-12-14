CREATE TABLE IF NOT EXISTS xile_partner_game_card_admin_v1(
 seq INTEGER PRIMARY KEY,
 request_id TEXT NOT NULL UNIQUE,
 operator_uid TEXT NOT NULL REFERENCES users(id),
 target_uid TEXT NOT NULL REFERENCES users(id),
 bank_id TEXT NOT NULL CHECK(bank_id IN ('wangxian','xueyang')),
 kind TEXT NOT NULL CHECK(kind IN ('bank','credit')),
 action TEXT NOT NULL CHECK(action IN ('issue','revoke')),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 240),
 created_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS xile_partner_card_target_v1 ON xile_partner_game_card_admin_v1(target_uid,bank_id,kind,seq DESC);
CREATE TRIGGER IF NOT EXISTS xile_partner_card_add_v1 BEFORE INSERT ON xile_partner_game_card_admin_v1
WHEN EXISTS(SELECT 1 FROM xile_partner_game_card_admin_v1 WHERE request_id=NEW.request_id)
 OR EXISTS(SELECT 1 FROM xile_game_card_admin_v1 WHERE request_id=NEW.request_id)
 OR NOT EXISTS(SELECT 1 FROM xile_partner_game_bank_opening_v1 WHERE user_id=NEW.target_uid AND bank_id=NEW.bank_id)
BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER IF NOT EXISTS xile_native_card_cross_bank_v1 BEFORE INSERT ON xile_game_card_admin_v1
WHEN EXISTS(SELECT 1 FROM xile_partner_game_card_admin_v1 WHERE request_id=NEW.request_id)
BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_card_update_v1 BEFORE UPDATE ON xile_partner_game_card_admin_v1
BEGIN SELECT RAISE(ABORT,'immutable game card audit'); END;
CREATE TRIGGER IF NOT EXISTS xile_partner_card_delete_v1 BEFORE DELETE ON xile_partner_game_card_admin_v1
BEGIN SELECT RAISE(ABORT,'immutable game card audit'); END;
