CREATE TABLE IF NOT EXISTS practice_round_spend (
 user_id TEXT NOT NULL REFERENCES users(id),
 request_id TEXT NOT NULL,
 gear_id TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
