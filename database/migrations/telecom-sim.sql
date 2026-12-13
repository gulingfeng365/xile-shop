CREATE TABLE IF NOT EXISTS telecom_profiles(
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 identity_at TEXT NOT NULL, sim_at TEXT
);
CREATE TABLE IF NOT EXISTS telecom_sms(
 id TEXT PRIMARY KEY,
 request_id TEXT NOT NULL,
 sender TEXT NOT NULL REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES telecom_profiles(user_id) ON DELETE CASCADE,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 600),
 created_at TEXT NOT NULL,
 UNIQUE(sender,request_id), CHECK(sender<>recipient)
);
CREATE INDEX IF NOT EXISTS telecom_sms_send ON telecom_sms(sender,created_at DESC);
CREATE INDEX IF NOT EXISTS telecom_sms_in ON telecom_sms(recipient,created_at DESC);
CREATE TABLE IF NOT EXISTS telecom_calls(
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
CREATE INDEX IF NOT EXISTS telecom_calls_send ON telecom_calls(sender,created_at DESC);
CREATE INDEX IF NOT EXISTS telecom_calls_in ON telecom_calls(recipient,created_at DESC);
