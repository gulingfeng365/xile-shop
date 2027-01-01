-- REVIEW ONLY. Do not execute without separate approval; Stage A alone was approved.
-- Exact current old trigger source hashes are in preflight evidence.
CREATE VIEW world63_selected_hold_conversion_source_v2 AS
WITH current_epoch AS (
 SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
), approval_receipts AS (
 SELECT actor,request_id,version,world_ms,delta,CASE WHEN json_valid(command) THEN command END AS approval_json
 FROM society_receipts WHERE delta=0
)
SELECT h.hold_id holdId,h.offer_id offerId,h.epoch_id epochId,h.epoch_at epochAt,h.target_ordinal ordinal,h.target_cid cid,h.generation generation,h.firm_key firmKey,h.site_id siteId,h.shift_start shiftStart,h.shift_end shiftEnd,h.amount amount,
 h.scope_json holdScope,h.proofs_json holdProofs,h.firm_revision holdFirmRevision,h.world_version holdWorldVersion,h.world_ms holdWorldMs,
 j.request_id choiceId,j.role_key roleKey,j.role_index roleIndex,j.employer_id employerId,j.qualification_receipt qualificationReceipt,j.worksite_receipt worksiteReceipt,j.budget_receipt budgetReceipt,
 p.principal_key principalKey,m.revision memberRevision,m.current_json memberBody,json_extract(m.current_json,'$.occupation.assignmentId') assignmentId,
 f.revision firmRevision,f.body firmBody,w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,
 a.actor ownerUid,a.request_id approvalId,a.version approvalVersion,a.world_ms approvalWorldMs,a.approval_json approvalBody,
 json_extract(a.approval_json,'$.reservationId') reservationId,
 json_extract(a.approval_json,'$.quoteReceipt') quoteReceipt,json_extract(a.approval_json,'$.quoteHash') quoteHash,
 json_extract(a.approval_json,'$.policyReceipt') policyReceipt,json_extract(a.approval_json,'$.policyHash') policyHash
FROM world63_formal_vacancy_hold_v1 h
 JOIN world63_formal_job_choice_receipts j ON j.epoch_id=h.epoch_id AND j.epoch_at=h.epoch_at AND j.post_receipt=h.offer_id AND j.ordinal=h.target_ordinal AND j.cid=h.target_cid AND j.generation=h.generation AND j.firm_key=h.firm_key AND j.site_id=h.site_id AND j.shift_start=h.shift_start AND j.shift_end=h.shift_end AND j.wage_quote=h.amount AND j.outcome='candidate-selected'
 JOIN society_pop_members m ON m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND m.ordinal=h.target_ordinal AND m.cid=h.target_cid AND m.generation=h.generation
 JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=h.firm_key
 CROSS JOIN society_world w CROSS JOIN current_epoch e
 JOIN json_each(f.body,'$.formalPopPosts') post
 JOIN approval_receipts a ON a.actor=json_extract(post.value,'$.employerUid') AND a.version=w.version AND a.world_ms=json_extract(w.body,'$.now')
WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND h.epoch_id=e.request_id AND h.epoch_at=e.world_ms
 AND h.world_version<=j.world_version AND j.world_version<=w.version AND h.firm_revision<=f.revision
 AND json_extract(w.body,'$.now')<=h.shift_start AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
 AND json_extract(m.current_json,'$.occupation.employerId')=j.employer_id AND json_extract(m.current_json,'$.occupation.roleKey')=j.role_key
 AND json_type(m.current_json,'$.occupation.assignmentId')='text' AND length(json_extract(m.current_json,'$.occupation.assignmentId'))>0
 AND json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.sealed'),0)=0 AND json_type(f.body,'$.cash')='integer'
 AND json_extract(post.value,'$.requestId')=h.offer_id AND json_extract(post.value,'$.ordinal')=h.target_ordinal AND json_extract(post.value,'$.roleKey')=j.role_key AND json_extract(post.value,'$.siteId')=h.site_id AND json_extract(post.value,'$.shiftStart')=h.shift_start AND json_extract(post.value,'$.shiftEnd')=h.shift_end AND json_extract(post.value,'$.budgetPlan.amount')=h.amount
 AND json_extract(h.scope_json,'$.holdId')=h.hold_id AND json_extract(h.scope_json,'$.roleKey')=j.role_key AND json_extract(h.scope_json,'$.employerId')=j.employer_id
 AND json_extract(h.scope_json,'$.expiresRealMs')>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND json_extract(h.proofs_json,'$.worksite.payload.receipt')=j.worksite_receipt AND json_extract(h.proofs_json,'$.budget.payload.receipt')=j.budget_receipt
 AND json_extract(h.proofs_json,'$.budget.payload.budgetId')=h.hold_id AND json_extract(h.proofs_json,'$.budget.payload.approvedAvailable')=h.amount
 AND json_extract(a.approval_json,'$.type')='formalNpcWageReserve' AND json_extract(a.approval_json,'$.holdId')=h.hold_id AND json_extract(a.approval_json,'$.choiceId')=j.request_id
 AND json_extract(a.approval_json,'$.epochId')=h.epoch_id AND json_extract(a.approval_json,'$.epochAt')=h.epoch_at AND json_extract(a.approval_json,'$.ordinal')=h.target_ordinal AND json_extract(a.approval_json,'$.cid')=h.target_cid AND json_extract(a.approval_json,'$.generation')=h.generation
 AND json_extract(a.approval_json,'$.principalKey')=p.principal_key AND json_extract(a.approval_json,'$.assignmentId')=json_extract(m.current_json,'$.occupation.assignmentId')
 AND json_extract(a.approval_json,'$.firmKey')=h.firm_key AND json_extract(a.approval_json,'$.firmRevision')=f.revision AND json_extract(a.approval_json,'$.memberRevision')=m.revision
 AND json_extract(a.approval_json,'$.worldVersion')=w.version AND json_extract(a.approval_json,'$.worldMs')=json_extract(w.body,'$.now')
 AND json_extract(a.approval_json,'$.siteId')=h.site_id AND json_extract(a.approval_json,'$.roleKey')=j.role_key AND json_extract(a.approval_json,'$.shiftStart')=h.shift_start AND json_extract(a.approval_json,'$.shiftEnd')=h.shift_end AND json_extract(a.approval_json,'$.amount')=h.amount
 AND json_extract(a.approval_json,'$.unit')='major-v1' AND json_extract(a.approval_json,'$.rule')='P0-PLN-0418'
 AND json_type(a.approval_json,'$.reservationId')='text' AND length(json_extract(a.approval_json,'$.reservationId'))>0
 AND json_type(a.approval_json,'$.policyReceipt')='text' AND length(json_extract(a.approval_json,'$.policyReceipt'))>0 AND length(json_extract(a.approval_json,'$.policyHash'))=64
 AND json_type(a.approval_json,'$.quoteReceipt')='text' AND length(json_extract(a.approval_json,'$.quoteReceipt'))>0 AND length(json_extract(a.approval_json,'$.quoteHash'))=64
 AND json_extract(post.value,'$.budgetPlan.policyReceipt')=json_extract(a.approval_json,'$.policyReceipt') AND json_extract(post.value,'$.budgetPlan.policyHash')=json_extract(a.approval_json,'$.policyHash')
 AND json_extract(post.value,'$.budgetPlan.quoteReceipt')=json_extract(a.approval_json,'$.quoteReceipt') AND json_extract(post.value,'$.budgetPlan.quoteHash')=json_extract(a.approval_json,'$.quoteHash')
 AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z WHERE z.hold_id=h.hold_id)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_revocation_v1 z WHERE z.hold_id=h.hold_id)
 AND NOT EXISTS(SELECT 1 WHERE json_type(f.body,'$.fundedJobOffer')='object' AND (json_extract(f.body,'$.fundedJobOffer.offerId')=h.offer_id OR (json_extract(f.body,'$.fundedJobOffer.siteId')=h.site_id AND json_extract(f.body,'$.fundedJobOffer.shiftStart')<h.shift_end AND h.shift_start<json_extract(f.body,'$.fundedJobOffer.shiftEnd'))));

