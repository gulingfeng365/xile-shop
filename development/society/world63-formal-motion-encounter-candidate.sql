-- Explicit formal motion/encounter owner candidate; no automatic migration.
-- Existing society_presence remains visual-only. These receipts are append-only.
CREATE TABLE world63_formal_motion_heads(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),seq INTEGER NOT NULL CHECK(seq>=0),world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x INTEGER NOT NULL,y INTEGER NOT NULL,last_request TEXT NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key),UNIQUE(epoch_id,epoch_at,cid)
);
CREATE TABLE world63_formal_motion_receipts(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),request_id TEXT NOT NULL,expected_seq INTEGER NOT NULL CHECK(expected_seq>=-1),kind TEXT NOT NULL CHECK(kind IN ('approved-test-anchor','verified-arrival-anchor','generated-scene-anchor','walk','hold')),world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x0 INTEGER NOT NULL,y0 INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,source_receipt TEXT NOT NULL,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id)
);
CREATE TABLE world63_formal_encounter_receipts(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,request_id TEXT NOT NULL,actor_uid TEXT NOT NULL,actor_cid TEXT NOT NULL,actor_generation INTEGER NOT NULL,ordinal INTEGER NOT NULL,npc_cid TEXT NOT NULL,npc_generation INTEGER NOT NULL CHECK(npc_generation=1),player_motion_request TEXT NOT NULL,npc_motion_request TEXT NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,manifest_id TEXT NOT NULL,source_birth_ms INTEGER NOT NULL,observed_age INTEGER NOT NULL CHECK(observed_age BETWEEN 0 AND 130),proof_id TEXT NOT NULL UNIQUE,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),PRIMARY KEY(epoch_id,epoch_at,request_id),UNIQUE(epoch_id,epoch_at,actor_uid,ordinal)
);
CREATE TRIGGER world63_formal_motion_guard BEFORE INSERT ON world63_formal_motion_receipts BEGIN
 SELECT RAISE(ABORT,'stale formal motion authority') WHERE
 NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=NEW.world_ms)
 OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
 OR (NEW.subject_kind='player' AND NOT EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=NEW.subject_key AND json_extract(e.body,'$.cid')=NEW.cid AND json_extract(e.body,'$.generation')=NEW.generation AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.suspended'),0)=0))
 OR (NEW.subject_kind='generated-npc' AND (NEW.generation<>1 OR CAST(CAST(NEW.subject_key AS INTEGER) AS TEXT)<>NEW.subject_key OR (NEW.kind='walk' AND (abs(NEW.x-NEW.x0)+abs(NEW.y-NEW.y0)>80 OR (NEW.x<>NEW.x0 AND NEW.y<>NEW.y0) OR NEW.source_receipt NOT IN ('direction:north','direction:south','direction:east','direction:west')))
 OR (NEW.expected_seq=-1 AND EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=CAST(NEW.subject_key AS INTEGER))) OR NOT EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)) OR NOT EXISTS(SELECT 1 FROM society_pop_generated_ranges r,json_each(r.ranges_json) j WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND CAST(NEW.subject_key AS INTEGER) BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))))
 OR (NEW.expected_seq=-1 AND (NEW.kind IN ('walk','hold') OR NEW.x0<>NEW.x OR NEW.y0<>NEW.y OR EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key)))
 OR (NEW.expected_seq>=0 AND (NEW.kind NOT IN ('walk','hold') OR NEW.subject_kind<>'player' OR NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key AND h.seq=NEW.expected_seq AND h.cid=NEW.cid AND h.generation=NEW.generation AND h.topology_hash=NEW.topology_hash AND h.x=NEW.x0 AND h.y=NEW.y0 AND NEW.real_ms>h.real_ms AND (NEW.kind='hold' AND NEW.x=NEW.x0 AND NEW.y=NEW.y0 OR NEW.kind='walk' AND NEW.real_ms-h.real_ms<=2000) AND NEW.world_ms>=h.world_ms AND NEW.world_version>=h.world_version)));
END;
CREATE TRIGGER world63_formal_motion_apply AFTER INSERT ON world63_formal_motion_receipts BEGIN
 INSERT INTO world63_formal_motion_heads VALUES(NEW.epoch_id,NEW.epoch_at,NEW.subject_kind,NEW.subject_key,NEW.cid,NEW.generation,NEW.expected_seq+1,NEW.world_version,NEW.world_ms,NEW.real_ms,NEW.topology_hash,NEW.x,NEW.y,NEW.request_id)
 ON CONFLICT(epoch_id,epoch_at,subject_kind,subject_key) DO UPDATE SET seq=excluded.seq,world_version=excluded.world_version,world_ms=excluded.world_ms,real_ms=excluded.real_ms,x=excluded.x,y=excluded.y,last_request=excluded.last_request;
