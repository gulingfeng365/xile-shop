-- Additive on XILE_WORLD_DB; do not change legacy policy-1 table.
CREATE TABLE IF NOT EXISTS xile_conversation_turns (
 actor_key TEXT NOT NULL CHECK(length(actor_key)=64),
 request_key TEXT NOT NULL CHECK(length(request_key)=64),
 verifier TEXT NOT NULL CHECK(length(verifier)=64),
 npc_uid TEXT NOT NULL CHECK(npc_uid IN ('NPC-001','NPC-002','NPC-003','NPC-004','NPC-005','NPC-006','NPC-007','NPC-008','NPC-147','NPC-148','NPC-149','NPC-150')),
 turn INTEGER NOT NULL CHECK(turn>0),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),
 server_ms INTEGER NOT NULL CHECK(server_ms>=0),
 intent TEXT NOT NULL CHECK(intent IN ('greet','identity','schedule','interest','reading','task','memory','hearsay','uncertain','decline','unknown','thanks','bye','boundary','privacy','pause','claim','followup','recall')),
 topic TEXT CHECK(topic IN ('interest','schedule','task','reading')),
 helper TEXT CHECK(helper IS NULL OR length(helper)=64),
 affinity INTEGER NOT NULL CHECK(affinity BETWEEN 0 AND 100),
 crowded INTEGER NOT NULL CHECK(crowded IN (0,1)),
 policy INTEGER NOT NULL DEFAULT 1 CHECK(policy=1),
 PRIMARY KEY(actor_key,request_key),
 UNIQUE(actor_key,npc_uid,turn)
) STRICT, WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_conversation_rate ON xile_conversation_turns(actor_key,server_ms DESC);
