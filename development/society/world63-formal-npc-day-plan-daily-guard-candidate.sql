-- Candidate only; install after auditing existing same-day rows. A conflict
-- intentionally fails migration. No DELETE/UPDATE or historical rewrite.
CREATE UNIQUE INDEX world63_formal_npc_day_plan_daily_identity_v1
 ON world63_formal_npc_day_plans(epoch_id,epoch_at,ordinal,cid,generation,day_index);
