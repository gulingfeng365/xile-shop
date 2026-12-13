CREATE TABLE IF NOT EXISTS player_uids (
  public_uid INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);
INSERT INTO player_uids (user_id)
  SELECT id FROM users AS u WHERE NOT EXISTS (SELECT 1 FROM player_uids AS p WHERE p.user_id=u.id)
  ORDER BY u.created_at, u.id;
CREATE TRIGGER IF NOT EXISTS assign_player_uid AFTER INSERT ON users BEGIN
  INSERT INTO player_uids (user_id) VALUES (NEW.id);
END;