DROP TRIGGER world63_formal_vacancy_existing_wage_guard_v1;
CREATE TRIGGER world63_formal_vacancy_existing_wage_guard_v1 BEFORE INSERT ON world63_npc_wage_reservations BEGIN
 SELECT RAISE(ABORT,'selected_hold_requires_original_conversion') WHERE EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_v1 h JOIN world63_formal_job_choice_receipts j ON j.epoch_id=h.epoch_id AND j.epoch_at=h.epoch_at AND j.post_receipt=h.offer_id AND j.outcome='candidate-selected' WHERE j.epoch_id=NEW.epoch_id AND j.epoch_at=NEW.epoch_at AND j.request_id=NEW.choice_id AND j.ordinal=NEW.ordinal AND j.cid=NEW.cid AND j.generation=NEW.generation)
 AND (SELECT COUNT(*) FROM world63_selected_hold_conversion_source_v2 v WHERE v.reservationId=NEW.reservation_id AND v.principalKey=NEW.principal_key AND v.epochId=NEW.epoch_id AND v.epochAt=NEW.epoch_at AND v.ordinal=NEW.ordinal AND v.cid=NEW.cid AND v.generation=NEW.generation AND v.choiceId=NEW.choice_id AND v.assignmentId=NEW.assignment_id AND v.firmKey=NEW.firm_key AND v.siteId=NEW.site_id AND v.shiftStart=NEW.shift_start AND v.shiftEnd=NEW.shift_end AND v.amount=NEW.amount AND v.approvalId=NEW.owner_approval_id AND v.worldVersion=NEW.world_version AND v.worldMs=NEW.world_ms AND v.firmRevision=NEW.firm_revision)<>1;
 SELECT RAISE(ABORT,'conflicting_targeted_hold') WHERE EXISTS(
  SELECT 1 FROM world63_formal_vacancy_hold_v1 h WHERE NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z WHERE z.hold_id=h.hold_id)
  AND ((h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.target_ordinal=NEW.ordinal) OR (h.site_id=NEW.site_id AND h.shift_start<NEW.shift_end AND NEW.shift_start<h.shift_end))
  AND NOT EXISTS(SELECT 1 FROM world63_selected_hold_conversion_source_v2 v WHERE v.holdId=h.hold_id AND v.reservationId=NEW.reservation_id AND v.principalKey=NEW.principal_key AND v.epochId=NEW.epoch_id AND v.epochAt=NEW.epoch_at AND v.ordinal=NEW.ordinal AND v.cid=NEW.cid AND v.generation=NEW.generation AND v.choiceId=NEW.choice_id AND v.assignmentId=NEW.assignment_id AND v.firmKey=NEW.firm_key AND v.siteId=NEW.site_id AND v.shiftStart=NEW.shift_start AND v.shiftEnd=NEW.shift_end AND v.amount=NEW.amount AND v.approvalId=NEW.owner_approval_id AND v.worldVersion=NEW.world_version AND v.worldMs=NEW.world_ms AND v.firmRevision=NEW.firm_revision)
 );
 SELECT RAISE(ABORT,'funded_pre_hire_cash_locked') WHERE EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_v1 h WHERE h.firm_key=NEW.firm_key AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z WHERE z.hold_id=h.hold_id)) AND NOT EXISTS(
  SELECT 1 FROM society_entities f WHERE f.kind='firms' AND f.entity_id=NEW.firm_key AND json_type(f.body,'$.cash')='integer'
  AND json_extract(f.body,'$.cash') >= (SELECT COALESCE(SUM(amount),0) FROM world63_formal_vacancy_cash_obligations_v1 z WHERE z.firm_key=NEW.firm_key)
  + CASE WHEN EXISTS(SELECT 1 FROM world63_selected_hold_conversion_source_v2 v WHERE v.reservationId=NEW.reservation_id AND v.principalKey=NEW.principal_key AND v.epochId=NEW.epoch_id AND v.epochAt=NEW.epoch_at AND v.ordinal=NEW.ordinal AND v.cid=NEW.cid AND v.generation=NEW.generation AND v.choiceId=NEW.choice_id AND v.assignmentId=NEW.assignment_id AND v.firmKey=NEW.firm_key AND v.siteId=NEW.site_id AND v.shiftStart=NEW.shift_start AND v.shiftEnd=NEW.shift_end AND v.amount=NEW.amount AND v.approvalId=NEW.owner_approval_id AND v.worldVersion=NEW.world_version AND v.worldMs=NEW.world_ms AND v.firmRevision=NEW.firm_revision) THEN 0 ELSE NEW.amount END
 );
END;

DROP TRIGGER world63_formal_vacancy_release_guard_v1;
CREATE TRIGGER world63_formal_vacancy_release_guard_v1 BEFORE INSERT ON world63_formal_vacancy_hold_release_v1 BEGIN
 -- Original #986 expiry/no-selection branch preserved verbatim.
 SELECT RAISE(ABORT,'funded_hold_release_requires_no_selection_or_original_conversion') WHERE NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_v1 h CROSS JOIN society_world w WHERE h.hold_id=NEW.hold_id AND w.singleton=1 AND w.version=NEW.world_version AND json_extract(w.body,'$.now')=NEW.world_ms AND NEW.world_ms>=h.shift_end AND NOT EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts c WHERE c.epoch_id=h.epoch_id AND c.epoch_at=h.epoch_at AND c.post_receipt=h.offer_id AND c.outcome='candidate-selected'))
 AND NOT EXISTS(SELECT 1 FROM world63_selected_hold_conversion_source_v2 v JOIN world63_npc_wage_reservations r ON v.reservationId=r.reservation_id AND v.principalKey=r.principal_key AND v.epochId=r.epoch_id AND v.epochAt=r.epoch_at AND v.ordinal=r.ordinal AND v.cid=r.cid AND v.generation=r.generation AND v.choiceId=r.choice_id AND v.assignmentId=r.assignment_id AND v.firmKey=r.firm_key AND v.siteId=r.site_id AND v.shiftStart=r.shift_start AND v.shiftEnd=r.shift_end AND v.amount=r.amount AND v.approvalId=r.owner_approval_id AND v.worldVersion=r.world_version AND v.worldMs=r.world_ms AND v.firmRevision=r.firm_revision WHERE v.holdId=NEW.hold_id AND v.approvalId=NEW.approval_receipt AND v.worldVersion=NEW.world_version AND v.worldMs=NEW.world_ms);
