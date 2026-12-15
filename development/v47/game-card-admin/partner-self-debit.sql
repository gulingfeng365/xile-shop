CREATE TABLE IF NOT EXISTS xile_partner_self_debit_v1(
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 bank_id TEXT NOT NULL CHECK(bank_id IN ('wangxian','xueyang')),
 issued_at TEXT NOT NULL,
 PRIMARY KEY(user_id,bank_id),
 FOREIGN KEY(user_id,bank_id) REFERENCES xile_partner_game_bank_opening_v1(user_id,bank_id)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS xile_partner_self_debit_guard_v1 BEFORE INSERT ON xile_partner_self_debit_v1
WHEN (SELECT action FROM xile_partner_game_card_admin_v1 WHERE target_uid=NEW.user_id AND bank_id=NEW.bank_id AND kind='bank' ORDER BY seq DESC LIMIT 1)='revoke'
BEGIN SELECT RAISE(IGNORE); END;
CREATE VIEW IF NOT EXISTS xile_active_game_debit_card_by_bank_v2 AS
SELECT user_id,bank_id FROM xile_active_game_debit_card_by_bank_v1
UNION
SELECT user_id,bank_id FROM xile_partner_self_debit_v1 s
WHERE COALESCE((SELECT action FROM xile_partner_game_card_admin_v1 WHERE target_uid=s.user_id AND bank_id=s.bank_id AND kind='bank' ORDER BY seq DESC LIMIT 1),'issue')='issue';
