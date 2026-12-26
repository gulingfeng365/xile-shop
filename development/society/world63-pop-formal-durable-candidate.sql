-- Candidate additive formal POP materialization/event ledger. NOT a migration
-- authorization. Run only after approval, backup, exact source/data preflight.
-- No INSERT seed, no UPDATE of players/NPC/economy, no account or wallet DDL.
CREATE TABLE IF NOT EXISTS society_pop_registry_meta (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, baseline_sha TEXT NOT NULL CHECK(baseline_sha='44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6'),
 baseline_population INTEGER NOT NULL CHECK(baseline_population=25000000), materialized_count INTEGER NOT NULL DEFAULT 0 CHECK(materialized_count BETWEEN 0 AND baseline_population), generated_count INTEGER NOT NULL DEFAULT 0 CHECK(generated_count BETWEEN 0 AND materialized_count), event_count INTEGER NOT NULL DEFAULT 0 CHECK(event_count>=0), PRIMARY KEY(epoch_id,epoch_at)
);
-- Existing economic NPC source registry: no generated ordinal association or source JSON write.
CREATE TABLE IF NOT EXISTS society_pop_legacy_proofs (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,proof_id TEXT NOT NULL,source_key TEXT NOT NULL,
 world_version INTEGER NOT NULL CHECK(world_version>0),source_revision INTEGER NOT NULL CHECK(source_revision>=0),
 cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 authority_domain TEXT NOT NULL CHECK(authority_domain='formal-legacy-identity'),operator_uid TEXT NOT NULL,approval_id TEXT NOT NULL,consumed_request TEXT,
 PRIMARY KEY(epoch_id,epoch_at,proof_id),FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_registry_meta(epoch_id,epoch_at)
);
CREATE TABLE IF NOT EXISTS society_pop_legacy_identity (
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,source_key TEXT NOT NULL,
 source_revision INTEGER NOT NULL CHECK(source_revision>=0),world_version INTEGER NOT NULL CHECK(world_version>0),
 cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),existing_cid TEXT,existing_generation INTEGER,
 continuity_receipt TEXT NOT NULL,generation_approval_receipt TEXT,approval_id TEXT NOT NULL,request_id TEXT NOT NULL,proof_id TEXT NOT NULL,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 PRIMARY KEY(epoch_id,epoch_at,source_key),UNIQUE(epoch_id,epoch_at,cid),UNIQUE(epoch_id,epoch_at,request_id),UNIQUE(epoch_id,epoch_at,proof_id),
 FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_registry_meta(epoch_id,epoch_at)
);
CREATE TABLE IF NOT EXISTS society_pop_authority_proofs (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, proof_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('admit','event')),
 ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000), cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>0),
 expected_revision INTEGER NOT NULL CHECK(expected_revision>=0), world_version INTEGER NOT NULL CHECK(world_version>0), payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 authority_domain TEXT NOT NULL CHECK(authority_domain IN ('formal-civil-admission','formal-generated-admission','formal-residence','formal-household','formal-employment','formal-attendance','formal-lifecycle')),
 consumed_request TEXT,
 PRIMARY KEY(epoch_id,epoch_at,proof_id), FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_registry_meta(epoch_id,epoch_at)
);
CREATE TABLE IF NOT EXISTS society_pop_members (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000), population_ref TEXT NOT NULL,
 source_kind TEXT NOT NULL CHECK(source_kind IN ('legacy-npc','player','generated-npc')), source_key TEXT NOT NULL, source_revision INTEGER NOT NULL CHECK(source_revision>=0),
 cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>0), registration_request TEXT NOT NULL, admission_proof TEXT NOT NULL, registration_hash TEXT NOT NULL CHECK(length(registration_hash)=64),
 world_version INTEGER NOT NULL CHECK(world_version>0), revision INTEGER NOT NULL CHECK(revision>=1), current_json TEXT NOT NULL CHECK(json_valid(current_json)),
 state_hash TEXT NOT NULL CHECK(length(state_hash)=64), last_world_ms INTEGER NOT NULL CHECK(last_world_ms>=0), last_request TEXT,
 PRIMARY KEY(epoch_id,epoch_at,ordinal), UNIQUE(epoch_id,epoch_at,population_ref), UNIQUE(epoch_id,epoch_at,source_kind,source_key),
 UNIQUE(epoch_id,epoch_at,cid), UNIQUE(epoch_id,epoch_at,registration_request),
 FOREIGN KEY(epoch_id,epoch_at) REFERENCES society_pop_registry_meta(epoch_id,epoch_at)
);
CREATE TABLE IF NOT EXISTS society_pop_events (
 epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL, ordinal INTEGER NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL,
 request_id TEXT NOT NULL, proof_id TEXT NOT NULL, event_type TEXT NOT NULL CHECK(event_type IN ('residence','household','appointment','leave','attendance','life-state')),
 world_version INTEGER NOT NULL CHECK(world_version>0), world_ms INTEGER NOT NULL CHECK(world_ms>=0), expected_revision INTEGER NOT NULL CHECK(expected_revision>=1),
 revision INTEGER NOT NULL CHECK(revision=expected_revision+1), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),
 prior_state_hash TEXT NOT NULL CHECK(length(prior_state_hash)=64), next_state_json TEXT NOT NULL CHECK(json_valid(next_state_json)), next_state_hash TEXT NOT NULL CHECK(length(next_state_hash)=64),
 PRIMARY KEY(epoch_id,epoch_at,request_id), UNIQUE(epoch_id,epoch_at,ordinal,revision), UNIQUE(epoch_id,epoch_at,proof_id),
 FOREIGN KEY(epoch_id,epoch_at,ordinal) REFERENCES society_pop_members(epoch_id,epoch_at,ordinal)
);
CREATE INDEX IF NOT EXISTS society_pop_event_member_rev ON society_pop_events(epoch_id,epoch_at,ordinal,revision DESC);
CREATE INDEX IF NOT EXISTS society_pop_members_scope ON society_pop_members(epoch_id,epoch_at,source_kind);
-- Explicit migration approval includes this read-acceleration index on the existing formal entity table.
CREATE INDEX IF NOT EXISTS society_pop_source_cid_idx ON society_entities(json_extract(body,'$.cid')) WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text';
-- Existing source may naturally gain the same CID/initial generation later;
-- a different CID/life means the historical mapping must not authorize current use.
CREATE VIEW IF NOT EXISTS society_pop_legacy_current AS
 SELECT l.*,n.revision current_source_revision FROM society_pop_legacy_identity l JOIN society_entities n ON n.kind='npcs' AND n.entity_id=l.source_key
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(CAST(l.source_key AS INTEGER)/5 AS TEXT)
 WHERE json_type(n.body)='object' AND json_type(f.body)='object' AND n.revision>=l.source_revision
 AND COALESCE(json_extract(n.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(n.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(n.body,'$.incident.stage'),'')<>'dead'
 AND (json_type(n.body,'$.cid') IN ('null') OR json_type(n.body,'$.cid') IS NULL OR (json_type(n.body,'$.cid')='text' AND json_extract(n.body,'$.cid')=l.cid))
 AND (json_type(n.body,'$.generation') IN ('null') OR json_type(n.body,'$.generation') IS NULL OR (json_type(n.body,'$.generation')='integer' AND json_extract(n.body,'$.generation')=l.generation))
 AND (l.existing_cid IS NULL OR json_extract(n.body,'$.cid')=l.existing_cid)
 AND (l.existing_generation IS NULL OR json_extract(n.body,'$.generation')=l.existing_generation)
 AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=l.cid)=
 CASE WHEN json_type(n.body,'$.cid')='text' THEN 1 ELSE 0 END;
CREATE TRIGGER IF NOT EXISTS society_pop_legacy_admit_guard BEFORE INSERT ON society_pop_legacy_identity BEGIN
 SELECT RAISE(ABORT,'formal_pop_legacy_proof_conflict') WHERE
  NOT EXISTS(SELECT 1 FROM society_pop_registry_meta m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at)
  OR NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2)
  OR NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
   AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=NEW.epoch_id AND e.world_ms=NEW.epoch_at)
  OR NOT EXISTS(SELECT 1 FROM society_pop_legacy_proofs p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.proof_id=NEW.proof_id AND p.source_key=NEW.source_key
   AND p.world_version=NEW.world_version AND p.source_revision=NEW.source_revision AND p.cid=NEW.cid AND p.generation=NEW.generation AND p.payload_hash=NEW.payload_hash AND p.authority_domain='formal-legacy-identity' AND p.approval_id=NEW.approval_id AND p.consumed_request IS NULL AND EXISTS(SELECT 1 FROM users u WHERE u.id=p.operator_uid));
 SELECT RAISE(ABORT,'formal_pop_legacy_source_conflict') WHERE
  NEW.source_key='32' OR CAST(CAST(NEW.source_key AS INTEGER) AS TEXT)<>NEW.source_key OR CAST(NEW.source_key AS INTEGER)<0
  OR NOT EXISTS(SELECT 1 FROM society_entities n JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(CAST(NEW.source_key AS INTEGER)/5 AS TEXT)
   WHERE n.kind='npcs' AND n.entity_id=NEW.source_key AND n.revision=NEW.source_revision AND json_type(n.body)='object' AND json_type(f.body)='object'
   AND json_type(f.body,'$.city')='integer' AND json_extract(f.body,'$.city') BETWEEN 0 AND 62
   AND json_type(f.body,'$.sector')='integer' AND json_extract(f.body,'$.sector') BETWEEN 0 AND 11
   AND (CAST(NEW.source_key AS INTEGER)>=3780 OR (json_extract(f.body,'$.city')=CAST(NEW.source_key AS INTEGER)/60 AND json_extract(f.body,'$.sector')=(CAST(NEW.source_key AS INTEGER)/5)%12))
   AND COALESCE(json_extract(n.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(n.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(n.body,'$.incident.stage'),'')<>'dead'
   AND ((NEW.existing_cid IS NULL AND (json_type(n.body,'$.cid') IS NULL OR json_type(n.body,'$.cid')='null')) OR
     (NEW.existing_cid=NEW.cid AND json_type(n.body,'$.cid')='text' AND json_extract(n.body,'$.cid')=NEW.cid))
   AND ((NEW.existing_generation IS NULL AND (json_type(n.body,'$.generation') IS NULL OR json_type(n.body,'$.generation')='null') AND NEW.generation=1 AND NEW.generation_approval_receipt IS NOT NULL) OR
     (NEW.existing_generation=NEW.generation AND json_type(n.body,'$.generation')='integer' AND json_extract(n.body,'$.generation')=NEW.generation)))
  OR (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=NEW.cid)<>CASE WHEN NEW.existing_cid IS NULL THEN 0 ELSE 1 END
  OR EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND ((m.cid=NEW.cid AND (m.source_kind<>'legacy-npc' OR m.source_key<>NEW.source_key)) OR
   (m.source_kind='legacy-npc' AND m.source_key=NEW.source_key AND (m.cid<>NEW.cid OR m.generation<>NEW.generation))));
END;
CREATE TRIGGER IF NOT EXISTS society_pop_legacy_admit_commit AFTER INSERT ON society_pop_legacy_identity BEGIN
 UPDATE society_pop_legacy_proofs SET consumed_request=NEW.request_id WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND proof_id=NEW.proof_id AND consumed_request IS NULL;
END;
CREATE TRIGGER IF NOT EXISTS society_pop_admit_guard BEFORE INSERT ON society_pop_members BEGIN
 SELECT RAISE(ABORT,'formal_pop_admission_conflict') WHERE
  NEW.revision<>1 OR NEW.last_request IS NOT NULL OR
  NOT EXISTS(SELECT 1 FROM society_pop_registry_meta x WHERE x.epoch_id=NEW.epoch_id AND x.epoch_at=NEW.epoch_at) OR
  NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2) OR
  NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
   AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) x WHERE x.request_id=NEW.epoch_id AND x.world_ms=NEW.epoch_at) OR
  NOT EXISTS(SELECT 1 FROM society_pop_authority_proofs p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.proof_id=NEW.admission_proof AND p.kind='admit'
    AND p.ordinal=NEW.ordinal AND p.cid=NEW.cid AND p.generation=NEW.generation AND p.expected_revision=0 AND p.world_version=NEW.world_version AND p.payload_hash=NEW.registration_hash
    AND p.consumed_request IS NULL AND p.authority_domain=CASE WHEN NEW.source_kind='generated-npc' THEN 'formal-generated-admission' ELSE 'formal-civil-admission' END);
 SELECT RAISE(ABORT,'formal_pop_source_conflict') WHERE
 EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=NEW.epoch_id AND l.epoch_at=NEW.epoch_at AND l.cid=NEW.cid AND (NEW.source_kind<>'legacy-npc' OR l.source_key<>NEW.source_key))
 OR (NEW.source_kind='legacy-npc' AND EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=NEW.epoch_id AND l.epoch_at=NEW.epoch_at AND l.source_key=NEW.source_key AND (l.cid<>NEW.cid OR l.generation<>NEW.generation)))
 OR (NEW.source_kind='generated-npc' AND (NEW.source_key<>NEW.population_ref OR NEW.source_revision<>0 OR NEW.generation<>1 OR
  EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=NEW.cid)))
 OR (NEW.source_kind IN ('legacy-npc','player') AND (
  (NEW.source_kind='legacy-npc' AND (NEW.source_key='32' OR CAST(CAST(NEW.source_key AS INTEGER) AS TEXT)<>NEW.source_key OR CAST(NEW.source_key AS INTEGER)<0))
  OR (NEW.source_kind='player' AND NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.source_key))
  OR NOT (
   (NEW.source_kind='legacy-npc' AND EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=NEW.epoch_id AND l.epoch_at=NEW.epoch_at AND l.source_key=NEW.source_key AND l.cid=NEW.cid AND l.generation=NEW.generation AND l.current_source_revision=NEW.source_revision))
   OR (EXISTS(SELECT 1 FROM society_entities e WHERE e.kind=CASE WHEN NEW.source_kind='player' THEN 'people' ELSE 'npcs' END AND e.entity_id=NEW.source_key AND e.revision=NEW.source_revision
      AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=NEW.cid AND json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=NEW.generation
      AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased')
       AND (SELECT count(*) FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=NEW.cid)=1)
  )));
