// Original R1260 private position-owner **observation**, not an authority.
// The SQL returns aggregate counts only. This helper is not attached to
// any HTTP route or publisher and can never produce a continuity receipt.
// Do not add these counts: the same owner can be represented more than once.
import {requirePin} from '../../../../site/city2d-map-contract.js';
import {sameRecord} from '../json-equal.mjs';
const signedCurrent={"world":"YD","major":1,"minor":0,"frame":"XL-KM-SE-1","unitsPerMetre":24,"revision":"xl-map-02-05f56dbbb7a3b6f9ac5af2f9","manifestDigest":"306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27"};
const signedAncestor={"world":"YD","major":1,"minor":0,"frame":"XL-KM-SE-1","unitsPerMetre":24,"revision":"xl-map-02-abaac880d253f4eb34be3271","manifestDigest":"83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee"};
const fields=Object.freeze(["epochRows","worldRows","activePeople","legacyNpcRows","allJourneyRows","currentJourneyRows","structurallyMatchedCurrentJourneys","parentOriginZero","currentStreetJourneys","currentIndoorJourneys","fractionalCurrentJourneyPoints","retainedSourceLocation","currentGuides","metroSaved","airRecords","linkRecords","activeAir","activeLink","meterRecords","allPresence","activePeoplePresence","activeStreetPresence","activeNonStreetPresence","activeVehiclePresence","persistedZeroHeartbeatPresence","activePresenceWithOutfit","nativePositionArrivalRows","allFormalMotionHeads","currentPlayerMotionHeads","currentGeneratedNpcMotionHeads","currentOtherMotionHeads","historicalMotionReceipts","allMaterializedPopulation","currentMaterializedPopulation","familyNpcJourneyRows","familyVehicleLiveRows","familyVehicleWalkRows","regionalFrameHeads"]);
export const positionHeadObservationSQL=`WITH e AS (
 SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), w AS (SELECT version,body FROM society_world WHERE singleton=1 AND json_valid(body) AND json_extract(body,'$.format')=2),
 people AS (
 SELECT p.entity_id FROM society_entities p CROSS JOIN w
 WHERE p.kind='people' AND p.revision<=w.version AND json_valid(p.body)
 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND coalesce(json_extract(p.body,'$.deceased'),0)=0
 AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead'
), j AS (
 SELECT scope,revision,seq,json_valid(state_json) jsonOK,
  CASE WHEN json_valid(state_json) THEN state_json ELSE '{}' END state
 FROM world63_map_journeys_v1
), currentJ AS (SELECT * FROM j WHERE revision=?1),
 wellJ AS (SELECT * FROM currentJ WHERE jsonOK=1 AND json_extract(state,'$.format')='xl-owner-scene-v1'
 AND json_extract(state,'$.scope')=scope AND seq>0
 AND json_extract(state,'$.pin.revision')=?1 AND json_extract(state,'$.pin.manifestDigest')=?2
 AND json_extract(state,'$.ground.pose.pin.revision')=?1 AND json_extract(state,'$.ground.pose.pin.manifestDigest')=?2
 AND json_extract(state,'$.transit.pin.revision')=?1 AND json_extract(state,'$.transit.pin.manifestDigest')=?2
 AND json_type(state,'$.ground.pose.point')='array' AND json_array_length(json_extract(state,'$.ground.pose.point'))=2
 AND json_type(state,'$.ground.pose.point[0]') IN ('integer','real') AND json_type(state,'$.ground.pose.point[1]') IN ('integer','real')
 AND json_extract(state,'$.ground.pose.scene') IN ('street','indoor')
 AND json_type(state,'$.ground.pose.seq')='integer' AND json_extract(state,'$.ground.pose.seq')>=0
 AND json_type(state,'$.transit.seq')='integer' AND json_extract(state,'$.transit.seq')>=0),
 presence AS (SELECT a.* FROM society_presence a JOIN people p ON p.entity_id=a.actor),
 heads AS (SELECT h.* FROM world63_formal_motion_heads h CROSS JOIN e CROSS JOIN w
 WHERE h.epoch_id=e.epoch_id AND h.epoch_at=e.epoch_at AND h.world_version<=w.version),
 population AS (SELECT m.* FROM society_pop_members m CROSS JOIN e CROSS JOIN w
 WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.world_version<=w.version)
 SELECT 
 (SELECT count(*) FROM e) epochRows,(SELECT count(*) FROM w) worldRows,
 (SELECT count(*) FROM people) activePeople,
 (SELECT count(*) FROM society_entities WHERE kind='npcs') legacyNpcRows,
 (SELECT count(*) FROM j) allJourneyRows,
 (SELECT count(*) FROM currentJ) currentJourneyRows,
 (SELECT count(*) FROM wellJ) structurallyMatchedCurrentJourneys,
 (SELECT count(*) FROM wellJ WHERE json_extract(state,'$.parentCheckpoint.pin.revision')=?3
 AND json_extract(state,'$.parentCheckpoint.pin.manifestDigest')=?4
 AND json_extract(state,'$.parentCheckpoint.seq')=0 AND json_type(state,'$.parentCheckpoint.digest')='null') parentOriginZero,
 (SELECT count(*) FROM wellJ WHERE json_extract(state,'$.ground.pose.scene')='street') currentStreetJourneys,
 (SELECT count(*) FROM wellJ WHERE json_extract(state,'$.ground.pose.scene')='indoor') currentIndoorJourneys,
 (SELECT count(*) FROM wellJ WHERE json_extract(state,'$.ground.pose.point[0]')<>CAST(json_extract(state,'$.ground.pose.point[0]') AS INTEGER)
 OR json_extract(state,'$.ground.pose.point[1]')<>CAST(json_extract(state,'$.ground.pose.point[1]') AS INTEGER)) fractionalCurrentJourneyPoints,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.ground.sourceLocation')='object') retainedSourceLocation,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.guide')='text') currentGuides,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.transit.saved')='object') metroSaved,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.air')='object') airRecords,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.link')='object') linkRecords,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.air.trip')='object') activeAir,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.link.trip')='object') activeLink,
 (SELECT count(*) FROM wellJ WHERE json_type(state,'$.metroMeter')='object') meterRecords,
 (SELECT count(*) FROM society_presence) allPresence,
 (SELECT count(*) FROM presence) activePeoplePresence,
 (SELECT count(*) FROM presence WHERE room='street') activeStreetPresence,
 (SELECT count(*) FROM presence WHERE room<>'street') activeNonStreetPresence,
 (SELECT count(*) FROM presence WHERE coalesce(vehicle,0)<>0) activeVehiclePresence,
 (SELECT count(*) FROM presence WHERE seen=0) persistedZeroHeartbeatPresence,
 (SELECT count(*) FROM presence a JOIN society_outfits o ON o.actor=a.actor) activePresenceWithOutfit,
 (SELECT count(*) FROM presence a JOIN society_outfits o ON o.actor=a.actor WHERE json_valid(o.detail)
 AND json_type(o.detail,'$.nativePositionArrival')='object') nativePositionArrivalRows,
 (SELECT count(*) FROM world63_formal_motion_heads) allFormalMotionHeads,
 (SELECT count(*) FROM heads WHERE subject_kind='player') currentPlayerMotionHeads,
 (SELECT count(*) FROM heads WHERE subject_kind='generated-npc') currentGeneratedNpcMotionHeads,
 (SELECT count(*) FROM heads WHERE subject_kind NOT IN ('player','generated-npc')) currentOtherMotionHeads,
 (SELECT count(*) FROM world63_formal_motion_receipts) historicalMotionReceipts,
 (SELECT count(*) FROM society_pop_members) allMaterializedPopulation,
 (SELECT count(*) FROM population) currentMaterializedPopulation,
 (SELECT count(*) FROM world63_family_npc_journeys_v1) familyNpcJourneyRows,
 (SELECT count(*) FROM world63_family_vehicle_live_v1) familyVehicleLiveRows,
 (SELECT count(*) FROM world63_family_vehicle_walk_v1) familyVehicleWalkRows,
 (SELECT count(*) FROM world63_region_frame_head_v1) regionalFrameHeads`;
