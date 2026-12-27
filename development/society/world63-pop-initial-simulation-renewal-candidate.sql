-- Additive expiry-renewal journal only. Separate explicit migration and independent owner renewal authorization required. No state replay.
CREATE TABLE world63_pop_initial_simulation_renewal_v1(
 job_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_job_v1(job_id),
 scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),
 prior_scope_digest TEXT NOT NULL UNIQUE CHECK(length(prior_scope_digest)=64),
 renewal_approval_receipt TEXT NOT NULL UNIQUE CHECK(length(renewal_approval_receipt) BETWEEN 1 AND 128),
 manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),
 issued_real_ms INTEGER NOT NULL CHECK(issued_real_ms>0),
 expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms AND expires_real_ms-issued_real_ms<=21600000),
 registered_real_ms INTEGER NOT NULL CHECK(registered_real_ms>=issued_real_ms AND registered_real_ms<expires_real_ms),
 PRIMARY KEY(job_id,scope_digest)
);
CREATE TABLE world63_pop_initial_simulation_termination_v1(
 job_id TEXT PRIMARY KEY REFERENCES world63_pop_initial_simulation_job_v1(job_id),
 termination_receipt TEXT NOT NULL UNIQUE CHECK(length(termination_receipt) BETWEEN 1 AND 128),
 terminated_real_ms INTEGER NOT NULL CHECK(terminated_real_ms>0)
);
CREATE TRIGGER world63_pop_init_renewal_guard BEFORE INSERT ON world63_pop_initial_simulation_renewal_v1 BEGIN
 SELECT RAISE(ABORT,'revoked or terminated initialization cannot renew') WHERE EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=NEW.job_id) OR EXISTS(SELECT 1 FROM world63_pop_initial_simulation_termination_v1 z WHERE z.job_id=NEW.job_id);
 SELECT RAISE(ABORT,'renewal prior scope or real window mismatch') WHERE NOT EXISTS(
  SELECT 1 FROM world63_pop_initial_simulation_job_v1 j WHERE j.job_id=NEW.job_id
   AND coalesce((SELECT x.scope_digest FROM world63_pop_initial_simulation_renewal_v1 x WHERE x.job_id=j.job_id ORDER BY x.issued_real_ms DESC LIMIT 1),j.scope_digest)=NEW.prior_scope_digest
   AND NEW.issued_real_ms>=coalesce((SELECT x.expires_real_ms FROM world63_pop_initial_simulation_renewal_v1 x WHERE x.job_id=j.job_id ORDER BY x.issued_real_ms DESC LIMIT 1),json_extract(j.manifest_json,'$.expiresRealMs'))
   AND json_extract(NEW.manifest_json,'$.jobId')=j.job_id AND json_extract(NEW.manifest_json,'$.scopeDigest')=NEW.scope_digest
   AND json_extract(NEW.manifest_json,'$.priorScopeDigest')=NEW.prior_scope_digest AND json_extract(NEW.manifest_json,'$.renewalApprovalReceipt')=NEW.renewal_approval_receipt
   AND json_extract(NEW.manifest_json,'$.issuedRealMs')=NEW.issued_real_ms AND json_extract(NEW.manifest_json,'$.expiresRealMs')=NEW.expires_real_ms
   AND json_extract(NEW.manifest_json,'$.initializationApprovalReceipt')=json_extract(j.manifest_json,'$.initializationApprovalReceipt')
   AND json_extract(NEW.manifest_json,'$.migrationApprovalReceipt')=json_extract(j.manifest_json,'$.migrationApprovalReceipt')
   AND NEW.renewal_approval_receipt<>json_extract(j.manifest_json,'$.initializationApprovalReceipt') AND NEW.renewal_approval_receipt<>json_extract(j.manifest_json,'$.migrationApprovalReceipt')
   AND json_extract(NEW.manifest_json,'$.formalDatabaseHash')=json_extract(j.manifest_json,'$.formalDatabaseHash')
   AND json_extract(NEW.manifest_json,'$.approvedCount')=j.approved_count
   AND json_extract(NEW.manifest_json,'$.epochId')=json_extract(j.manifest_json,'$.epochId') AND json_extract(NEW.manifest_json,'$.epochAt')=json_extract(j.manifest_json,'$.epochAt')
   AND json_extract(NEW.manifest_json,'$.manifestId')=json_extract(j.manifest_json,'$.manifestId') AND json_extract(NEW.manifest_json,'$.sourceIdentityRoot')=json_extract(j.manifest_json,'$.sourceIdentityRoot')
   AND json_extract(NEW.manifest_json,'$.allocationHash')=json_extract(j.manifest_json,'$.allocationHash') AND json_extract(NEW.manifest_json,'$.baseRangePlanHash')=json_extract(j.manifest_json,'$.baseRangePlanHash')
   AND json_extract(NEW.manifest_json,'$.appendTrancheId')=json_extract(j.manifest_json,'$.appendTrancheId')
   AND json_extract(NEW.manifest_json,'$.ranges')=json_extract(j.manifest_json,'$.ranges'));
END;
CREATE TRIGGER world63_pop_init_renewal_no_update BEFORE UPDATE ON world63_pop_initial_simulation_renewal_v1 BEGIN SELECT RAISE(ABORT,'renewal immutable'); END;
CREATE TRIGGER world63_pop_init_renewal_no_delete BEFORE DELETE ON world63_pop_initial_simulation_renewal_v1 BEGIN SELECT RAISE(ABORT,'renewal immutable'); END;
CREATE TRIGGER world63_pop_init_termination_no_update BEFORE UPDATE ON world63_pop_initial_simulation_termination_v1 BEGIN SELECT RAISE(ABORT,'termination immutable'); END;
CREATE TRIGGER world63_pop_init_termination_no_delete BEFORE DELETE ON world63_pop_initial_simulation_termination_v1 BEGIN SELECT RAISE(ABORT,'termination immutable'); END;
CREATE TRIGGER world63_pop_init_termination_partition_guard BEFORE INSERT ON world63_pop_initial_simulation_partition_v1 WHEN EXISTS(SELECT 1 FROM world63_pop_initial_simulation_termination_v1 t WHERE t.job_id=NEW.initialization_approval_id) BEGIN SELECT RAISE(ABORT,'initialization job terminated'); END;
CREATE TRIGGER world63_pop_init_termination_wave_guard BEFORE INSERT ON world63_pop_initial_simulation_wave_v1 WHEN EXISTS(SELECT 1 FROM world63_pop_initial_simulation_termination_v1 t WHERE t.job_id=NEW.job_id) BEGIN SELECT RAISE(ABORT,'initialization job terminated'); END;
