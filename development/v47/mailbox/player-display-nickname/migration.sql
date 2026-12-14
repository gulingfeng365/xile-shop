CREATE TABLE IF NOT EXISTS xile_player_display_names (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(nickname) BETWEEN 3 AND 20 AND nickname NOT GLOB '*[^a-z0-9_]*'),
  changed_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS xile_player_display_name_audit (
  request_id TEXT PRIMARY KEY CHECK(length(request_id)=36),
  operator_id TEXT NOT NULL, target_id TEXT NOT NULL,
  target_public_uid TEXT NOT NULL, old_nickname TEXT NOT NULL,
  new_nickname TEXT NOT NULL COLLATE NOCASE CHECK(length(new_nickname) BETWEEN 3 AND 20 AND new_nickname NOT GLOB '*[^a-z0-9_]*'),
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 200),
  changed_at TEXT NOT NULL,
  CHECK(operator_id<>target_id)
) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_display_audit_no_update BEFORE UPDATE ON xile_player_display_name_audit BEGIN SELECT RAISE(ABORT,'nickname_audit_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_display_audit_no_delete BEFORE DELETE ON xile_player_display_name_audit BEGIN SELECT RAISE(ABORT,'nickname_audit_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_display_audit_no_replace BEFORE INSERT ON xile_player_display_name_audit
WHEN EXISTS (SELECT 1 FROM xile_player_display_name_audit a WHERE a.request_id=NEW.request_id)
BEGIN SELECT RAISE(ABORT,'nickname_audit_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_display_audit_apply AFTER INSERT ON xile_player_display_name_audit
BEGIN
  SELECT RAISE(ABORT,'nickname_target_changed') WHERE NOT EXISTS (
    SELECT 1 FROM users u JOIN player_uids pu ON pu.user_id=u.id LEFT JOIN xile_player_display_names n ON n.user_id=u.id
    WHERE u.id=NEW.target_id AND CAST(pu.public_uid+100000 AS TEXT)=NEW.target_public_uid AND COALESCE(n.nickname,u.username)=NEW.old_nickname
  );
  SELECT RAISE(ABORT,'nickname_name_unavailable') WHERE EXISTS (
    SELECT 1 FROM users u WHERE u.id<>NEW.target_id AND u.username=NEW.new_nickname COLLATE NOCASE
  ) OR EXISTS (
    SELECT 1 FROM xile_player_display_names n WHERE n.user_id<>NEW.target_id AND n.nickname=NEW.new_nickname COLLATE NOCASE
  );
  INSERT INTO xile_player_display_names(user_id,nickname,changed_at)
    VALUES(NEW.target_id,NEW.new_nickname,NEW.changed_at)
    ON CONFLICT(user_id) DO UPDATE SET nickname=excluded.nickname,changed_at=excluded.changed_at;
END;

CREATE TRIGGER IF NOT EXISTS xile_display_name_login_reservation_insert BEFORE INSERT ON users
WHEN EXISTS (SELECT 1 FROM xile_player_display_names n WHERE n.user_id<>NEW.id AND n.nickname=NEW.username COLLATE NOCASE)
BEGIN SELECT RAISE(ABORT,'nickname_name_unavailable'); END;

CREATE TRIGGER IF NOT EXISTS xile_display_name_login_reservation_update BEFORE UPDATE OF username ON users
WHEN EXISTS (SELECT 1 FROM xile_player_display_names n WHERE n.user_id<>NEW.id AND n.nickname=NEW.username COLLATE NOCASE)
BEGIN SELECT RAISE(ABORT,'nickname_name_unavailable'); END;

CREATE VIEW IF NOT EXISTS xile_player_display_identity AS
  SELECT u.id AS user_id, CAST(p.public_uid+100000 AS TEXT) AS public_uid,
         COALESCE(n.nickname,u.username) AS display_nickname
  FROM users u JOIN player_uids p ON p.user_id=u.id
  LEFT JOIN xile_player_display_names n ON n.user_id=u.id;
