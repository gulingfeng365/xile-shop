// Real formal-motion category only. This is NOT ordinary-street, vehicle,
// transit, parked roster, closure coverage, or a collision/renderer grant.
// Existing actual immutable formal heads/receipts are the only authority.
// Moving/unknown/overlaid bodies refuse the category rather than invent a
// swept path from a model schedule. No automatic DDL or production write.
import {regionalReadinessAuthority} from './regional-readiness.mjs';
export const formalStationarySourceCategory='formal-motion';
export const formalStationarySourceOwner='world63-original-formal-stationary-owner-v2';
export const formalStationaryDDL=Object.freeze([
  "CREATE INDEX world63_region_motion_receipt_cell_time_v3 ON world63_formal_motion_receipts(epoch_id,epoch_at,CAST(x/2048 AS INTEGER),CAST(y/2048 AS INTEGER),real_ms) WHERE kind IN ('walk','hold') AND abs(x-x0)+abs(y-y0)<=80",
  "CREATE INDEX world63_region_motion_receipt_exception_time_v3 ON world63_formal_motion_receipts(epoch_id,epoch_at,real_ms) WHERE kind NOT IN ('walk','hold') OR abs(x-x0)+abs(y-y0)>80",
  "CREATE TRIGGER world63_region_motion_receipt_no_replace_v2 BEFORE INSERT ON world63_formal_motion_receipts WHEN EXISTS(SELECT 1 FROM world63_formal_motion_receipts r WHERE r.epoch_id=NEW.epoch_id AND r.epoch_at=NEW.epoch_at AND r.subject_kind=NEW.subject_kind AND r.subject_key=NEW.subject_key AND r.request_id=NEW.request_id) BEGIN SELECT RAISE(ABORT,'regional immutable motion receipt replacement'); END",
  "CREATE TRIGGER world63_region_motion_head_no_replace_v2 BEFORE INSERT ON world63_formal_motion_heads WHEN EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND (h.cid=NEW.cid OR (h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key)) AND (h.subject_kind<>NEW.subject_kind OR h.subject_key<>NEW.subject_key OR h.cid<>NEW.cid OR h.generation<>NEW.generation OR NEW.seq<>h.seq+1)) BEGIN SELECT RAISE(ABORT,'regional immutable motion head identity'); END",
  "CREATE TRIGGER world63_region_formal_role_society_entities_insert_v2 BEFORE INSERT ON society_entities BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((NEW.kind='people' AND h.subject_kind='player' AND h.subject_key=NEW.entity_id) OR EXISTS(SELECT 1 FROM society_entities prior WHERE (prior.kind=NEW.kind AND prior.entity_id=NEW.entity_id) AND (prior.kind='people' AND h.subject_kind='player' AND h.subject_key=prior.entity_id))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((NEW.kind='people' AND h.subject_kind='player' AND h.subject_key=NEW.entity_id) OR EXISTS(SELECT 1 FROM society_entities prior WHERE (prior.kind=NEW.kind AND prior.entity_id=NEW.entity_id) AND (prior.kind='people' AND h.subject_kind='player' AND h.subject_key=prior.entity_id))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_entities_update_v2 BEFORE UPDATE ON society_entities WHEN OLD.kind IS NOT NEW.kind OR OLD.entity_id IS NOT NEW.entity_id OR json_extract(OLD.body,'$.cid') IS NOT json_extract(NEW.body,'$.cid') OR json_extract(OLD.body,'$.generation') IS NOT json_extract(NEW.body,'$.generation') OR json_extract(OLD.body,'$.deceased') IS NOT json_extract(NEW.body,'$.deceased') OR json_extract(OLD.body,'$.lifeStatus') IS NOT json_extract(NEW.body,'$.lifeStatus') OR json_extract(OLD.body,'$.suspended') IS NOT json_extract(NEW.body,'$.suspended') OR json_extract(OLD.body,'$.incident.stage') IS NOT json_extract(NEW.body,'$.incident.stage') OR json_extract(OLD.body,'$.armory.case.stage') IS NOT json_extract(NEW.body,'$.armory.case.stage') OR json_extract(OLD.body,'$.tram') IS NOT json_extract(NEW.body,'$.tram') OR json_extract(OLD.body,'$.railJourney') IS NOT json_extract(NEW.body,'$.railJourney') OR json_extract(OLD.body,'$.caravan.vehicleParking.status') IS NOT json_extract(NEW.body,'$.caravan.vehicleParking.status') BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((OLD.kind='people' AND h.subject_kind='player' AND h.subject_key=OLD.entity_id) OR (NEW.kind='people' AND h.subject_kind='player' AND h.subject_key=NEW.entity_id)));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((OLD.kind='people' AND h.subject_kind='player' AND h.subject_key=OLD.entity_id) OR (NEW.kind='people' AND h.subject_kind='player' AND h.subject_key=NEW.entity_id)));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_entities_delete_v2 BEFORE DELETE ON society_entities BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND (OLD.kind='people' AND h.subject_kind='player' AND h.subject_key=OLD.entity_id));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND (OLD.kind='people' AND h.subject_kind='player' AND h.subject_key=OLD.entity_id));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_presence_insert_v2 BEFORE INSERT ON society_presence BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((h.subject_kind='player' AND h.subject_key=NEW.actor) OR EXISTS(SELECT 1 FROM society_presence prior WHERE (prior.actor=NEW.actor OR prior.alias=NEW.alias) AND (h.subject_kind='player' AND h.subject_key=prior.actor))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((h.subject_kind='player' AND h.subject_key=NEW.actor) OR EXISTS(SELECT 1 FROM society_presence prior WHERE (prior.actor=NEW.actor OR prior.alias=NEW.alias) AND (h.subject_kind='player' AND h.subject_key=prior.actor))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_presence_update_v2 BEFORE UPDATE ON society_presence WHEN OLD.actor IS NOT NEW.actor OR OLD.alias IS NOT NEW.alias OR OLD.room IS NOT NEW.room OR OLD.vehicle IS NOT NEW.vehicle OR OLD.x IS NOT NEW.x OR OLD.y IS NOT NEW.y OR OLD.seen IS NOT NEW.seen BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((h.subject_kind='player' AND h.subject_key=OLD.actor) OR (h.subject_kind='player' AND h.subject_key=NEW.actor)));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((h.subject_kind='player' AND h.subject_key=OLD.actor) OR (h.subject_kind='player' AND h.subject_key=NEW.actor)));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_presence_delete_v2 BEFORE DELETE ON society_presence BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND (h.subject_kind='player' AND h.subject_key=OLD.actor));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND (h.subject_kind='player' AND h.subject_key=OLD.actor));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_pop_members_insert_v2 BEFORE INSERT ON society_pop_members BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT)) OR EXISTS(SELECT 1 FROM society_pop_members prior WHERE (prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND (prior.ordinal=NEW.ordinal OR prior.population_ref=NEW.population_ref OR (prior.source_kind=NEW.source_kind AND prior.source_key=NEW.source_key) OR prior.cid=NEW.cid OR prior.registration_request=NEW.registration_request)) AND (h.subject_kind='generated-npc' AND h.epoch_id=prior.epoch_id AND h.epoch_at=prior.epoch_at AND h.subject_key=CAST(prior.ordinal AS TEXT)))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT)) OR EXISTS(SELECT 1 FROM society_pop_members prior WHERE (prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND (prior.ordinal=NEW.ordinal OR prior.population_ref=NEW.population_ref OR (prior.source_kind=NEW.source_kind AND prior.source_key=NEW.source_key) OR prior.cid=NEW.cid OR prior.registration_request=NEW.registration_request)) AND (h.subject_kind='generated-npc' AND h.epoch_id=prior.epoch_id AND h.epoch_at=prior.epoch_at AND h.subject_key=CAST(prior.ordinal AS TEXT)))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_pop_members_update_v2 BEFORE UPDATE ON society_pop_members WHEN OLD.epoch_id IS NOT NEW.epoch_id OR OLD.epoch_at IS NOT NEW.epoch_at OR OLD.ordinal IS NOT NEW.ordinal OR OLD.cid IS NOT NEW.cid OR OLD.generation IS NOT NEW.generation OR OLD.source_kind IS NOT NEW.source_kind OR OLD.source_key IS NOT NEW.source_key OR json_extract(OLD.current_json,'$.lifeState') IS NOT json_extract(NEW.current_json,'$.lifeState') BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)) OR (h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)) OR (h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_pop_members_delete_v2 BEFORE DELETE ON society_pop_members BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND (h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND (h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_npc_economic_principals_insert_v2 BEFORE INSERT ON society_npc_economic_principals BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT)) OR EXISTS(SELECT 1 FROM society_npc_economic_principals prior WHERE (prior.principal_key=NEW.principal_key OR (prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.ordinal=NEW.ordinal) OR (prior.cid=NEW.cid AND prior.generation=NEW.generation)) AND (h.subject_kind='generated-npc' AND h.epoch_id=prior.epoch_id AND h.epoch_at=prior.epoch_at AND h.subject_key=CAST(prior.ordinal AS TEXT)))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT)) OR EXISTS(SELECT 1 FROM society_npc_economic_principals prior WHERE (prior.principal_key=NEW.principal_key OR (prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.ordinal=NEW.ordinal) OR (prior.cid=NEW.cid AND prior.generation=NEW.generation)) AND (h.subject_kind='generated-npc' AND h.epoch_id=prior.epoch_id AND h.epoch_at=prior.epoch_at AND h.subject_key=CAST(prior.ordinal AS TEXT)))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_npc_economic_principals_update_v2 BEFORE UPDATE ON society_npc_economic_principals WHEN OLD.principal_key IS NOT NEW.principal_key OR OLD.epoch_id IS NOT NEW.epoch_id OR OLD.epoch_at IS NOT NEW.epoch_at OR OLD.ordinal IS NOT NEW.ordinal OR OLD.cid IS NOT NEW.cid OR OLD.generation IS NOT NEW.generation OR json_extract(OLD.actor_json,'$.caravan.vehicleParking.status') IS NOT json_extract(NEW.actor_json,'$.caravan.vehicleParking.status') BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)) OR (h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)) OR (h.subject_kind='generated-npc' AND h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_key=CAST(NEW.ordinal AS TEXT))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_society_npc_economic_principals_delete_v2 BEFORE DELETE ON society_npc_economic_principals BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND (h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND (h.subject_kind='generated-npc' AND h.epoch_id=OLD.epoch_id AND h.epoch_at=OLD.epoch_at AND h.subject_key=CAST(OLD.ordinal AS TEXT)));\nEND",
  "CREATE TRIGGER world63_region_formal_role_world63_family_vehicle_live_v1_insert_v2 BEFORE INSERT ON world63_family_vehicle_live_v1 BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((NEW.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=NEW.owner OR h.subject_key=NEW.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=NEW.owner OR p.principal_key=NEW.driver))))) OR EXISTS(SELECT 1 FROM world63_family_vehicle_live_v1 prior WHERE (prior.vehicle_id=NEW.vehicle_id OR prior.owner=NEW.owner OR prior.driver=NEW.driver) AND (prior.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=prior.owner OR h.subject_key=prior.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=prior.owner OR p.principal_key=prior.driver))))))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((NEW.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=NEW.owner OR h.subject_key=NEW.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=NEW.owner OR p.principal_key=NEW.driver))))) OR EXISTS(SELECT 1 FROM world63_family_vehicle_live_v1 prior WHERE (prior.vehicle_id=NEW.vehicle_id OR prior.owner=NEW.owner OR prior.driver=NEW.driver) AND (prior.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=prior.owner OR h.subject_key=prior.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=prior.owner OR p.principal_key=prior.driver))))))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_world63_family_vehicle_live_v1_update_v2 BEFORE UPDATE ON world63_family_vehicle_live_v1 WHEN OLD.vehicle_id IS NOT NEW.vehicle_id OR OLD.owner IS NOT NEW.owner OR OLD.driver IS NOT NEW.driver OR OLD.stage IS NOT NEW.stage BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND ((OLD.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=OLD.owner OR h.subject_key=OLD.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=OLD.owner OR p.principal_key=OLD.driver))))) OR (NEW.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=NEW.owner OR h.subject_key=NEW.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=NEW.owner OR p.principal_key=NEW.driver)))))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND ((OLD.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=OLD.owner OR h.subject_key=OLD.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=OLD.owner OR p.principal_key=OLD.driver))))) OR (NEW.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=NEW.owner OR h.subject_key=NEW.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=NEW.owner OR p.principal_key=NEW.driver)))))));\nEND",
  "CREATE TRIGGER world63_region_formal_role_world63_family_vehicle_live_v1_delete_v2 BEFORE DELETE ON world63_family_vehicle_live_v1 BEGIN\n UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_observation_v1.epoch_id AND h.epoch_at=world63_region_observation_v1.epoch_at AND h.x+14>=world63_region_observation_v1.min_x AND h.x-14<=world63_region_observation_v1.max_x AND h.y+14>=world63_region_observation_v1.min_y AND h.y-14<=world63_region_observation_v1.max_y AND (OLD.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=OLD.owner OR h.subject_key=OLD.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=OLD.owner OR p.principal_key=OLD.driver))))));\n UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='formal-motion' AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=world63_region_source_watermark_v1.epoch_id AND h.epoch_at=world63_region_source_watermark_v1.epoch_at AND h.x+14>=world63_region_source_watermark_v1.min_x AND h.x-14<=world63_region_source_watermark_v1.max_x AND h.y+14>=world63_region_source_watermark_v1.min_y AND h.y-14<=world63_region_source_watermark_v1.max_y AND (OLD.stage='driving' AND ((h.subject_kind='player' AND (h.subject_key=OLD.owner OR h.subject_key=OLD.driver)) OR (h.subject_kind='generated-npc' AND EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND CAST(p.ordinal AS TEXT)=h.subject_key AND (p.principal_key=OLD.owner OR p.principal_key=OLD.driver))))));\nEND"
]);
export const formalStationarySchemaPins=Object.freeze([
  {
    "name": "society_entities",
    "type": "table",
    "sha": "a3a252835a1b29d7e4b1155c979d5ddb0cf361d73729deec42f262a936218912"
  },
  {
    "name": "society_npc_economic_principals",
    "type": "table",
    "sha": "ef67db06b8b5f6e6dc594fe4634b836ec4eb703ddafdd45a1dbda43f41d687e8"
  },
  {
    "name": "society_pop_members",
    "type": "table",
    "sha": "88517b876bb882bc56386bcda54db501674e144b9ad2cfa0df1efd29c44e1f3b"
  },
  {
    "name": "society_presence",
    "type": "table",
    "sha": "fa3deee09ea5da34e2ce9f1d808ed92788f66d8377b1e6fa07c5f22bc1221848"
  },
  {
    "name": "society_receipts",
    "type": "table",
    "sha": "1e57d1fcb29f39a838795fbb1a0ebe19810e7566dbd930355b3813092f82d01b"
  },
  {
    "name": "society_world",
    "type": "table",
    "sha": "807a958860473bb0bc648b3024c1597d5989036f40090c0f0cd24e5026e8a43b"
  },
  {
    "name": "world63_family_npc_journeys_v1",
    "type": "table",
    "sha": "0993b5d2f158c6376d7f8fa4de5314baaf73ae413302df4593db18adade65af2"
  },
  {
    "name": "world63_family_vehicle_live_v1",
    "type": "table",
    "sha": "45076a21242b80d410ed2321e752e8558796000966bdcbc6198671f4126ea332"
  },
  {
    "name": "world63_formal_motion_apply",
    "type": "trigger",
    "sha": "d8d4afd1c66c9cc03d343eda92f709160ef3e2508d7a6a3ce2e6bbe821337500"
  },
  {
    "name": "world63_formal_motion_guard",
    "type": "trigger",
    "sha": "eca81934b187335fe6e99325ab0f76131d306883181c0ebcb34d23311232a0d3"
  },
  {
    "name": "world63_formal_motion_head_insert_guard",
    "type": "trigger",
    "sha": "5b41cdca5d19c2866995682049c48880e6282eaa77492f71aa249faafb6ef8cd"
  },
  {
    "name": "world63_formal_motion_head_no_delete",
    "type": "trigger",
    "sha": "02bf93ec1480a29319ec8c679637ae5fa3609d489db78ee5632767408186c0c2"
  },
  {
    "name": "world63_formal_motion_head_update_guard",
    "type": "trigger",
    "sha": "07e5d46a4217234bda832d18ab431962605ce0bd00847981d021a6d8aa696d2e"
  },
  {
    "name": "world63_formal_motion_heads",
    "type": "table",
    "sha": "9ca69f8f70763d128017cbe199f3d9a4668630d814de0319cfc8ad014f38de13"
  },
  {
    "name": "world63_formal_motion_receipt_no_delete",
    "type": "trigger",
    "sha": "fae12847044a4296445e32f2ac8e114764240705f54c16fa54452b5ae61dca7c"
  },
  {
    "name": "world63_formal_motion_receipt_no_update",
    "type": "trigger",
    "sha": "2bed8e83691197f55f1aa2cf35a1530e1296f3c1ec65bc23637253035f7a62b9"
  },
  {
    "name": "world63_formal_motion_receipts",
    "type": "table",
    "sha": "b521bad226db2427aa3b0a7036456d714fdf165b77c9f29f841196b7306779d0"
  },
  {
    "name": "world63_formal_motion_scene_index",
    "type": "index",
    "sha": "f959a44b27cea40b890241d0f4bf0a04d49d5ea7083c800ce53a7223b09369b6"
  },
  {
    "name": "world63_region_existing_motion_fence_v1",
    "type": "trigger",
    "sha": "be8db523bc1397b6d33605382784d310e03829f5db225aee512c04dfa676acd4"
  },
  {
    "name": "world63_region_existing_motion_invalidates_v1",
    "type": "trigger",
    "sha": "226462058601114a4a6c2274dbd5375a48167c8bd639cfe5906c17cc7b3d7aea"
  },
  {
    "name": "world63_region_motion_receipt_cell_time_v3",
    "type": "index",
    "sha": "51a9fe066b397d7ad60e5e8135abbfa7f2cacb4a0696e3f8244f199625d51e4a"
  },
  {
    "name": "world63_region_motion_receipt_exception_time_v3",
    "type": "index",
    "sha": "2c9df95884e7a77c8f152cc5e840e29fe5aa04dceabac094545c5f43a2405a4d"
  },
  {
    "name": "world63_region_motion_receipt_no_replace_v2",
    "type": "trigger",
    "sha": "aa60c0bdc5e896cbbe0b6233249014fbdd5d4315c9ce89224d1b16282bd7c3d6"
  },
  {
    "name": "world63_region_motion_head_no_replace_v2",
    "type": "trigger",
    "sha": "50caf262a7a4917371eb137dcd87792290d2adc696e412ea209e3261ef81fb34"
  },
  {
    "name": "world63_region_formal_role_society_entities_insert_v2",
    "type": "trigger",
    "sha": "e97ae0a6f4107362ae015fa06c1383289952ff7f98edc4f6d9ad92425df0f1bc"
  },
  {
    "name": "world63_region_formal_role_society_entities_update_v2",
    "type": "trigger",
    "sha": "7707c7170a71a86c356548c4b476d27b6034c9f0a9319b61024a401c6720c3c1"
  },
  {
    "name": "world63_region_formal_role_society_entities_delete_v2",
    "type": "trigger",
    "sha": "12b41a3e32308027324f2b6708c73a5cb9daddf92d853dbaf8156745b76a5088"
  },
  {
    "name": "world63_region_formal_role_society_presence_insert_v2",
    "type": "trigger",
    "sha": "7667099a9014f6f22ad9fa95c9da428778db2eb6b90d9ba9d65c01a05b50cdfc"
  },
  {
    "name": "world63_region_formal_role_society_presence_update_v2",
    "type": "trigger",
    "sha": "333a096ebdd0c2665832c059be74795fd69c409def34bc4ba09b43c96d3a0aae"
  },
  {
    "name": "world63_region_formal_role_society_presence_delete_v2",
    "type": "trigger",
    "sha": "59d60cc518ab04cc5d520b680e0273bd6587568b840cecf55cdff75e37ad3525"
  },
  {
    "name": "world63_region_formal_role_society_pop_members_insert_v2",
    "type": "trigger",
    "sha": "b04960968fe74c526f89dad6c86110c88088c32d0e4f11830da74e5db7a16627"
  },
  {
    "name": "world63_region_formal_role_society_pop_members_update_v2",
    "type": "trigger",
    "sha": "db171dfedcb34b0d7c174137430879db9c22309ecb1525d97e21fac1fd30207c"
  },
  {
    "name": "world63_region_formal_role_society_pop_members_delete_v2",
    "type": "trigger",
    "sha": "a66db561ce6d7193126bcb643cf4087dca517a48ebce3bc6cc0bae3cddace170"
  },
  {
    "name": "world63_region_formal_role_society_npc_economic_principals_insert_v2",
    "type": "trigger",
    "sha": "7b2fec8a94d366af601d236b196632602b5cf5911bdf5f700b3c1e5db51d142a"
  },
  {
    "name": "world63_region_formal_role_society_npc_economic_principals_update_v2",
    "type": "trigger",
    "sha": "6df09d2a307476976e497d4ccb5fbb840b8892eab148ca4dcba302b2f1f289f5"
  },
  {
    "name": "world63_region_formal_role_society_npc_economic_principals_delete_v2",
    "type": "trigger",
    "sha": "5c277a403cfd77f2f9cd6f6461d0761056000a8cfd0e49f075a1f1eec8d8600b"
  },
  {
    "name": "world63_region_formal_role_world63_family_vehicle_live_v1_insert_v2",
    "type": "trigger",
    "sha": "0a38cb8022c1817d5398cd3601977b06b50a5df5ef3af875bc2c00b066818b4a"
  },
  {
    "name": "world63_region_formal_role_world63_family_vehicle_live_v1_update_v2",
    "type": "trigger",
    "sha": "8c8ab1c952a4da602167b03e76b5d2ba343347a1199fcced8bd521320f42fb4c"
  },
  {
    "name": "world63_region_formal_role_world63_family_vehicle_live_v1_delete_v2",
    "type": "trigger",
    "sha": "ae082692afc3b688aceeb30bf8d7ba20411537010a7513ea0aedeeb246d46b55"
  },
  {
    "name": "world63_region_family_live_fence_delete_v2",
    "type": "trigger",
    "sha": "a5cfa3dd3a8db295a16011ca1989cd19dc1ed7ee7b607b48dc501b216d502c04"
  },
  {
    "name": "world63_region_family_live_fence_insert_v2",
    "type": "trigger",
    "sha": "44b106dc6a08cb2675f66c1121c8e31e4086bc89b84d85126fd9f194bd8f9fa4"
  },
  {
    "name": "world63_region_family_live_fence_update_v2",
    "type": "trigger",
    "sha": "5a4a2f6b0956e11af7c95a5596a2940bfa74d35508359f951146db169437df08"
  },
  {
    "name": "world63_region_family_npc_park_fence_delete_v2",
    "type": "trigger",
    "sha": "71a77f06e8a2396863e66bf36093ca2713eb5489fbd3b047655b212ba91d1f02"
  },
  {
    "name": "world63_region_family_npc_park_fence_insert_v2",
    "type": "trigger",
    "sha": "7b90a237ee628498cc5fe1a6dee02a45eb539e23f14c633084e700a90df43a99"
  },
  {
    "name": "world63_region_family_npc_park_fence_update_v2",
    "type": "trigger",
    "sha": "13313161ea2cd88bc30d85b957d60f6ce6907ddd8739b3ac68f671935fe728c4"
  },
  {
    "name": "world63_region_observe_motion_v1",
    "type": "trigger",
    "sha": "6f27ce3688c35b41fb7f61817f918818062939302a6a8dcc4c9da0494924a965"
  },
  {
    "name": "world63_writer_society_entities_delete_v1",
    "type": "trigger",
    "sha": "22ffcd2956ff98c14c547cb4a70a42cc43d8a6ea7809ed34274b5d3d101a29eb"
  },
  {
    "name": "world63_writer_society_entities_insert_v1",
    "type": "trigger",
    "sha": "cdbc3dba541a0730992e54a30534d2447a307429bb4a2592085200b50ccaf3ac"
  },
  {
    "name": "world63_writer_society_entities_update_v1",
    "type": "trigger",
    "sha": "bf3ae786b928743115219e7a045a40d8f57cc8eab2ec82831514318bc9b35097"
  },
  {
    "name": "world63_writer_society_outfits_delete_v1",
    "type": "trigger",
    "sha": "23f086b2e54f9083526436eee6968c10a939618d406c5ae19170904ccacfe7a9"
  },
  {
    "name": "world63_writer_society_outfits_insert_v1",
    "type": "trigger",
    "sha": "89b9dc1b528ca01ac0d8f6ead311c6a4971496de89d9214dda653cefe38b7d85"
  },
  {
    "name": "world63_writer_society_outfits_update_v1",
    "type": "trigger",
    "sha": "04227eb419e9b29255439c10bb88417b649eb62b2f7e102fe397fef402f3835e"
  },
  {
    "name": "world63_writer_society_presence_delete_v1",
    "type": "trigger",
    "sha": "5121be7f49437158fcfc4cfb8b7b6d72461a41322c268afa8befbbad575e58ff"
  },
  {
    "name": "world63_writer_society_presence_insert_v1",
    "type": "trigger",
    "sha": "4c681303d251a5e1d93735e65d37afb65dfc959d2d8fe9b0d3ea192c0a9f153f"
  },
  {
    "name": "world63_writer_society_presence_update_v1",
    "type": "trigger",
    "sha": "5ce4caaaaf14eb1874198ae000d98785f6b0644a1282fd7d71b53009e56917f3"
  }
].map(Object.freeze));
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const scopeKeys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'];
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof s==='string'?s:JSON.stringify(s))))].map(v=>v.toString(16).padStart(2,'0')).join('');
const validScope=s=>s&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.city)&&s.city<63&&H(s.topologyHash)&&N(s.clockRevision);
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const headFields=`h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.x,h.y,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.last_request,r.kind,r.x0,r.y0,r.payload_hash`;
const receiptJoin=`LEFT JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key
 AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash`;
