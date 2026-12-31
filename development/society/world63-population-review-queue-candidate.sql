-- Candidate SQLite queue only; never run as a production migration.
-- Requires the independent #849 isolated assessment partition/batch schema.
-- Two dispatchers can read the same empty round. Reject a duplicate
-- identity proof before an immutable batch advances either partition.
CREATE UNIQUE INDEX formal_review_queue_candidate_identity_once
 ON formal_assessment_batch(campaign_id,json_extract(summary_json,'$.identityBatchReceipt'));
CREATE TABLE formal_review_queue_candidate (
 campaign_id TEXT PRIMARY KEY, config_json TEXT NOT NULL CHECK(json_valid(config_json)),
 cursor_json TEXT NOT NULL CHECK(json_valid(cursor_json)),
 revision INTEGER NOT NULL CHECK(revision>=0), last_request TEXT, last_reviewed INTEGER NOT NULL CHECK(last_reviewed>=0)
);
CREATE TRIGGER formal_review_queue_candidate_initial BEFORE INSERT ON formal_review_queue_candidate BEGIN
 SELECT RAISE(ABORT,'queue_initial_cursor') WHERE NEW.revision<>0 OR NEW.last_request IS NOT NULL OR NEW.last_reviewed<>0 OR json_extract(NEW.cursor_json,'$.reviewed') IS NOT 0 OR json_array_length(NEW.cursor_json,'$.offsets') IS NOT 296 OR EXISTS(SELECT 1 FROM json_each(NEW.cursor_json,'$.offsets') WHERE value IS NOT 0);
END;
CREATE TRIGGER formal_review_queue_candidate_advance BEFORE UPDATE ON formal_review_queue_candidate BEGIN
 SELECT RAISE(ABORT,'queue_immutable_or_revision') WHERE NEW.campaign_id<>OLD.campaign_id OR NEW.config_json<>OLD.config_json OR NEW.revision<>OLD.revision+1 OR NEW.last_request IS NULL OR NEW.last_request IS OLD.last_request OR NEW.last_reviewed<=0 OR NEW.last_reviewed>2000000 OR json_extract(NEW.cursor_json,'$.reviewed') IS NOT json_extract(OLD.cursor_json,'$.reviewed')+NEW.last_reviewed OR json_extract(NEW.cursor_json,'$.scopeHash') IS NOT json_extract(OLD.cursor_json,'$.scopeHash') OR json_extract(NEW.cursor_json,'$.epochId') IS NOT json_extract(OLD.cursor_json,'$.epochId') OR json_extract(NEW.cursor_json,'$.epochAt') IS NOT json_extract(OLD.cursor_json,'$.epochAt') OR json_array_length(NEW.cursor_json,'$.offsets') IS NOT 296;
 SELECT RAISE(ABORT,'queue_checkpoint_total_mismatch') WHERE json_extract(NEW.cursor_json,'$.reviewed') IS NOT (SELECT COALESCE(SUM(count),0) FROM formal_assessment_batch WHERE campaign_id=NEW.campaign_id);
 SELECT RAISE(ABORT,'queue_checkpoint_district_mismatch') WHERE EXISTS(
  SELECT 1 FROM (SELECT json_extract(value,'$.originDistrict') district,ROW_NUMBER() OVER(ORDER BY json_extract(value,'$.ordinalFirst'))-1 idx FROM json_each(NEW.config_json,'$.scope.districts')) d
  LEFT JOIN json_each(NEW.cursor_json,'$.offsets') o ON CAST(o.key AS INTEGER)=d.idx
  LEFT JOIN (SELECT origin_district,SUM(processed) total FROM formal_assessment_partition WHERE campaign_id=NEW.campaign_id GROUP BY origin_district) p ON p.origin_district=d.district
  WHERE o.value IS NOT COALESCE(p.total,0)
 );
END;
CREATE TRIGGER formal_review_queue_candidate_no_delete BEFORE DELETE ON formal_review_queue_candidate BEGIN SELECT RAISE(ABORT,'queue_immutable'); END;
