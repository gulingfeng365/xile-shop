-- Run on the owner's draft DB, after assembly-owner-draft-lists.sql.
-- The trusted draft Worker checks the authoritative World registry via service binding;
-- these rows remain strictly non-operational and never mint signed ballot choices.
DROP TRIGGER IF EXISTS xile_chamber_owner_list_validate;
CREATE TRIGGER xile_chamber_owner_list_validate BEFORE INSERT ON xile_chamber_owner_list_revision
BEGIN
 SELECT RAISE(ABORT,'list_draft_not_found') WHERE NOT EXISTS(
  SELECT 1 FROM xile_chamber_owner_draft_revision p WHERE p.owner_uid=NEW.owner_uid AND p.draft_id=NEW.draft_id);
 SELECT RAISE(ABORT,'list_revision_stale') WHERE NEW.revision<>(
  SELECT COALESCE(MAX(p.revision),0)+1 FROM xile_chamber_owner_list_revision p
  WHERE p.owner_uid=NEW.owner_uid AND p.draft_id=NEW.draft_id AND p.tier=NEW.tier AND p.territory_id=NEW.territory_id);
 SELECT RAISE(ABORT,'list_unknown_party')
 WHERE EXISTS(SELECT 1 FROM json_each(NEW.party_lists) p WHERE
  json_type(p.value,'$.partyId') IS NOT 'text' OR
  (json_extract(p.value,'$.partyId') NOT IN ('democratic-alliance','social-democratic','conservative') AND
   (length(json_extract(p.value,'$.partyId'))<>42 OR substr(json_extract(p.value,'$.partyId'),1,6)<>'party-' OR
    substr(json_extract(p.value,'$.partyId'),7) GLOB '*[^0-9a-f-]*')) OR
  json_type(p.value,'$.candidates') IS NOT 'array')
 OR EXISTS(SELECT 1 FROM json_each(NEW.party_lists) p GROUP BY json_extract(p.value,'$.partyId') HAVING count(*)>1);
END;
