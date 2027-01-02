-- REVIEW ONLY. No production migration run. One coordination row; NOT a second queue or ledger.
CREATE TABLE world63_official_release_gate_v1 (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 revision INTEGER NOT NULL CHECK(revision>=1),
 phase TEXT NOT NULL CHECK(phase IN ('idle','held','external-pending','external-observed')),
 current_json TEXT NOT NULL CHECK(json_valid(current_json) AND json_type(current_json) IS 'object' AND json_type(current_json,'$.deploymentId') IS 'text' AND json_type(current_json,'$.versionId') IS 'text' AND json_type(current_json,'$.modulesHash') IS 'text' AND json_type(current_json,'$.entryModuleHash') IS 'text' AND json_type(current_json,'$.runtimeModuleHash') IS 'text' AND json_type(current_json,'$.workerModuleHash') IS 'text' AND json_type(current_json,'$.formalDbId') IS 'text' AND json_type(current_json,'$.bindingCount') IS 'integer' AND json_type(current_json,'$.moduleCount') IS 'integer' AND json_type(current_json,'$.bindingTopologyHash') IS 'text' AND json_type(current_json,'$.scriptEtag') IS 'text'),
 operation TEXT CHECK(operation IS NULL OR operation IN ('activate','rollback','map-authority')),
 lease_hash TEXT CHECK(lease_hash IS NULL OR (length(lease_hash)=64 AND lease_hash NOT GLOB '*[^0-9a-f]*')),
 approval_hash TEXT CHECK(approval_hash IS NULL OR (length(approval_hash)=64 AND approval_hash NOT GLOB '*[^0-9a-f]*')),
 release_approval_id TEXT,
 release_approval_hash TEXT CHECK(release_approval_hash IS NULL OR (length(release_approval_hash)=64 AND release_approval_hash NOT GLOB '*[^0-9a-f]*')),
 queue_receipt TEXT,
 expected_json TEXT CHECK(expected_json IS NULL OR (json_valid(expected_json) AND json_type(expected_json) IS 'object' AND json_type(expected_json,'$.versionId') IS 'text' AND json_type(expected_json,'$.modulesHash') IS 'text' AND json_type(expected_json,'$.entryModuleHash') IS 'text' AND json_type(expected_json,'$.runtimeModuleHash') IS 'text' AND json_type(expected_json,'$.workerModuleHash') IS 'text' AND json_type(expected_json,'$.formalDbId') IS 'text' AND json_type(expected_json,'$.bindingCount') IS 'integer' AND json_type(expected_json,'$.moduleCount') IS 'integer' AND json_type(expected_json,'$.bindingTopologyHash') IS 'text' AND json_type(expected_json,'$.scriptEtag') IS 'text')),
 observed_json TEXT CHECK(observed_json IS NULL OR (json_valid(observed_json) AND json_type(observed_json) IS 'object' AND json_type(observed_json,'$.deploymentId') IS 'text' AND json_type(observed_json,'$.versionId') IS 'text' AND json_type(observed_json,'$.modulesHash') IS 'text' AND json_type(observed_json,'$.entryModuleHash') IS 'text' AND json_type(observed_json,'$.runtimeModuleHash') IS 'text' AND json_type(observed_json,'$.workerModuleHash') IS 'text' AND json_type(observed_json,'$.formalDbId') IS 'text' AND json_type(observed_json,'$.bindingCount') IS 'integer' AND json_type(observed_json,'$.moduleCount') IS 'integer' AND json_type(observed_json,'$.bindingTopologyHash') IS 'text' AND json_type(observed_json,'$.scriptEtag') IS 'text')),
 expires_real_ms INTEGER,
 last_map_receipt_json TEXT CHECK(last_map_receipt_json IS NULL OR json_valid(last_map_receipt_json)),
 CHECK((phase='idle' AND operation IS NULL AND lease_hash IS NULL AND approval_hash IS NULL AND release_approval_id IS NULL AND release_approval_hash IS NULL AND queue_receipt IS NULL AND expected_json IS NULL AND observed_json IS NULL AND expires_real_ms IS NULL)
 OR (phase!='idle' AND operation IS NOT NULL AND lease_hash IS NOT NULL AND approval_hash IS NOT NULL AND release_approval_id IS NOT NULL AND release_approval_hash IS NOT NULL AND queue_receipt IS NOT NULL AND expected_json IS NOT NULL AND expires_real_ms IS NOT NULL)),
 CHECK((phase='external-observed')=(observed_json IS NOT NULL)),
 CHECK(phase NOT IN ('external-pending','external-observed') OR operation IN ('activate','rollback'))
);
-- SQLite recursive_triggers may be OFF; BEFORE INSERT must independently
-- reject every replacement of the initialized singleton before conflict handling.
CREATE TRIGGER world63_official_release_gate_insert_once_v1 BEFORE INSERT ON world63_official_release_gate_v1
 WHEN EXISTS(SELECT 1 FROM world63_official_release_gate_v1)
 BEGIN SELECT RAISE(ABORT,'official_release_gate_initialization_once'); END;
CREATE TRIGGER world63_official_release_gate_no_delete_v1 BEFORE DELETE ON world63_official_release_gate_v1 BEGIN
 SELECT RAISE(ABORT,'official_release_gate_delete_forbidden');