const boundsClause=`h.epoch_id=? AND h.epoch_at=? AND h.x BETWEEN ? AND ? AND h.y BETWEEN ? AND ?`;
export const formalPlayerHeadsSQL=`SELECT ${headFields},json_extract(e.body,'$.cid') roleCid,json_extract(e.body,'$.generation') roleGeneration,
 json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.suspended') suspended,
 json_extract(e.body,'$.incident.stage') incident,json_extract(e.body,'$.armory.case.stage') legal,json_extract(e.body,'$.tram') tram,json_extract(e.body,'$.railJourney') rail,
 json_extract(e.body,'$.caravan.vehicleParking.status') parking,p.room,p.vehicle,p.seen,p.x hintX,p.y hintY
 FROM world63_formal_motion_heads h INDEXED BY world63_formal_motion_scene_index ${receiptJoin}
 LEFT JOIN society_entities e ON e.kind='people' AND e.entity_id=h.subject_key LEFT JOIN society_presence p ON p.actor=h.subject_key
 WHERE h.subject_kind='player' AND ${boundsClause} ORDER BY h.subject_key LIMIT 129`;
export const formalNpcHeadsSQL=`SELECT ${headFields},m.cid memberCid,m.generation memberGeneration,m.source_kind memberKind,json_extract(m.current_json,'$.lifeState') memberLife,
 p.cid principalCid,p.generation principalGeneration,json_extract(p.actor_json,'$.caravan.vehicleParking.status') parking,
 EXISTS(SELECT 1 FROM world63_family_vehicle_live_v1 l WHERE l.stage='driving' AND (l.owner=p.principal_key OR l.driver=p.principal_key)) carOverlay
 FROM world63_formal_motion_heads h INDEXED BY world63_formal_motion_scene_index ${receiptJoin}
 LEFT JOIN society_pop_members m ON m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND m.ordinal=CAST(h.subject_key AS INTEGER)
 LEFT JOIN society_npc_economic_principals p ON p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at AND p.ordinal=CAST(h.subject_key AS INTEGER)
 WHERE h.subject_kind='generated-npc' AND ${boundsClause} ORDER BY h.subject_key LIMIT 129`;