END;

-- The selected hold release is made by the original reservation insertion
-- itself, inside that same SQLite statement/transaction. No standalone
-- selected release path, or successful reservation without release.
CREATE TRIGGER world63_selected_hold_convert_after_reservation_v2 AFTER INSERT ON world63_npc_wage_reservations BEGIN
 INSERT INTO world63_formal_vacancy_hold_release_v1(hold_id,approval_receipt,world_version,world_ms)
 SELECT v.holdId,v.approvalId,v.worldVersion,v.worldMs FROM world63_selected_hold_conversion_source_v2 v WHERE v.reservationId=NEW.reservation_id AND v.principalKey=NEW.principal_key AND v.epochId=NEW.epoch_id AND v.epochAt=NEW.epoch_at AND v.ordinal=NEW.ordinal AND v.cid=NEW.cid AND v.generation=NEW.generation AND v.choiceId=NEW.choice_id AND v.assignmentId=NEW.assignment_id AND v.firmKey=NEW.firm_key AND v.siteId=NEW.site_id AND v.shiftStart=NEW.shift_start AND v.shiftEnd=NEW.shift_end AND v.amount=NEW.amount AND v.approvalId=NEW.owner_approval_id AND v.worldVersion=NEW.world_version AND v.worldMs=NEW.world_ms AND v.firmRevision=NEW.firm_revision;
 SELECT RAISE(ABORT,'selected_hold_conversion_incomplete') WHERE EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_v1 h JOIN world63_formal_job_choice_receipts j ON j.epoch_id=h.epoch_id AND j.epoch_at=h.epoch_at AND j.post_receipt=h.offer_id AND j.outcome='candidate-selected' WHERE j.epoch_id=NEW.epoch_id AND j.epoch_at=NEW.epoch_at AND j.request_id=NEW.choice_id AND j.ordinal=NEW.ordinal AND j.cid=NEW.cid AND j.generation=NEW.generation) AND NOT EXISTS(
  SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z JOIN world63_formal_vacancy_hold_v1 h ON h.hold_id=z.hold_id JOIN world63_formal_job_choice_receipts j ON j.epoch_id=h.epoch_id AND j.epoch_at=h.epoch_at AND j.post_receipt=h.offer_id
  WHERE j.epoch_id=NEW.epoch_id AND j.epoch_at=NEW.epoch_at AND j.request_id=NEW.choice_id AND z.approval_receipt=NEW.owner_approval_id AND z.world_version=NEW.world_version AND z.world_ms=NEW.world_ms
 );
END;

-- Wage-only original reserved cash cannot be evaded by deleting the firm
-- or changing its original identity. No existing unpaid obligation = no block.
CREATE TRIGGER npc_reserved_firm_identity_v2 BEFORE UPDATE OF kind,entity_id ON society_entities WHEN OLD.kind='firms' AND (NEW.kind IS NOT OLD.kind OR NEW.entity_id IS NOT OLD.entity_id) BEGIN
 SELECT RAISE(ABORT,'formal_npc_reserved_firm_identity') WHERE EXISTS(SELECT 1 FROM world63_npc_wage_reservations r WHERE r.firm_key=OLD.entity_id AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id) AND NOT EXISTS(SELECT 1 FROM world63_npc_work_completion c JOIN society_npc_economic_authorizations a ON a.proof_id=c.completion_id AND a.kind='npc-wage' AND a.principal_key=r.principal_key AND a.delta=r.amount JOIN society_receipts s ON s.actor=a.principal_key AND s.request_id=a.request_id AND s.delta=r.amount AND s.command='npc-wage' WHERE c.reservation_id=r.reservation_id));
END;
CREATE TRIGGER npc_reserved_firm_delete_v2 BEFORE DELETE ON society_entities WHEN OLD.kind='firms' BEGIN
 SELECT RAISE(ABORT,'formal_npc_reserved_firm_delete') WHERE EXISTS(SELECT 1 FROM world63_npc_wage_reservations r WHERE r.firm_key=OLD.entity_id AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id) AND NOT EXISTS(SELECT 1 FROM world63_npc_work_completion c JOIN society_npc_economic_authorizations a ON a.proof_id=c.completion_id AND a.kind='npc-wage' AND a.principal_key=r.principal_key AND a.delta=r.amount JOIN society_receipts s ON s.actor=a.principal_key AND s.request_id=a.request_id AND s.delta=r.amount AND s.command='npc-wage' WHERE c.reservation_id=r.reservation_id));
END;
