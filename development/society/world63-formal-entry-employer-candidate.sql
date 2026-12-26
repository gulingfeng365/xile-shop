-- Candidate only, actual fictional NPC authored job application/activation.
CREATE TABLE world63_formal_entry_actor_decisions(
 scope_hash TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation=1),
 post_receipt TEXT NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,age INTEGER NOT NULL CHECK(age BETWEEN 18 AND 130),manifest_id TEXT NOT NULL,wage_quote INTEGER NOT NULL CHECK(wage_quote>0),actor_receipt TEXT NOT NULL,
 PRIMARY KEY(scope_hash,ordinal),UNIQUE(epoch_id,epoch_at,ordinal),UNIQUE(actor_receipt)
);
CREATE TRIGGER world63_formal_entry_decision_guard BEFORE INSERT ON world63_formal_entry_actor_decisions BEGIN
 SELECT RAISE(ABORT,'formal entry decision stale') WHERE NOT EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=NEW.world_version AND json_extract(body,'$.now')=NEW.world_ms)
 OR NOT EXISTS(SELECT 1 FROM society_entities f,json_each(f.body,'$.formalPopPosts') p JOIN society_receipts r ON r.actor=json_extract(p.value,'$.employerUid') AND r.request_id=NEW.post_receipt
 WHERE f.kind='firms' AND json_extract(f.body,'$.owner') IS NULL AND json_extract(f.body,'$.sector')=6 AND json_extract(p.value,'$.requestId')=NEW.post_receipt AND json_extract(p.value,'$.ordinal')=NEW.ordinal AND json_extract(p.value,'$.budgetPlan.scopeHash')=NEW.scope_hash AND json_extract(p.value,'$.budgetPlan.amount')=NEW.wage_quote AND r.delta=0 AND r.version<=NEW.world_version);
END;
CREATE TRIGGER world63_formal_entry_decision_no_update BEFORE UPDATE ON world63_formal_entry_actor_decisions BEGIN SELECT RAISE(ABORT,'immutable actor decision'); END;
CREATE TRIGGER world63_formal_entry_decision_no_delete BEFORE DELETE ON world63_formal_entry_actor_decisions BEGIN SELECT RAISE(ABORT,'immutable actor decision'); END;
