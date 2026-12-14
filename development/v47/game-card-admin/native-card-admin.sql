CREATE TABLE IF NOT EXISTS xile_game_card_admin_v1 (
 seq INTEGER PRIMARY KEY,
 request_id TEXT NOT NULL UNIQUE,
 operator_uid TEXT NOT NULL REFERENCES users(id),
 target_uid TEXT NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL CHECK(kind IN ('bank','credit')),
 action TEXT NOT NULL CHECK(action IN ('issue','revoke')),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 240),
 created_at TEXT NOT NULL,
 last4 TEXT NOT NULL CHECK(length(last4)=4 AND last4 NOT GLOB '*[^0-9]*')
) STRICT;
CREATE INDEX IF NOT EXISTS xile_game_card_admin_target_v1 ON xile_game_card_admin_v1(target_uid,kind,seq DESC);
CREATE TRIGGER IF NOT EXISTS xile_game_card_admin_insert_v1 BEFORE INSERT ON xile_game_card_admin_v1
WHEN EXISTS(SELECT 1 FROM xile_game_card_admin_v1 f WHERE f.request_id=NEW.request_id)
BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER IF NOT EXISTS xile_game_card_admin_update_v1 BEFORE UPDATE ON xile_game_card_admin_v1
BEGIN SELECT RAISE(ABORT,'immutable game card audit'); END;
CREATE TRIGGER IF NOT EXISTS xile_game_card_admin_delete_v1 BEFORE DELETE ON xile_game_card_admin_v1
BEGIN SELECT RAISE(ABORT,'immutable game card audit'); END;
CREATE TRIGGER IF NOT EXISTS xile_game_card_admin_issue_bank_v1 AFTER INSERT ON xile_game_card_admin_v1
WHEN NEW.kind='bank' AND NEW.action='issue'
BEGIN
 INSERT INTO bank_accounts(user_id,card_token,created_at) VALUES(NEW.target_uid,NEW.request_id||'-'||NEW.last4,NEW.created_at)
 ON CONFLICT(user_id) DO NOTHING;
END;
CREATE TRIGGER IF NOT EXISTS xile_game_card_admin_issue_credit_v1 AFTER INSERT ON xile_game_card_admin_v1
WHEN NEW.kind='credit' AND NEW.action='issue'
BEGIN
 INSERT INTO bank_credit_cards(user_id,last4,initial_limit,issued_at)
 VALUES(NEW.target_uid,NEW.last4,CAST(COALESCE((SELECT deposit FROM bank_accounts WHERE user_id=NEW.target_uid),0)/5 AS INTEGER),NEW.created_at)
 ON CONFLICT(user_id) DO NOTHING;
END;
CREATE TRIGGER IF NOT EXISTS xile_game_card_guard_bank_v1 BEFORE INSERT ON bank_debit_purchases
WHEN (SELECT CASE WHEN action='revoke' OR NEW.created_at<=created_at THEN 1 ELSE 0 END
 FROM xile_game_card_admin_v1 WHERE target_uid=NEW.user_id AND kind='bank' ORDER BY seq DESC LIMIT 1)
BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER IF NOT EXISTS xile_game_card_guard_credit_v1 BEFORE INSERT ON bank_credit_events
WHEN NEW.kind='purchase' AND (SELECT CASE WHEN action='revoke' OR NEW.created_at<=created_at THEN 1 ELSE 0 END
 FROM xile_game_card_admin_v1 WHERE target_uid=NEW.user_id AND kind='credit' ORDER BY seq DESC LIMIT 1)
BEGIN SELECT RAISE(IGNORE); END;
