// R851 read-only existing-account vehicle source reconciliation.
// No new route, writes, private identity disclosure or driving authority.
// Private model list evaluated from the exact actual signed fleet/catalogue
// and existing #1413 privatePassenger classification. Re-pin on changes.
export const ownVehicleSourcePin=Object.freeze({fleetSha:'9d03135e220540958be6c41cb844384d373de057479363394ed7c9a778dc7a82',catalogueSha:'8cedfd753d7803281a9855af7cc10c259f33bf8a559a6e27b94fab78d47760c8'});
const ownPrivateModels=new Set([0,1,2,3,4,6,7,8,9,10,11,12,13,14,16,17,18,19,20,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,43,44,46,47,48,49,50,51,52,53,54,55]);
const ownVehicleSourceSQL=`WITH
head AS(SELECT version,body FROM society_world WHERE singleton=1 AND version=?2 AND json_valid(body)
 AND json_extract(body,'$.format')=2 AND json_extract(body,'$.now')=?4),
ep AS(SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1),
self AS(SELECT e.body FROM society_entities e,head,ep WHERE e.kind='people' AND e.entity_id=?1
 AND e.revision<=head.version AND e.body=?3 AND ep.world_ms=?5 AND json_valid(e.body)),
bounds AS(SELECT
 (SELECT count(*) FROM (SELECT 1 FROM society_entities WHERE kind='people' LIMIT 257)) people,
 (SELECT count(*) FROM (SELECT 1 FROM society_npc_economic_principals LIMIT 257)) npc,
 (SELECT count(*) FROM (SELECT 1 FROM json_each(head.body,'$.districts') d,json_each(d.value,'$.preowned') s
  WHERE d.type='object' AND json_type(d.value,'$.preowned')='array' LIMIT 257)) stock,
 (json_type(head.body,'$.districts')='array' AND json_array_length(head.body,'$.districts')=63 AND
  NOT EXISTS(SELECT 1 FROM json_each(head.body,'$.districts') d WHERE d.type<>'object' OR
   COALESCE(json_type(d.value,'$.preowned'),'null') NOT IN ('array','null'))) stockValid
 FROM head)
SELECT
 CASE WHEN ?6 IS NOT NULL AND ?7 IS NOT NULL AND b.people<=256 AND b.npc<=256 AND b.stock<=256 AND b.stockValid=1 THEN
  (SELECT count(*) FROM society_entities e WHERE e.kind='people' AND json_valid(e.body)
    AND (json_extract(e.body,'$.caravan.vehicleInstanceId')=?6 OR json_extract(e.body,'$.caravan.plate')=?7)) +
  (SELECT count(*) FROM society_npc_economic_principals e WHERE json_valid(e.actor_json)
    AND (json_extract(e.actor_json,'$.caravan.vehicleInstanceId')=?6 OR json_extract(e.actor_json,'$.caravan.plate')=?7)) +
  (SELECT count(*) FROM json_each(head.body,'$.districts') d,json_each(d.value,'$.preowned') c
   WHERE CASE WHEN c.type='object' THEN (json_extract(c.value,'$.vehicleInstanceId')=?6 OR json_extract(c.value,'$.plate')=?7) ELSE 0 END)
 ELSE NULL END matches,
 EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=ep.request_id AND p.epoch_at=ep.world_ms
  AND p.source_kind='player' AND p.source_key=?1 AND p.cid=json_extract(self.body,'$.cid')
  AND p.generation=json_extract(self.body,'$.generation') AND p.world_version<=head.version AND p.last_world_ms<=?4
  AND json_extract(p.current_json,'$.lifeState')='active' AND json_type(p.current_json,'$.household')='text'
  AND length(json_extract(p.current_json,'$.household')) BETWEEN 1 AND 128
  AND EXISTS(SELECT 1 FROM society_pop_events h WHERE h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at
   AND h.ordinal=p.ordinal AND h.cid=p.cid AND h.generation=p.generation AND h.event_type='household'
   AND h.world_version<=head.version AND h.world_ms<=?4
   AND json_extract(h.next_state_json,'$.household')=json_extract(p.current_json,'$.household')
   AND h.revision=(SELECT max(z.revision) FROM society_pop_events z WHERE z.epoch_id=p.epoch_id AND z.epoch_at=p.epoch_at
     AND z.ordinal=p.ordinal AND z.event_type='household'))) householdMatched
FROM head,self,ep,bounds b`;
export async function readOwnVehicleSources(db,actor,row,slot){
 const base={scope:'authenticated-self-native-player-npc-dealer-source-readback',asOfVersion:row?.version??null,
   status:'unverified',currentHouseholdEvent:'unverified',wholeFleetCoverage:false,householdOwnedVehicles:null,
   householdRentalVehicles:null,sharedDriving:false,grantsDriving:false,parkingOccupancy:null,mapVisibleVehicles:null};
 const statuses=['slot-own-record','slot-rental-record','slot-expired-rental-record'];
 try{
  if(!db?.prepare||typeof actor!=='string'||!actor||!Number.isSafeInteger(row?.version)||!Number.isSafeInteger(row?.now)||
     !Number.isSafeInteger(row?.epochStart)||typeof row?.self!=='string'||slot?.scope!=='authenticated-self-native-caravan-slot')return base;
  const own=JSON.parse(row.self),car=own.caravan;
  const eligible=statuses.includes(slot.status)&&ownPrivateModels.has(car?.model);
  const found=await db.prepare(ownVehicleSourceSQL).bind(actor,row.version,row.self,row.now,row.epochStart,
   eligible?car.vehicleInstanceId:null,eligible?car.plate:null).first();
  if(!found)return {...base,status:'snapshot-changed'};
  const currentHouseholdEvent=found.householdMatched===1?'current-life-household-event-matched':'unverified';
  let status=slot.status==='slot-explicitly-empty'?'own-slot-explicitly-empty':statuses.includes(slot.status)?
    eligible?(found.matches===1?'unique-among-bounded-native-sources':found.matches===null?'source-coverage-unavailable':'duplicate-or-missing-title'):'not-private-passenger-model':'unverified';
  return {...base,status,currentHouseholdEvent};
 }catch{return base}
}
