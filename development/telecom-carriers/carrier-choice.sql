CREATE TABLE IF NOT EXISTS xile_telecom_carrier_choice (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 carrier_id TEXT NOT NULL CHECK(carrier_id IN ('federal','huacheng','xielian')),
 selected_at TEXT NOT NULL CHECK(length(selected_at)=24)
) STRICT, WITHOUT ROWID;