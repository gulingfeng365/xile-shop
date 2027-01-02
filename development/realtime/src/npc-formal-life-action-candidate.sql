-- Source-only additive durable attempt/outcome journal, AFTER original #762
-- grant/step/receipt migration and exact owner approval. Not a position store.
CREATE INDEX world63_formal_routine_motion_grant_due_v1 ON world63_formal_routine_motion_grant_v1(epoch_id,epoch_at,activity_receipt,ordinal,expires_real_ms,grant_id);
CREATE TABLE world63_rt_npc_life_attempt_v1(
 action_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,ordinal INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 grant_id TEXT NOT NULL REFERENCES world63_formal_routine_motion_grant_v1(grant_id),activity_receipt TEXT NOT NULL,state_id TEXT NOT NULL,tick_hash TEXT NOT NULL,topology_hash TEXT NOT NULL,
 expected_seq INTEGER NOT NULL,prior_motion_receipt TEXT NOT NULL,x0 INTEGER NOT NULL,y0 INTEGER NOT NULL,head_real_ms INTEGER NOT NULL,started_real_ms INTEGER NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL
);
CREATE INDEX world63_rt_npc_life_attempt_actor_v1 ON world63_rt_npc_life_attempt_v1(epoch_id,epoch_at,ordinal,cid,generation,action_id);
CREATE TABLE world63_rt_npc_life_outcome_v1(action_id TEXT PRIMARY KEY REFERENCES world63_rt_npc_life_attempt_v1(action_id),disposition TEXT NOT NULL CHECK(disposition IN ('durable','prewrite-aborted')),motion_receipt TEXT UNIQUE,prewrite_code TEXT,confirmed_real_ms INTEGER NOT NULL,CHECK((disposition='durable' AND motion_receipt IS NOT NULL AND prewrite_code IS NULL) OR (disposition='prewrite-aborted' AND motion_receipt IS NULL AND prewrite_code IN ('routine-step-proof','motion-grant-unverified','motion-owner-required'))));
CREATE TRIGGER world63_rt_npc_life_attempt_guard_v1 BEFORE INSERT ON world63_rt_npc_life_attempt_v1 BEGIN
 SELECT RAISE(ABORT,'unverified original action owner grant or stale motion head') WHERE NOT EXISTS(
 SELECT 1 FROM world63_formal_routine_motion_grant_v1 g JOIN world63_formal_motion_heads h ON h.epoch_id=g.epoch_id AND h.epoch_at=g.epoch_at AND h.subject_kind='generated-npc' AND h.subject_key=CAST(g.ordinal AS TEXT)
 JOIN society_world w ON w.singleton=1 AND w.version=NEW.world_version
 WHERE g.grant_id=NEW.grant_id AND (g.epoch_id,g.epoch_at,g.ordinal,g.cid,g.generation,g.activity_receipt,g.state_id,g.topology_hash)=(NEW.epoch_id,NEW.epoch_at,NEW.ordinal,NEW.cid,NEW.generation,NEW.activity_receipt,NEW.state_id,NEW.topology_hash)
 AND (h.cid,h.generation,h.topology_hash,h.seq,h.last_request,h.x,h.y,h.real_ms)=(NEW.cid,NEW.generation,NEW.topology_hash,NEW.expected_seq,NEW.prior_motion_receipt,NEW.x0,NEW.y0,NEW.head_real_ms)
 AND NEW.started_real_ms>=h.real_ms+100 AND NEW.started_real_ms>=g.issued_real_ms AND NEW.started_real_ms<g.expires_real_ms AND NEW.world_ms BETWEEN g.start_world_ms AND g.end_world_ms AND json_extract(w.body,'$.now')=NEW.world_ms
 AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_motion_revocation_v1 z WHERE z.grant_id=g.grant_id));
 SELECT RAISE(ABORT,'existing unresolved NPC action') WHERE EXISTS(SELECT 1 FROM world63_rt_npc_life_attempt_v1 a LEFT JOIN world63_rt_npc_life_outcome_v1 o USING(action_id) WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.ordinal=NEW.ordinal AND a.cid=NEW.cid AND a.generation=NEW.generation AND o.action_id IS NULL);
END;
CREATE TRIGGER world63_rt_npc_life_outcome_guard_v1 BEFORE INSERT ON world63_rt_npc_life_outcome_v1 BEGIN
 SELECT RAISE(ABORT,'actual original motion receipt required') WHERE NEW.disposition='durable' AND NOT EXISTS(
 SELECT 1 FROM world63_rt_npc_life_attempt_v1 a JOIN world63_formal_routine_step_intent_v1 k ON k.request_id=NEW.motion_receipt AND k.grant_id=a.grant_id AND k.expected_seq=a.expected_seq AND k.prior_motion_receipt=a.prior_motion_receipt AND k.tick_hash=a.tick_hash AND k.activity_receipt=a.activity_receipt AND k.state_id=a.state_id AND k.x0=a.x0 AND k.y0=a.y0
 JOIN world63_formal_motion_receipts r ON r.request_id=k.request_id AND r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.subject_kind='generated-npc' AND r.subject_key=CAST(a.ordinal AS TEXT) AND r.cid=a.cid AND r.generation=a.generation AND r.topology_hash=a.topology_hash AND r.expected_seq=a.expected_seq AND r.payload_hash=k.payload_hash AND r.source_receipt='routine:'||k.request_id
 WHERE a.action_id=NEW.action_id AND r.world_version=a.world_version AND r.world_ms=a.world_ms AND r.real_ms>=a.started_real_ms AND NEW.confirmed_real_ms>=r.real_ms);
 SELECT RAISE(ABORT,'synchronous prewrite abort must leave exact original head untouched') WHERE NEW.disposition='prewrite-aborted' AND NOT EXISTS(SELECT 1 FROM world63_rt_npc_life_attempt_v1 a JOIN world63_formal_motion_heads h ON h.epoch_id=a.epoch_id AND h.epoch_at=a.epoch_at AND h.subject_kind='generated-npc' AND h.subject_key=CAST(a.ordinal AS TEXT) AND h.cid=a.cid AND h.generation=a.generation AND h.topology_hash=a.topology_hash AND h.seq=a.expected_seq AND h.last_request=a.prior_motion_receipt AND h.x=a.x0 AND h.y=a.y0 AND h.real_ms=a.head_real_ms WHERE a.action_id=NEW.action_id AND NEW.confirmed_real_ms>=a.started_real_ms AND NOT EXISTS(SELECT 1 FROM world63_formal_routine_step_intent_v1 k WHERE k.grant_id=a.grant_id AND k.expected_seq=a.expected_seq AND k.prior_motion_receipt=a.prior_motion_receipt AND k.tick_hash=a.tick_hash));
END;
CREATE TRIGGER world63_rt_npc_life_attempt_no_update BEFORE UPDATE ON world63_rt_npc_life_attempt_v1 BEGIN SELECT RAISE(ABORT,'immutable action attempt'); END;
CREATE TRIGGER world63_rt_npc_life_attempt_no_delete BEFORE DELETE ON world63_rt_npc_life_attempt_v1 BEGIN SELECT RAISE(ABORT,'immutable action attempt'); END;
CREATE TRIGGER world63_rt_npc_life_outcome_no_update BEFORE UPDATE ON world63_rt_npc_life_outcome_v1 BEGIN SELECT RAISE(ABORT,'immutable action outcome'); END;
CREATE TRIGGER world63_rt_npc_life_outcome_no_delete BEFORE DELETE ON world63_rt_npc_life_outcome_v1 BEGIN SELECT RAISE(ABORT,'immutable action outcome'); END;