END;
CREATE TRIGGER world63_formal_motion_receipt_no_update BEFORE UPDATE ON world63_formal_motion_receipts BEGIN SELECT RAISE(ABORT,'immutable motion receipt'); END;
CREATE TRIGGER world63_formal_motion_receipt_no_delete BEFORE DELETE ON world63_formal_motion_receipts BEGIN SELECT RAISE(ABORT,'immutable motion receipt'); END;
CREATE TRIGGER world63_formal_encounter_guard BEFORE INSERT ON world63_formal_encounter_receipts BEGIN
 SELECT RAISE(ABORT,'unverified formal encounter') WHERE NOT EXISTS(
 SELECT 1 FROM world63_formal_motion_heads p JOIN world63_formal_motion_heads n USING(epoch_id,epoch_at)
 JOIN world63_c38_allocation_manifest m USING(epoch_id,epoch_at)
 JOIN society_world w ON w.singleton=1 AND w.version=NEW.world_version
 JOIN society_entities e ON e.kind='people' AND e.entity_id=NEW.actor_uid
 WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.subject_kind='player' AND p.subject_key=NEW.actor_uid AND p.cid=NEW.actor_cid AND p.generation=NEW.actor_generation
 AND json_extract(e.body,'$.cid')=p.cid AND json_extract(e.body,'$.generation')=p.generation AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1
 AND n.subject_kind='generated-npc' AND n.subject_key=CAST(NEW.ordinal AS TEXT) AND n.cid=NEW.npc_cid AND n.generation=NEW.npc_generation
 AND p.last_request=NEW.player_motion_request AND n.last_request=NEW.npc_motion_request AND p.topology_hash=n.topology_hash
 AND NEW.real_ms>=p.real_ms AND NEW.real_ms-p.real_ms<=2000 AND NEW.world_ms>=p.world_ms AND NEW.world_ms>=n.world_ms
 AND ((p.x-n.x)*(p.x-n.x)+(p.y-n.y)*(p.y-n.y))<=5184
 AND m.manifest_id=NEW.manifest_id AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id));
END;
CREATE TRIGGER world63_formal_encounter_no_update BEFORE UPDATE ON world63_formal_encounter_receipts BEGIN SELECT RAISE(ABORT,'immutable encounter receipt'); END;
CREATE TRIGGER world63_formal_encounter_no_delete BEFORE DELETE ON world63_formal_encounter_receipts BEGIN SELECT RAISE(ABORT,'immutable encounter receipt'); END;
CREATE TRIGGER world63_formal_motion_head_insert_guard BEFORE INSERT ON world63_formal_motion_heads BEGIN SELECT RAISE(ABORT,'motion head without receipt') WHERE NOT EXISTS(SELECT 1 FROM world63_formal_motion_receipts r WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.subject_kind=NEW.subject_kind AND r.subject_key=NEW.subject_key AND r.request_id=NEW.last_request AND r.cid=NEW.cid AND r.generation=NEW.generation AND r.expected_seq+1=NEW.seq AND r.x=NEW.x AND r.y=NEW.y AND r.world_version=NEW.world_version AND r.world_ms=NEW.world_ms AND r.real_ms=NEW.real_ms AND r.topology_hash=NEW.topology_hash); END;
CREATE TRIGGER world63_formal_motion_head_update_guard BEFORE UPDATE ON world63_formal_motion_heads BEGIN SELECT RAISE(ABORT,'motion head update without receipt') WHERE NEW.seq<>OLD.seq+1 OR NEW.cid<>OLD.cid OR NEW.generation<>OLD.generation OR NEW.subject_kind<>OLD.subject_kind OR NEW.subject_key<>OLD.subject_key OR NEW.epoch_id<>OLD.epoch_id OR NEW.epoch_at<>OLD.epoch_at OR NOT EXISTS(SELECT 1 FROM world63_formal_motion_receipts r WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.subject_kind=NEW.subject_kind AND r.subject_key=NEW.subject_key AND r.request_id=NEW.last_request AND r.cid=NEW.cid AND r.generation=NEW.generation AND r.expected_seq=OLD.seq AND r.x=NEW.x AND r.y=NEW.y AND r.world_version=NEW.world_version AND r.world_ms=NEW.world_ms AND r.real_ms=NEW.real_ms AND r.topology_hash=NEW.topology_hash); END;
CREATE TRIGGER world63_formal_motion_head_no_delete BEFORE DELETE ON world63_formal_motion_heads BEGIN SELECT RAISE(ABORT,'motion head immutable history'); END;
CREATE INDEX world63_formal_motion_scene_index ON world63_formal_motion_heads(epoch_id,epoch_at,subject_kind,x,y);
