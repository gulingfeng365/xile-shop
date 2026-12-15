CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE player_uids (
  public_uid INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE telecom_profiles(
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 identity_at TEXT NOT NULL, sim_at TEXT
);
CREATE TABLE telecom_calls(
 id TEXT PRIMARY KEY,
 request_id TEXT NOT NULL,
 sender TEXT NOT NULL REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 state TEXT NOT NULL CHECK(state IN ('ringing','answered','declined','ended')),
 offer TEXT NOT NULL CHECK(length(offer) BETWEEN 1 AND 24000),
 answer TEXT CHECK(answer IS NULL OR length(answer) BETWEEN 1 AND 24000),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, expires_at TEXT NOT NULL,
 UNIQUE(sender,request_id), CHECK(sender<>recipient)
);
CREATE TABLE telecom_sms(
 id TEXT PRIMARY KEY,
 request_id TEXT NOT NULL,
 sender TEXT NOT NULL REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 600),
 created_at TEXT NOT NULL,
 UNIQUE(sender,request_id), CHECK(sender<>recipient)
);
CREATE TABLE xile_player_identity_number (
 user_id TEXT PRIMARY KEY NOT NULL,
 number INTEGER NOT NULL UNIQUE CHECK(number BETWEEN 1 AND 9007199254740991),
 sequence_at_assignment INTEGER NOT NULL CHECK(sequence_at_assignment>=1),
 npc_floor_at_assignment INTEGER NOT NULL CHECK(npc_floor_at_assignment>=0),
 assigned_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;
CREATE TABLE mail_restrictions(uid TEXT PRIMARY KEY,reason TEXT);
CREATE TABLE xile_telecom_carrier_choice (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 carrier_id TEXT NOT NULL CHECK(carrier_id IN ('federal','huacheng','xielian')),
 selected_at TEXT NOT NULL CHECK(length(selected_at)=24)
) STRICT, WITHOUT ROWID;
CREATE TABLE xile_telecom_billing_policy(singleton INTEGER PRIMARY KEY,sms_enabled INTEGER,sms_centi INTEGER);INSERT INTO xile_telecom_billing_policy VALUES(1,0,8);