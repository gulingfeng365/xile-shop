import {createHash} from 'node:crypto';
// Exact source candidate AFTER the separately approved index migration and
// official post-migration EXPLAIN. Not a deploy or database migration tool.
// The explicit INDEXED BY fences mean missing indexes fail closed; do not
// mount before the migration or remove indexes before source rollback.
const originals=['683dd7157e0dcd259a1ae4a7e8ed600b7437e4187a5aed9bb264ab0d6ab9e0a7','7b4031b09befa6079eb5e80712e8e21a0501a1d522046597731b48b9c3a2ba1f'];
const oldLookup="WITH wanted AS (SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') district,CAST(key AS INTEGER) priority FROM json_each(?1))\n SELECT w.ordinal,w.priority,r.receipt_id receiptId,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.origin_district originDistrict,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal\n FROM wanted w JOIN world63_pop_compact_identity_review_v1 r ON r.epoch_id=?2 AND r.epoch_at=?3 AND r.origin_district=w.district AND w.ordinal BETWEEN r.first_ordinal AND r.last_ordinal\n JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id\n ORDER BY w.priority,r.receipt_id LIMIT 25";
const indexedLookup="WITH wanted AS (SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') district,CAST(key AS INTEGER) priority FROM json_each(?1))\n SELECT w.ordinal,w.priority,r.receipt_id receiptId,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.origin_district originDistrict,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal\n FROM wanted w CROSS JOIN world63_pop_compact_identity_review_v1 r INDEXED BY world63_pop_compact_scene_district_range_v2 ON r.epoch_id=?2 AND r.epoch_at=?3 AND r.origin_district=w.district AND r.first_ordinal BETWEEN w.ordinal-511 AND w.ordinal AND w.ordinal<=r.last_ordinal\n CROSS JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id\n ORDER BY w.priority,r.receipt_id LIMIT 25";
const oldCollision="WITH wanted AS(SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') cid FROM json_each(?1))\n SELECT w.ordinal FROM wanted w WHERE EXISTS(SELECT 1 FROM society_pop_members m WHERE (m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=w.ordinal) OR m.cid=w.cid)\n OR EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=w.cid)\n OR EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=w.cid)\n OR EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=w.cid OR a.formal_ordinal=w.ordinal) AND (a.formal_cid<>w.cid OR a.formal_ordinal<>w.ordinal OR a.generation<>1 OR a.manifest_id<>?4))";
const indexedCollision="WITH wanted AS(SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') cid FROM json_each(?1))\n SELECT w.ordinal FROM wanted w WHERE EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=w.ordinal)\n OR EXISTS(SELECT 1 FROM society_pop_members m INDEXED BY world63_pop_scene_member_cid_v2 WHERE m.cid=w.cid)\n OR EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=w.cid)\n OR EXISTS(SELECT 1 FROM society_pop_legacy_identity l INDEXED BY world63_pop_scene_legacy_cid_v2 WHERE l.cid=w.cid)\n OR EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=w.cid OR a.formal_ordinal=w.ordinal) AND (a.formal_cid<>w.cid OR a.formal_ordinal<>w.ordinal OR a.generation<>1 OR a.manifest_id<>?4))";
export const compactSceneIndexProposal=Object.freeze([
 'CREATE INDEX world63_pop_compact_scene_district_range_v2 ON world63_pop_compact_identity_review_v1(epoch_id,epoch_at,origin_district,first_ordinal,last_ordinal,receipt_id)',
 'CREATE INDEX world63_pop_scene_member_cid_v2 ON society_pop_members(cid)',
 'CREATE INDEX world63_pop_scene_legacy_cid_v2 ON society_pop_legacy_identity(cid)'
]);
export const compactSceneIndexRollback=Object.freeze([
 'DROP INDEX world63_pop_scene_legacy_cid_v2',
 'DROP INDEX world63_pop_scene_member_cid_v2',
 'DROP INDEX world63_pop_compact_scene_district_range_v2'
]);
const replace=(s,a,b)=>{const i=s.indexOf(a);if(i<0||i!==s.lastIndexOf(a))throw Error('exact original selected compact SQL missing');return s.slice(0,i)+b+s.slice(i+a.length)};
export function composeIndexedCompactSceneCandidate(original){
 if(typeof original!=='string'||!originals.includes(createHash('sha256').update(original,'utf8').digest('hex')))throw Error('exact #2361 packed source required');
 // Actual R1244 compact schema binds reviewed_count=last-first+1 and
 // 1<=reviewed_count<=512, so added first lower bound loses no legal or
 // ambiguous matching row. Cross-join order keeps tiny selected JSON outer.
 // Separate OR exists exactly preserves global historical CID collisions.
 return replace(replace(original,oldLookup,indexedLookup),oldCollision,indexedCollision);
}
