-- Election D1 only. This ledger pins prospective C38 policy memory to real
-- official certification records and the signed, prepublication world cutoff.
-- Keep the existing memory archive and historical game activity untouched.
CREATE TABLE IF NOT EXISTS xile_c38_official_memory_seals(
 generation INTEGER PRIMARY KEY CHECK(generation BETWEEN 1 AND 2147483647),
 election_id TEXT NOT NULL UNIQUE REFERENCES xile_ref_national_fences(election_id),
 memory_root TEXT NOT NULL UNIQUE REFERENCES xile_c38_signed_political_memory(memory_root),
 previous_root TEXT REFERENCES xile_c38_official_memory_seals(memory_root),
 scope_digest TEXT NOT NULL CHECK(length(scope_digest)=64 AND scope_digest NOT GLOB '*[^a-f0-9]*'),
 coverage_digest TEXT NOT NULL UNIQUE CHECK(length(coverage_digest)=64 AND coverage_digest NOT GLOB '*[^a-f0-9]*'),
 basis_digest TEXT NOT NULL CHECK(length(basis_digest)=64 AND basis_digest NOT GLOB '*[^a-f0-9]*'),
 origin_world_ms INTEGER NOT NULL CHECK(origin_world_ms BETWEEN 1767225600000 AND 253402271999999),
 cutoff_world_ms INTEGER NOT NULL CHECK(cutoff_world_ms BETWEEN origin_world_ms AND 253402271999999),
 certificate_count INTEGER NOT NULL CHECK(certificate_count BETWEEN 0 AND 300),
 outcome_count INTEGER NOT NULL CHECK(outcome_count BETWEEN 0 AND 8192),
 CHECK((generation=1 AND previous_root IS NULL) OR (generation>1 AND previous_root IS NOT NULL))
) STRICT;
CREATE TRIGGER IF NOT EXISTS xile_c38_official_memory_insert BEFORE INSERT ON xile_c38_official_memory_seals BEGIN
 SELECT RAISE(ABORT,'stale or incomplete official political memory') WHERE
  EXISTS(SELECT 1 FROM xile_c38_official_memory_seals o WHERE o.generation=NEW.generation OR o.election_id=NEW.election_id
   OR o.memory_root=NEW.memory_root OR o.coverage_digest=NEW.coverage_digest)
  OR NEW.generation<>(SELECT coalesce(max(generation)+1,1) FROM xile_c38_official_memory_seals)
  OR (NEW.generation>1 AND NOT EXISTS(SELECT 1 FROM xile_c38_official_memory_seals o WHERE o.generation=NEW.generation-1
     AND o.memory_root=NEW.previous_root AND o.scope_digest=NEW.scope_digest AND o.origin_world_ms=NEW.origin_world_ms
     AND o.cutoff_world_ms<=NEW.cutoff_world_ms))
  OR NOT EXISTS(SELECT 1 FROM xile_ref_national_fences f
   JOIN xile_ref_national_lifecycle l ON l.election_id=f.election_id AND l.basis_digest=f.basis_digest
   JOIN civic_elections c ON c.id=f.election_id
   JOIN xile_c38_signed_political_memory r ON r.memory_root=NEW.memory_root
   WHERE f.election_id=NEW.election_id AND f.basis_digest=NEW.basis_digest AND c.kind='referendum'
   AND c.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
   AND json_extract(f.fence_json,'$.cutoffWorldMs')=NEW.cutoff_world_ms AND r.cutoff_world_ms=NEW.cutoff_world_ms
   AND json_extract(f.fence_json,'$.clockRevision')=r.clock_revision
   AND json_extract(r.bundle_json,'$.manifest.generation')=NEW.generation
   AND json_extract(r.bundle_json,'$.manifest.previousRoot') IS NEW.previous_root
   AND json_array_length(r.bundle_json,'$.manifest.events')=NEW.outcome_count
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=f.election_id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=f.election_id))
  OR NEW.certificate_count<>(SELECT count(*) FROM xile_ref_certificate c JOIN xile_new_referendum e ON e.id=c.election_id
    WHERE e.rule='xile-next-referendum-equal-v1' AND c.election_id GLOB 'c38-ref-*'
    AND c.certified_at_game_ms BETWEEN NEW.origin_world_ms AND NEW.cutoff_world_ms);
END;
CREATE TRIGGER IF NOT EXISTS xile_c38_official_memory_no_update BEFORE UPDATE ON xile_c38_official_memory_seals
BEGIN SELECT RAISE(ABORT,'immutable official political memory'); END;
CREATE TRIGGER IF NOT EXISTS xile_c38_official_memory_no_delete BEFORE DELETE ON xile_c38_official_memory_seals
BEGIN SELECT RAISE(ABORT,'immutable official political memory'); END;
