CREATE TABLE IF NOT EXISTS xile_partner_game_bank_opening_v1(
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 bank_id TEXT NOT NULL CHECK(bank_id IN('wangxian','xueyang')),
 opened_at TEXT NOT NULL,
 PRIMARY KEY(user_id,bank_id)
) STRICT, WITHOUT ROWID;
