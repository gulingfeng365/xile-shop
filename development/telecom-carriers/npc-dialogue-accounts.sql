CREATE TABLE IF NOT EXISTS xile_npc_ai_turn_v1 (
 user_id INTEGER NOT NULL, request_id TEXT NOT NULL, npc_id TEXT NOT NULL, text TEXT NOT NULL,
 reply TEXT, source TEXT CHECK(source IN ('ai','fallback')), created_ms INTEGER NOT NULL, completed_ms INTEGER, lease TEXT NOT NULL, lease_ms INTEGER NOT NULL,
 PRIMARY KEY(user_id,request_id), CHECK(length(text) BETWEEN 1 AND 600),
 CHECK((reply IS NULL AND source IS NULL AND completed_ms IS NULL) OR (reply IS NOT NULL AND source IS NOT NULL AND completed_ms IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS xile_npc_ai_turn_v1_user_time ON xile_npc_ai_turn_v1(user_id,created_ms DESC);
CREATE INDEX IF NOT EXISTS xile_npc_ai_turn_v1_npc_time ON xile_npc_ai_turn_v1(user_id,npc_id,completed_ms DESC);
CREATE INDEX IF NOT EXISTS xile_npc_ai_turn_v1_global_time ON xile_npc_ai_turn_v1(created_ms);