END;
CREATE TRIGGER IF NOT EXISTS society_pop_admit_consume AFTER INSERT ON society_pop_members BEGIN
 UPDATE society_pop_registry_meta SET materialized_count=materialized_count+1,generated_count=generated_count+CASE WHEN NEW.source_kind='generated-npc' THEN 1 ELSE 0 END WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at;
 UPDATE society_pop_authority_proofs SET consumed_request='admit:'||NEW.registration_request WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND proof_id=NEW.admission_proof AND consumed_request IS NULL;
END;
CREATE TRIGGER IF NOT EXISTS society_pop_event_guard BEFORE INSERT ON society_pop_events BEGIN
 SELECT RAISE(ABORT,'formal_pop_event_conflict') WHERE
  NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=NEW.epoch_id AND m.epoch_at=NEW.epoch_at AND m.ordinal=NEW.ordinal
    AND m.cid=NEW.cid AND m.generation=NEW.generation AND m.revision=NEW.expected_revision AND m.state_hash=NEW.prior_state_hash AND m.last_world_ms<=NEW.world_ms
    AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.cid=m.cid AND (m.source_kind<>'legacy-npc' OR l.source_key<>m.source_key))
    AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND m.source_kind='legacy-npc' AND l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation))
    AND (m.source_kind<>'player' OR EXISTS(SELECT 1 FROM users u WHERE u.id=m.source_key))
    AND ((m.source_kind='generated-npc' AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid))
     OR (m.source_kind='legacy-npc' AND EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation))
     OR (m.source_kind IN ('legacy-npc','player') AND EXISTS(SELECT 1 FROM society_entities s WHERE s.kind=CASE WHEN m.source_kind='player' THEN 'people' ELSE 'npcs' END AND s.entity_id=m.source_key
      AND json_extract(s.body,'$.cid')=m.cid AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased')
      AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1))) OR
  NOT EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')>=NEW.world_ms) OR
  NOT EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
   AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) x WHERE x.request_id=NEW.epoch_id AND x.world_ms=NEW.epoch_at) OR
  NOT EXISTS(SELECT 1 FROM society_pop_authority_proofs p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.proof_id=NEW.proof_id AND p.kind='event'
    AND p.ordinal=NEW.ordinal AND p.cid=NEW.cid AND p.generation=NEW.generation AND p.expected_revision=NEW.expected_revision AND p.world_version=NEW.world_version AND p.payload_hash=NEW.payload_hash
    AND p.consumed_request IS NULL AND p.authority_domain=CASE NEW.event_type WHEN 'residence' THEN 'formal-residence' WHEN 'household' THEN 'formal-household' WHEN 'appointment' THEN 'formal-employment' WHEN 'leave' THEN 'formal-employment' WHEN 'attendance' THEN 'formal-attendance' ELSE 'formal-lifecycle' END);
END;
CREATE TRIGGER IF NOT EXISTS society_pop_event_commit AFTER INSERT ON society_pop_events BEGIN
 UPDATE society_pop_registry_meta SET event_count=event_count+1 WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at;
 UPDATE society_pop_members SET revision=NEW.revision,current_json=NEW.next_state_json,state_hash=NEW.next_state_hash,last_world_ms=NEW.world_ms,last_request=NEW.request_id,world_version=NEW.world_version
 WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND ordinal=NEW.ordinal AND revision=NEW.expected_revision;
 UPDATE society_pop_authority_proofs SET consumed_request='event:'||NEW.request_id WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND proof_id=NEW.proof_id AND consumed_request IS NULL;
END;