export function positionHeadObservationQuery(pin,ancestor){
 const p=requirePin(pin),a=requirePin(ancestor);
 if(!sameRecord(p,signedCurrent)||!sameRecord(a,signedAncestor))
  throw Error('unverified original position inventory pin');
 return Object.freeze({sql:positionHeadObservationSQL,params:Object.freeze([p.revision,p.manifestDigest,a.revision,a.manifestDigest])});
}
export function summarizePositionHeadObservation(row){
 if(!row||Object.keys(row).length!==fields.length||fields.some(k=>!Object.hasOwn(row,k)||!Number.isSafeInteger(row[k])||row[k]<0))
  throw Error('unverified original position inventory aggregate');
 const counts=Object.freeze(Object.fromEntries(fields.map(k=>[k,row[k]])));
 if(counts.epochRows!==1||counts.worldRows!==1||counts.currentJourneyRows>counts.allJourneyRows||
 counts.structurallyMatchedCurrentJourneys>counts.currentJourneyRows||counts.parentOriginZero>counts.structurallyMatchedCurrentJourneys||
 counts.currentStreetJourneys+counts.currentIndoorJourneys!==counts.structurallyMatchedCurrentJourneys||
 counts.activePeoplePresence>counts.activePeople||counts.activePeoplePresence>counts.allPresence||
 counts.activeStreetPresence+counts.activeNonStreetPresence!==counts.activePeoplePresence||
 counts.activePresenceWithOutfit>counts.activePeoplePresence||
 counts.currentPlayerMotionHeads+counts.currentGeneratedNpcMotionHeads+counts.currentOtherMotionHeads>counts.allFormalMotionHeads||
 counts.currentMaterializedPopulation>counts.allMaterializedPopulation)
  throw Error('inconsistent original position inventory aggregate');
 return Object.freeze({format:'xl-position-head-observation-v1',counts,
  complete:false,uniquePositionCount:null,authenticatedPositionOwnerVerified:false,
  nonBlockingSaveVerified:false,continuityReceipt:null,authorizesWrite:false,releaseApproved:false});
}
