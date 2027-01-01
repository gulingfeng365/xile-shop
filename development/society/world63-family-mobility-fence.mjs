import {parkingSettled} from './world63-family-mobility-parking-schema.mjs';
const table='world63_family_vehicle_rights_v1';
// For use inside the same receipt / motion CAS, including revocations
// that were appended without advancing society_world.
export function familyRightsFence(q,references){
 if(!references.length)return {sql:'1',bind:[]};
 if(references.some(x=>typeof x!=='string'||!x)||new Set(references).size!==references.length)throw Error('车辆授权凭证不完整');
 return {sql:`(SELECT count(*) FROM json_each(?) j CROSS JOIN ${table} r
  JOIN society_pop_members m ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal=r.ordinal
   AND m.cid=r.cid AND m.generation=r.generation
  WHERE r.evidence=j.value AND r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.world_version<=?
   AND r.issued_ms<=? AND r.until_ms>? AND json_extract(m.current_json,'$.household')=?
   AND json_extract(m.current_json,'$.lifeState')='active'
   AND (r.domain='licence' OR r.household_id=json_extract(m.current_json,'$.household'))
   AND (r.domain<>'parking' OR ${parkingSettled})
   AND NOT EXISTS(SELECT 1 FROM ${table} later WHERE later.epoch_id=r.epoch_id AND later.epoch_at=r.epoch_at
    AND later.domain=r.domain AND later.resource=r.resource AND later.revision>r.revision))=?`,
  bind:[JSON.stringify(references),q.epochId,q.epochAt,q.manifestId,q.worldVersion,q.worldMs,q.worldMs,q.householdId,references.length]};
}
