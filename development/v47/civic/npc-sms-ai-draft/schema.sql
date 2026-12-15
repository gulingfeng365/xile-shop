CREATE TABLE IF NOT EXISTS xile_npc_sms_ai_v1(
 actor TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, request TEXT NOT NULL, npc TEXT NOT NULL,
 fp TEXT NOT NULL, body TEXT NOT NULL, reply TEXT, source TEXT CHECK(source IN('ai','fallback')), 
 created INTEGER NOT NULL, PRIMARY KEY(actor,request), CHECK((reply IS NULL)=(source IS NULL))
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_npc_sms_ai_recent_v1 ON xile_npc_sms_ai_v1(actor,npc,created DESC);
CREATE INDEX IF NOT EXISTS xile_npc_sms_ai_budget_v1 ON xile_npc_sms_ai_v1(created DESC);