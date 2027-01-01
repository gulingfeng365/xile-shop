// Read-only release preflight for the original journey owner. No credentials,
// actor identity, destination, coordinates or saved receipts leave the table.
// blockedLines can only contain IDs supplied by the public line inventory.
import {requirePin} from '../../../../site/city2d-map-contract.js';

const pinGuard=['pin','ground.pose.pin','transit.pin'].map(path=>
 `json_extract(state_json,'$.${path}.revision') IS ?1 AND json_extract(state_json,'$.${path}.manifestDigest') IS ?2`
).join(' AND ');
export const retirementInventorySQL=`WITH
 candidates AS (SELECT json_extract(value,'$[0]') line,json_extract(value,'$[1]') stops FROM json_each(?3)),
 guides AS (SELECT line,line target FROM candidates UNION
   SELECT line,s.value FROM candidates JOIN json_each(candidates.stops) s UNION
   SELECT line,'station/'||s.value FROM candidates JOIN json_each(candidates.stops) s),
 inventory AS (
   SELECT json_extract(state_json,'$.transit.saved.lineId') line,
     json_extract(state_json,'$.transit.saved.proof.fromLineId') fromLine,
     json_extract(state_json,'$.transit.anchor.lineId') originLine,
     json_extract(state_json,'$.guide') guide,
     CASE WHEN ${pinGuard}
       AND json_type(state_json,'$.guide') IN ('text','null')
       AND (json_type(state_json,'$.transit.saved')='null' OR (
         json_type(state_json,'$.transit.saved')='object'
         AND json_type(state_json,'$.transit.saved.lineId')='text'
         AND json_extract(state_json,'$.transit.saved.stage') IN ('enter','platform','ride','exit','passage','transfer')
         AND (coalesce(json_extract(state_json,'$.transit.saved.proof.kind'),'')<>'transfer' OR (
           json_type(state_json,'$.transit.saved.proof.fromLineId')='text'
           AND json_type(state_json,'$.transit.anchor.lineId')='text'
           AND json_extract(state_json,'$.transit.saved.proof.viaM')=12))
         AND json_extract(state_json,'$.transit.saved.proof.lineId')=json_extract(state_json,'$.transit.saved.lineId')
         AND json_extract(state_json,'$.transit.saved.proof.revision') IS ?1
         AND json_extract(state_json,'$.transit.saved.proof.manifestDigest') IS ?2))
       THEN 0 ELSE 1 END bad
   FROM world63_map_journeys_v1 WHERE revision=?1
 ),
 activeLines AS (SELECT line FROM inventory UNION SELECT fromLine FROM inventory UNION SELECT originLine FROM inventory),
 affected AS (SELECT c.line FROM candidates c WHERE c.line IN (SELECT line FROM activeLines) UNION
   SELECT g.line FROM guides g WHERE g.target IN (SELECT guide FROM inventory))
 SELECT count(*) total,count(line) active,count(guide) guides,coalesce(sum(bad),0) inconsistent,
   count(*) FILTER (WHERE line IN (SELECT line FROM candidates) OR
     fromLine IN (SELECT line FROM candidates) OR originLine IN (SELECT line FROM candidates)) affectedActive,
   count(*) FILTER (WHERE guide IN (SELECT target FROM guides)) affectedGuides,
   (SELECT json_group_array(line) FROM (SELECT line FROM affected ORDER BY line)) blockedLines
 FROM inventory`;

// Bind these values in memory. Check inconsistent=0, remove all blockedLines
// from the proposal, then rerun at the publisher's final exclusion fence.
// A cleared street already acknowledged by the old owner has no saved trip.
export function retirementInventory(parent,lines=[]){
 const {revision,manifestDigest}=requirePin(parent),ids=new Set();
 const entries=lines.map(({id,stations})=>{
  if(!/^xl[umtr]-[a-z0-9-]+$/.test(id)||ids.has(id)||!Array.isArray(stations)||stations.length<2)
   throw Error('invalid public line inventory');
  ids.add(id);
  const stops=new Set();
  for(const station of stations)for(const gate of [station,...(station.exits??[])]){
   if(typeof gate.id!=='string'||!gate.id||gate.id.length>256)throw Error('invalid public station inventory');
   stops.add(gate.id);
   if(gate.hub!=null){
    if(typeof gate.hub!=='string'||!gate.hub||gate.hub.length>256)throw Error('invalid public hub inventory');
    stops.add(gate.hub);
   }
  }
  return [id,[...stops]];
 });
 return {sql:retirementInventorySQL,params:[revision,manifestDigest,JSON.stringify(entries)]};
}