const receiptColumns='subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,topology_hash,x0,y0,x,y,payload_hash';
const overlap='max(x0,x)+14>=? AND min(x0,x)-14<=? AND max(y0,y)+14>=? AND min(y0,y)-14<=?';
export const formalWindowSQL=`SELECT ${receiptColumns} FROM world63_formal_motion_receipts INDEXED BY world63_region_motion_receipt_cell_time_v3
 WHERE epoch_id=? AND epoch_at=? AND CAST(x/2048 AS INTEGER) IN (SELECT value FROM json_each(?)) AND CAST(y/2048 AS INTEGER) IN (SELECT value FROM json_each(?))
 AND real_ms>=? AND real_ms<=? AND kind IN ('walk','hold') AND abs(x-x0)+abs(y-y0)<=80 AND ${overlap}
 UNION ALL SELECT ${receiptColumns} FROM world63_formal_motion_receipts INDEXED BY world63_region_motion_receipt_exception_time_v3
 WHERE epoch_id=? AND epoch_at=? AND real_ms>=? AND real_ms<=? AND (kind NOT IN ('walk','hold') OR abs(x-x0)+abs(y-y0)>80) AND ${overlap}
 ORDER BY real_ms,subject_kind,subject_key,expected_seq LIMIT 129`;
const buckets=(lo,hi)=>{const a=Math.trunc((lo-94)/2048),z=Math.trunc((hi+94)/2048);return JSON.stringify(Array.from({length:z-a+1},(_,i)=>a+i))};
export function formalWindowArgs(s,f,at){const b=f.bounds,common=[s.epochId,s.epochAt],window=[f.fromRealMs,at],box=[b[0],b[2],b[1],b[3]];return [...common,buckets(b[0],b[2]),buckets(b[1],b[3]),...window,...box,...common,...window,...box]}
const tokenSQL=`SELECT token,valid,min_x,min_y,max_x,max_y FROM world63_region_observation_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=?`;
const revisionSQL=`SELECT source_owner,source_revision,receipt_id,source_digest,valid FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category='formal-motion'`;
const schemaSQL=`SELECT name,type,sql FROM sqlite_schema WHERE name IN (SELECT value FROM json_each(?)) ORDER BY name`;
function frameOK(f,wall){return f&&K(f.cellKey)&&/^[0-9]+$/.test(f.cellKey)&&Array.isArray(f.bounds)&&f.bounds.length===4&&f.bounds.every(Number.isSafeInteger)&&f.bounds[0]<f.bounds[2]&&f.bounds[1]<f.bounds[3]&&f.bounds[2]-f.bounds[0]<=840&&f.bounds[3]-f.bounds[1]<=720&&validScope(f.scope)&&N(f.fromRealMs,1)&&N(f.throughRealMs,f.fromRealMs+1)&&f.throughRealMs-f.fromRealMs<=2000&&wall()>=f.throughRealMs&&wall()-f.throughRealMs<=2000&&N(f.fromMotionMs)&&N(f.motionMs,f.fromMotionMs+1)&&f.motionMs-f.fromMotionMs<=2000}
const goodHead=(h,s,at)=>h&&K(h.subject_key)&&K(h.cid)&&N(h.generation,1)&&N(h.seq)&&K(h.last_request)&&H(h.payload_hash)&&Number.isSafeInteger(h.x)&&Number.isSafeInteger(h.y)&&Number.isSafeInteger(h.x0)&&Number.isSafeInteger(h.y0)&&N(h.real_ms,1)&&h.real_ms<=at&&h.topology_hash===s.topologyHash&&N(h.world_version,1)&&h.world_version<=s.worldVersion&&N(h.world_ms,s.epochAt)&&h.world_ms<=s.worldMs;
function playerOK(h,now){
 return h.roleCid===h.cid&&h.roleGeneration===h.generation&&!h.deceased&&h.lifeStatus!=='deceased'&&!h.suspended&&
 !['dead','driving','intercept'].includes(h.incident)&&!['custody','criminalHold','sentence'].includes(h.legal)&&!h.tram&&!h.rail&&h.parking!=='driving'&&
 (h.seen===null||h.seen<now-7000||h.seen<=now&&h.room==='street'&&h.vehicle===0&&h.hintX===h.x&&h.hintY===h.y)
}
function npcOK(h){
 // An approved unmaterialized formal anchor may exist without member
 // overlay; a materialized member/principal must have exact identity.
 return String(Number(h.subject_key))===h.subject_key&&N(Number(h.subject_key),1)&&h.generation===1&&
 (h.memberCid===null?h.kind==='generated-scene-anchor':h.memberCid===h.cid&&h.memberGeneration===h.generation&&h.memberKind==='generated-npc'&&h.memberLife==='active')&&
 (h.principalCid===null||h.principalCid===h.cid&&h.principalGeneration===h.generation)&&h.parking!=='driving'&&h.carOverlay===0
}
export function createFormalStationaryOwner({sourceHash,readMotionContext,legalPoint,wall=Date.now}={}){
 if(!H(sourceHash)||typeof readMotionContext!=='function'||typeof legalPoint!=='function'||typeof wall!=='function')throw Error('actual compiled formal owner required');
 const category=formalStationarySourceCategory,sourceOwner=formalStationarySourceOwner,requiredSchemas=formalStationarySchemaPins;
 async function readInstalled(env,authority){
  if(authority!==regionalReadinessAuthority||env?.WORLD63_REGION_FORMAL_STATIONARY_SOURCE!=='owner-reviewed-formal-stationary-v2'||!env?.XILE_DB?.batch)return null;
  try{const db=env.XILE_DB,rows=(await db.prepare(schemaSQL).bind(JSON.stringify(requiredSchemas.map(x=>x.name))).all()).results;
   if(!Array.isArray(rows)||rows.length!==requiredSchemas.length)return null;
   for(const p of requiredSchemas){const q=rows.find(r=>r.name===p.name);if(!q||q.type!==p.type||typeof q.sql!=='string'||await sha(q.sql.trim().replace(/;$/,''))!==p.sha)return null}
   return {verified:true,sameTransactionalDatabase:true,allWritersFenced:true,db,category,sourceOwner,sourceHash,proofHash:await sha([category,sourceOwner,sourceHash,requiredSchemas])}
  }catch{return null}
 }
 async function capture(env,f,observerUid,{observationToken=null,expectedRevision=null}={}){
  try{
   if(!frameOK(f,wall)||!K(observerUid)||expectedRevision!==null&&!N(expectedRevision,1))return null;
   const db=env.XILE_DB,s=f.scope,ctx=await readMotionContext(env,observerUid),at=wall();
   if(!ctx||ctx.uid!==observerUid||ctx.clockRunning!==true||ctx.processedMs!==s.worldMs||!same(ctx,s,['epochId','epochAt','worldVersion','topologyHash'])||ctx.resolveCity?.([(f.bounds[0]+f.bounds[2])/2,(f.bounds[1]+f.bounds[3])/2])!==s.city||!ctx.map?.at)return null;
   const b=f.bounds,a=[s.epochId,s.epochAt,b[0]-14,b[2]+14,b[1]-14,b[3]+14],w=formalWindowArgs(s,f,at);
   const tokenKey=[s.epochId,s.epochAt,f.cellKey],query=()=>db.batch([db.prepare(worldSQL),db.prepare(formalPlayerHeadsSQL).bind(...a),db.prepare(formalNpcHeadsSQL).bind(...a),db.prepare(formalWindowSQL).bind(...w),db.prepare(revisionSQL).bind(...tokenKey),...(observationToken?[db.prepare(tokenSQL).bind(...tokenKey)]:[])]);
   const result=await query();if(!Array.isArray(result)||result.some(r=>!Array.isArray(r.results))||result[0].results.length!==1||!same(result[0].results[0],s,['epochId','epochAt','worldVersion','worldMs']))return null;
   const players=result[1].results,npcs=result[2].results,window=result[3].results,prior=result[4].results[0]??null;
   if(result[4].results.length>1||players.length+npcs.length>128||window.length>128)return null;
   if(observationToken){const t=result[5].results[0];if(result[5].results.length!==1||t?.valid!==1||t.token!==observationToken||!eq([t.min_x,t.min_y,t.max_x,t.max_y],b))return null}
   const seen=new Set(),receiptIds=new Set(),all=[...players,...npcs];
   for(const h of all){
    if(!goodHead(h,s,f.throughRealMs)||h.subject_kind==='player'&&!playerOK(h,at)||h.subject_kind==='generated-npc'&&!npcOK(h)||seen.has(h.cid)||receiptIds.has(h.last_request)||await legalPoint(ctx,[h.x,h.y])!==true)return null;
    // Latest head can be old: it is a durable stationary location only
    // if the complete bounded receipt window below contains no movement.
    seen.add(h.cid);receiptIds.add(h.last_request)
   }
   for(const m of window){
    if(!K(m.subject_key)||!K(m.cid)||!N(m.generation,1)||!K(m.request_id)||!H(m.payload_hash)||m.topology_hash!==s.topologyHash||m.real_ms>f.throughRealMs||
     m.kind!=='hold'||m.x!==m.x0||m.y!==m.y0||!N(m.expected_seq)||!all.some(h=>h.subject_kind===m.subject_kind&&h.subject_key===m.subject_key&&h.cid===m.cid&&h.generation===m.generation&&h.x===m.x&&h.y===m.y))return null
   }
   const sourceRevision=expectedRevision??(prior?.source_revision??0)+1;
   if(!N(sourceRevision,1)||prior&&prior.source_owner!==sourceOwner||observationToken&&sourceRevision!==(prior?.source_revision??0)+1||!observationToken&&expectedRevision!==null&&prior?.source_revision!==sourceRevision)return null;
   const payload={stationaryHeadReceipts:[...receiptIds].sort(),overlayOwnerCids:[]},sourceDigest=await sha([s,b,f.fromRealMs,f.throughRealMs,f.fromMotionMs,f.motionMs,players,npcs,window,payload]);
   const receiptId='formal-stationary:'+await sha([sourceOwner,sourceRevision,sourceDigest,f.cellKey]);
   const current=await query(),ctx2=await readMotionContext(env,observerUid);
   if(!eq(result.map(r=>r.results),current.map(r=>r.results))||!ctx2||ctx2.uid!==ctx.uid||ctx2.clockRunning!==true||ctx2.processedMs!==ctx.processedMs||!same(ctx,ctx2,['actorCid','actorGeneration','epochId','epochAt','worldVersion','topologyHash','topologyRevision'])||!eq(ctx.staticMotionFence??null,ctx2.staticMotionFence??null)||!frameOK(f,wall))return null;
   return {category,sourceOwner,sourceRevision,receiptId,sourceDigest,complete:true,payload}
  }catch{return null}
 }
 async function collectFrameSource(env,{frame,observerUid,observationToken},authority){
  if(authority!==regionalReadinessAuthority||!K(observationToken)||!await readInstalled(env,authority))return null;
  return capture(env,frame,observerUid,{observationToken})
 }
 async function verifyFrameReceipt(env,{frame,source,scope,sourceFence,observationToken=null,observerUid},authority){
  if(authority!==regionalReadinessAuthority||!K(observerUid)||!same(frame?.scope,scope,scopeKeys)||source?.category!==category||source?.sourceOwner!==sourceOwner)return null;
  const pin=await readInstalled(env,authority);
  if(!pin||pin.proofHash!==sourceFence?.proofHash||sourceFence.sourceHash!==sourceHash)return null;
  const p=await capture(env,frame,observerUid,{observationToken,expectedRevision:source.sourceRevision});
  if(!p||!eq(p,source))return null;
  return {...p,verified:true,sameTransactionalDatabase:true,db:env.XILE_DB,sourceHash,ownerProofHash:pin.proofHash,cellKey:frame.cellKey,scope:frame.scope,bounds:frame.bounds}
 }
 return Object.freeze({category,sourceOwner,sourceHash,requiredSchemas,readInstalled,collectFrameSource,verifyFrameReceipt})
}