END;
CREATE TRIGGER world63_official_release_gate_transition_v1 BEFORE UPDATE ON world63_official_release_gate_v1 BEGIN
 SELECT RAISE(ABORT,'official_release_gate_revision') WHERE NEW.singleton IS NOT OLD.singleton OR NEW.revision!=OLD.revision+1;
 SELECT RAISE(ABORT,'official_release_gate_transition') WHERE (
 (OLD.phase='idle' AND NEW.phase='held' AND NEW.current_json=OLD.current_json AND NEW.last_map_receipt_json IS OLD.last_map_receipt_json)
 OR (OLD.phase='held' AND NEW.phase='external-pending' AND OLD.operation IN ('activate','rollback') AND NEW.current_json=OLD.current_json AND NEW.last_map_receipt_json IS OLD.last_map_receipt_json)
 OR (OLD.phase='external-pending' AND NEW.phase='external-observed' AND NEW.current_json=OLD.current_json AND NEW.last_map_receipt_json IS OLD.last_map_receipt_json
     AND json_extract(NEW.observed_json,'$.versionId')=json_extract(OLD.expected_json,'$.versionId')
     AND json_extract(NEW.observed_json,'$.deploymentId')!=json_extract(OLD.current_json,'$.deploymentId')
     AND json_extract(NEW.observed_json,'$.moduleCount')=json_extract(OLD.expected_json,'$.moduleCount')
     AND json_extract(NEW.observed_json,'$.bindingCount')=json_extract(OLD.expected_json,'$.bindingCount')
     AND json_extract(NEW.observed_json,'$.formalDbId')=json_extract(OLD.expected_json,'$.formalDbId')
     AND json_extract(NEW.observed_json,'$.modulesHash')=json_extract(OLD.expected_json,'$.modulesHash')
     AND json_extract(NEW.observed_json,'$.entryModuleHash')=json_extract(OLD.expected_json,'$.entryModuleHash')
     AND json_extract(NEW.observed_json,'$.runtimeModuleHash')=json_extract(OLD.expected_json,'$.runtimeModuleHash')
     AND json_extract(NEW.observed_json,'$.workerModuleHash')=json_extract(OLD.expected_json,'$.workerModuleHash') AND json_extract(NEW.observed_json,'$.bindingTopologyHash')=json_extract(OLD.expected_json,'$.bindingTopologyHash') AND json_extract(NEW.observed_json,'$.scriptEtag')=json_extract(OLD.expected_json,'$.scriptEtag'))
 OR (OLD.phase='external-observed' AND NEW.phase='idle' AND NEW.current_json=OLD.observed_json AND NEW.last_map_receipt_json IS OLD.last_map_receipt_json)
 OR (OLD.phase='held' AND NEW.phase='idle' AND NEW.current_json=OLD.current_json AND NEW.last_map_receipt_json IS OLD.last_map_receipt_json)
 OR (OLD.phase='held' AND OLD.operation='map-authority' AND NEW.phase='idle' AND NEW.current_json=OLD.current_json
     AND NEW.last_map_receipt_json IS NOT OLD.last_map_receipt_json AND json_valid(NEW.last_map_receipt_json)
     AND EXISTS(SELECT 1 FROM society_receipts r JOIN society_world w ON w.singleton=1 AND w.version=r.version
       WHERE r.actor=json_extract(NEW.last_map_receipt_json,'$.actor') AND r.request_id=json_extract(NEW.last_map_receipt_json,'$.requestId')
       AND r.version=json_extract(NEW.last_map_receipt_json,'$.worldVersion') AND r.delta=0
       AND json_valid(r.command) AND json_extract(r.command,'$.authorityDomain')='formal-official-signed-map'
       AND json_extract(r.command,'$.stationApproval.originalReleaseApprovalId')=OLD.release_approval_id
       AND json_extract(r.command,'$.stationApproval.originalReleaseApprovalHash')=OLD.release_approval_hash
       AND json_extract(r.command,'$.stationApproval.deploymentId')=json_extract(OLD.current_json,'$.deploymentId')
       AND json_extract(r.command,'$.stationApproval.entryModuleHash')=json_extract(OLD.current_json,'$.entryModuleHash')
       AND json_extract(r.command,'$.stationApproval.runtimeModuleHash')=json_extract(OLD.current_json,'$.runtimeModuleHash')
       AND json_extract(r.command,'$.stationApproval.workerModuleHash')=json_extract(OLD.current_json,'$.workerModuleHash')
       AND ((json_extract(r.command,'$.source')='original-official-signed-map-release-v2' AND json_extract(r.command,'$.type')='formalSignedMapRelease'
         AND json_extract(w.body,'$.formalSignedMapAuthorityV2.receiptActor')=r.actor AND json_extract(w.body,'$.formalSignedMapAuthorityV2.receiptId')=r.request_id)
        OR (json_extract(r.command,'$.source')='original-signed-map-revocation-v1' AND json_extract(r.command,'$.type')='formalSignedMapReleaseRevocation'
         AND json_type(w.body,'$.formalSignedMapAuthorityV2') IS NULL))))
 ) IS NOT TRUE;
 SELECT RAISE(ABORT,'official_release_gate_scope') WHERE OLD.phase!='idle' AND NEW.phase!='idle' AND
 NOT(NEW.operation IS OLD.operation AND NEW.lease_hash IS OLD.lease_hash AND NEW.approval_hash IS OLD.approval_hash AND NEW.release_approval_id IS OLD.release_approval_id AND NEW.release_approval_hash IS OLD.release_approval_hash AND NEW.queue_receipt IS OLD.queue_receipt AND NEW.expected_json IS OLD.expected_json AND NEW.expires_real_ms IS OLD.expires_real_ms);
END;
-- No initializer embedded: first row must be separately authorized from exact current official 100% readback, no lock or map authority is asserted by this schema.
