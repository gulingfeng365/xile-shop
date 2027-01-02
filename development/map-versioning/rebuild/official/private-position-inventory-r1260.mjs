// R1260 original private-owner inventory source ONLY. Not a public route,
// query executor, authorization provider or release receipt. The existing
// native station/position owner must authenticate and execute this statement
// privately on XILE_DB; this module never calls a database. Do not log rows.
import {requirePin} from '../../../../site/city2d-map-contract.js';
import {sameRecord as same} from '../json-equal.mjs';
import {lifeScope} from './actor.mjs';

const currentPin=Object.freeze({"world":"YD","major":1,"minor":0,"frame":"XL-KM-SE-1","unitsPerMetre":24,"revision":"xl-map-02-05f56dbbb7a3b6f9ac5af2f9","manifestDigest":"306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27"});
const rootPin=Object.freeze({"world":"YD","major":1,"minor":0,"frame":"XL-KM-SE-1","unitsPerMetre":24,"revision":"xl-map-02-abaac880d253f4eb34be3271","manifestDigest":"83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee"});
const cap=4096;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const str=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0);
const integerPoint=p=>finitePoint(p)&&p.every(Number.isSafeInteger);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const abort=()=>{throw Error('unverified private position inventory observation')};
async function digest(text){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function childScope(key){
 return digest(JSON.stringify(['world63-map-child-v1',key,rootPin.revision,rootPin.manifestDigest,currentPin.revision,currentPin.manifestDigest]));
}
const countsKeys=['people','personRowsTotal','personRowsInvalidJson','personRowsFutureRevision','journeys','presence','outfits','allOutfits','invalidOutfits','motion','population','legacyNpcRows','historicalMotionReceipts','familyNpcJourneyRows','familyNpcStepRows','familyVehicleLiveRows','familyVehicleWalkRows','regionalFrameHeads','regionalFrameEvents','regionalSourceWatermarks'];
const rawKeys=['people','journeys','presence','outfits','motion','population'];
const categories=['invalidActiveIdentity','invalidPersonRowsUnresolved','futurePersonRowsUnresolved','duplicateActiveCidClaims','invalidCurrentRegistry','duplicateCurrentRegistryOrdinal','crossOwnerCidClaims','scopeCollision','unmatchedJourneyRows','malformedJourneyRows','currentParentCheckpointMismatch','ancestorOnlyOwners','presenceWithoutActiveRole','presenceUnboundLaterLife','invalidPresence','outfitWithoutActiveRole','invalidOutfitRowsUnresolved','nativePositionArrivalOwners','formalHistoricalHeads','formalUnknownOrInvalidHeads','legacyVehiclePositionOwners','legacyOtherOccupancyOwners','legacyIndoorFrameUnresolvedOwners','modernIndoorGeometryUnresolvedOwners','modernRetainedOldGeometryOwners','modernGuideOwners','modernTransportStateUnresolvedOwners','legacyActiveTransportOwners','legacyReceiptHistoryOwners','registeredParkingArrivalOwners','currentSourceOverlapOwners','numericStreetPointDisagreementOwners','activePeopleWithoutMatchedCurrentSource','materializedRegistryWithoutConfirmedPosition','legacyNpcPositionOwnerUnresolved','familyMotionOwnerUnresolved','regionalPositionOwnerUnresolved'];

// Single SQLite read statement: header and every bounded native source row
// are one observation, never independently page a changing live inventory.
// Expected counts include historical/orphan rows. Above the bound, a real
// original bounded-page owner with a durable same-head fence is required.
// Untyped legacy-NPC and other owners are COUNTED, not interpreted as live.
export const privatePositionInventorySQL=`WITH e AS (
 SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), w AS (
 SELECT version,json_extract(body,'$.now') world_ms FROM society_world
 WHERE singleton=1 AND json_valid(body) AND json_extract(body,'$.format')=2
), people AS (
 SELECT p.entity_id uid,p.revision,json_extract(p.body,'$.cid') cid,
 coalesce(json_extract(p.body,'$.generation'),1) generation,
 CASE WHEN json_extract(p.body,'$.railJourney') IS NOT NULL OR json_extract(p.body,'$.metro2Journey') IS NOT NULL
 OR json_extract(p.body,'$.tram') IS NOT NULL OR json_extract(p.body,'$.ride') IS NOT NULL
 OR json_extract(p.body,'$.busRide') IS NOT NULL OR json_extract(p.body,'$.coastRide') IS NOT NULL
 OR coalesce(json_extract(p.body,'$.flight.until'),0)>w.world_ms THEN 1 ELSE 0 END legacyActive,
 CASE WHEN (coalesce(json_type(p.body,'$.railHistory'),'null')<>'null' AND (json_type(p.body,'$.railHistory')<>'array' OR json_array_length(p.body,'$.railHistory')>0))
 OR coalesce(json_type(p.body,'$.metro2History'),'null')<>'null' THEN 1 ELSE 0 END legacyHistory,
 CASE WHEN coalesce(json_type(p.body,'$.caravan.vehicleParking.footHead.mapArrival'),'null')<>'null'
 OR coalesce(json_type(p.body,'$.caravan.vehicleParking.lastPickupProof.mapDeparture'),'null')<>'null' THEN 1 ELSE 0 END parkArrival,
 CASE WHEN coalesce(json_extract(p.body,'$.swimming.active'),0)<>0 OR coalesce(json_extract(p.body,'$.armory.case.stage'),'') IN ('custody','criminalHold','sentence') OR coalesce(json_extract(p.body,'$.knockedOutUntil'),0)>w.world_ms THEN 1 ELSE 0 END otherOccupancy
 FROM society_entities p CROSS JOIN w
 WHERE p.kind='people' AND p.revision<=w.version AND json_valid(p.body)
 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND coalesce(json_extract(p.body,'$.deceased'),0)=0
 AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead'
), header AS (
 SELECT json_object('epochRows',(SELECT count(*) FROM e),'worldRows',(SELECT count(*) FROM w),
 'epochId',(SELECT epoch_id FROM e),'epochAt',(SELECT epoch_at FROM e),'worldVersion',(SELECT version FROM w),
 'counts',json_object(
 'people',(SELECT count(*) FROM people),'personRowsTotal',(SELECT count(*) FROM society_entities WHERE kind='people'),
 'personRowsInvalidJson',(SELECT count(*) FROM society_entities WHERE kind='people' AND NOT json_valid(body)),
 'personRowsFutureRevision',(SELECT count(*) FROM society_entities p CROSS JOIN w WHERE p.kind='people' AND p.revision>w.version),'journeys',(SELECT count(*) FROM world63_map_journeys_v1),
 'presence',(SELECT count(*) FROM society_presence),'outfits',(SELECT count(*) FROM society_outfits WHERE json_valid(detail) AND coalesce(json_type(detail,'$.nativePositionArrival'),'null')<>'null'),
 'allOutfits',(SELECT count(*) FROM society_outfits),'invalidOutfits',(SELECT count(*) FROM society_outfits WHERE coalesce(json_valid(detail),0)=0),
 'motion',(SELECT count(*) FROM world63_formal_motion_heads),'population',(SELECT count(*) FROM society_pop_members),
 'legacyNpcRows',(SELECT count(*) FROM society_entities WHERE kind='npcs'),
 'historicalMotionReceipts',(SELECT count(*) FROM world63_formal_motion_receipts),
 'familyNpcJourneyRows',(SELECT count(*) FROM world63_family_npc_journeys_v1),
 'familyNpcStepRows',(SELECT count(*) FROM world63_family_npc_steps_v1),
 'familyVehicleLiveRows',(SELECT count(*) FROM world63_family_vehicle_live_v1),
 'familyVehicleWalkRows',(SELECT count(*) FROM world63_family_vehicle_walk_v1),
 'regionalFrameHeads',(SELECT count(*) FROM world63_region_frame_head_v1),
 'regionalFrameEvents',(SELECT count(*) FROM world63_region_frame_event_v1),
 'regionalSourceWatermarks',(SELECT count(*) FROM world63_region_source_watermark_v1))) payload
), eligible AS MATERIALIZED (SELECT 1 FROM header WHERE
 json_extract(payload,'$.counts.people')+json_extract(payload,'$.counts.journeys')+
 json_extract(payload,'$.counts.presence')+json_extract(payload,'$.counts.outfits')+
 json_extract(payload,'$.counts.motion')+json_extract(payload,'$.counts.population')<4096),
 streamA AS MATERIALIZED (
 SELECT 0 rank,'header' kind,payload FROM header
 UNION ALL SELECT 1,'people',json_array(uid,revision,cid,generation,legacyActive,legacyHistory,parkArrival,otherOccupancy) FROM eligible CROSS JOIN people
 UNION ALL SELECT 2,'journeys',json_array(scope,revision,seq,state_json) FROM eligible CROSS JOIN world63_map_journeys_v1
 UNION ALL SELECT 3,'presence',json_array(actor,room,x,y,vehicle,seen) FROM eligible CROSS JOIN society_presence
), streamB AS MATERIALIZED (
 SELECT 4 rank,'outfits' kind,json_array(actor) payload FROM eligible CROSS JOIN society_outfits WHERE json_valid(detail) AND coalesce(json_type(detail,'$.nativePositionArrival'),'null')<>'null'
 UNION ALL SELECT 5,'motion',json_array(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y,h.last_request,
 r.request_id,r.cid,r.generation,r.expected_seq,r.world_version,r.world_ms,r.real_ms,r.topology_hash,r.x,r.y,r.payload_hash)
 FROM eligible CROSS JOIN world63_formal_motion_heads h LEFT JOIN world63_formal_motion_receipts r
 ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 UNION ALL SELECT 6,'population',json_array(epoch_id,epoch_at,ordinal,cid,generation,world_version,revision,
 CASE WHEN json_valid(current_json) THEN json_extract(current_json,'$.lifeState') ELSE NULL END) FROM eligible CROSS JOIN society_pop_members
), stream AS MATERIALIZED (SELECT * FROM streamA UNION ALL SELECT * FROM streamB)
SELECT kind,payload FROM stream ORDER BY rank LIMIT ?1`;

export function privatePositionInventoryStatement(pin,ancestor){
 if(!same(requirePin(pin),currentPin)||!same(requirePin(ancestor),rootPin))abort();
 return Object.freeze({sql:privatePositionInventorySQL,params:Object.freeze([cap+1]),
  privateNativeCallerOnly:true,authorizesWrite:false,releaseApproved:false});
}

function baseResult(counts,unresolved,ownership=null){
 return Object.freeze({format:'xl-original-private-position-observation-v1',
  counts:counts&&Object.freeze({...counts}),unresolved:Object.freeze({...unresolved}),
  ownership:ownership&&Object.freeze({...ownership}),complete:false,uniquePositionCount:null,
  authenticatedPositionOwnerVerified:false,geometryRetentionVerified:false,durableFenceVerified:false,
  nonBlockingSaveVerified:false,continuityReceipt:null,authorizesWrite:false,releaseApproved:false,mayActivate:false});
}
function stateFrom(row,key,pin){
 const [scope,revision,sequence,raw]=row;
 if(scope!==key||revision!==pin.revision||!nat(sequence)||sequence===0||typeof raw!=='string'||raw.length>65536)return null;
 let s;try{s=JSON.parse(raw)}catch{return null}
 const p=s?.ground?.pose,t=s?.transit;
 if(s?.format!=='xl-owner-scene-v1'||s.scope!==key||!same(s.pin,pin)||!same(p?.pin,pin)||!same(t?.pin,pin)||
  !nat(p?.seq)||!nat(t?.seq)||!finitePoint(p?.point)||!str(p.district)||
  !['street','indoor'].includes(p.scene)||(p.scene==='indoor'&&(!str(p.door)||!nat(p.level)||p.level===0))||
  !(s.guide===null||str(s.guide)))return null;
 return {s,p,t,raw,sequence};
}
function currentReceipt(r,h){
 const [epoch,at,kind,key,cid,generation,seq,version,ms,real,topology,x,y,last,receipt,rcid,rgen,expected,rv,rms,rr,rt,rx,ry,payload]=r;
 return epoch===h.epochId&&at===h.epochAt&&nat(version)&&version<=h.worldVersion&&
  str(kind)&&str(key)&&str(cid)&&nat(generation)&&generation>0&&nat(seq)&&
  nat(ms)&&nat(real)&&hex(topology)&&integerPoint([x,y])&&str(last)&&
  receipt===last&&rcid===cid&&rgen===generation&&Number.isSafeInteger(expected)&&expected+1===seq&&
  rv===version&&rms===ms&&rr===real&&rt===topology&&rx===x&&ry===y&&hex(payload);
}
const tuple=(v,n)=>Array.isArray(v)&&v.length===n;
const mask=(state)=>({root:!!state.root,modern:!!state.modern,legacy:!!state.legacy,motion:!!state.motion});

// Pure private reducer: only aggregate counts leave it. It never chooses one
// source over a conflicting source, returns a location, or authorizes a move.
// The native owner must still validate all geometry, receipts, scene/level,
// retained old frames, release continuity and final durable CAS.
export async function summarizePrivatePositionInventory(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>cap+1)abort();
 let h;try{if(rows[0]?.kind!=='header'||typeof rows[0].payload!=='string')abort();h=JSON.parse(rows[0].payload)}catch{abort()}
 if(!exact(h,['epochRows','worldRows','epochId','epochAt','worldVersion','counts'])||
  h.epochRows!==1||h.worldRows!==1||!str(h.epochId)||!nat(h.epochAt)||!nat(h.worldVersion)||
  !exact(h.counts,countsKeys)||countsKeys.some(k=>!nat(h.counts[k])))abort();
 const total=rawKeys.reduce((n,k)=>n+h.counts[k],1);
 if(!Number.isSafeInteger(total))abort();
 if(h.counts.outfits+h.counts.invalidOutfits>h.counts.allOutfits||h.counts.people>h.counts.personRowsTotal||h.counts.personRowsInvalidJson>h.counts.personRowsTotal||h.counts.personRowsFutureRevision>h.counts.personRowsTotal)abort();
 if(total>cap){if(rows.length!==1)abort();return baseResult(h.counts,{boundedSnapshotOwnerRequired:true})}
 if(rows.length!==total)abort();
 const groups=Object.fromEntries(rawKeys.map(k=>[k,[]]));
 for(const row of rows.slice(1)){
  if(!Object.hasOwn(groups,row?.kind)||typeof row.payload!=='string'||row.payload.length>262144)abort();
  let value;try{value=JSON.parse(row.payload)}catch{abort()}
  groups[row.kind].push(value);
 }
 if(rawKeys.some(k=>groups[k].length!==h.counts[k]))abort();
 const unresolved=Object.fromEntries(categories.map(k=>[k,0]));
 const ownership={validActivePeople:0,validCurrentMaterialized:0,matchedCurrentModernOwners:0,matchedRootOwners:0,
  matchedLegacyOwners:0,matchedLegacyOrdinaryStreetOwners:0,matchedFormalPlayerOwners:0,matchedFormalNpcOwners:0,distinctPeopleWithAttributedCurrentSource:0,
  distinctPeopleWithAnyRetainedSource:0,distinctGeneratedWithFormalSource:0};
 unresolved.invalidOutfitRowsUnresolved=h.counts.invalidOutfits;
 unresolved.invalidPersonRowsUnresolved=h.counts.personRowsInvalidJson;
 unresolved.futurePersonRowsUnresolved=h.counts.personRowsFutureRevision;
 const active=new Map(),scopes=new Map(),cidClaims=new Map(),npc=new Map();
 const claim=(cid,kind)=>{const old=cidClaims.get(cid)??[];old.push(kind);cidClaims.set(cid,old)};
 const putScope=(id,state,kind)=>{if(scopes.has(id)){unresolved.scopeCollision++;scopes.set(id,null)}else scopes.set(id,{state,kind})};
 for(const v of groups.people){
  if(!tuple(v,8)){unresolved.invalidActiveIdentity++;continue}
  const [uid,revision,cid,generation,legacyActive,legacyHistory,parkArrival,otherOccupancy]=v;
  if(!str(uid)||!nat(revision)||revision>h.worldVersion||!str(cid)||!nat(generation)||generation===0||
   ![legacyActive,legacyHistory,parkArrival,otherOccupancy].every(x=>x===0||x===1)||active.has(uid)){unresolved.invalidActiveIdentity++;continue}
  const key=await lifeScope(uid,{epochId:h.epochId,epochAt:h.epochAt,cid,generation});
  const child=await childScope(key);
  const state={cid,generation,key,child,legacyActive,legacyHistory,parkArrival,otherOccupancy,root:null,modern:null,legacy:null,motion:null};
  active.set(uid,state);putScope(key,state,'root');putScope(child,state,'modern');claim(cid,'people');
  ownership.validActivePeople++;
  if(legacyActive)unresolved.legacyActiveTransportOwners++;
  if(legacyHistory)unresolved.legacyReceiptHistoryOwners++;
  if(parkArrival)unresolved.registeredParkingArrivalOwners++;
  if(otherOccupancy)unresolved.legacyOtherOccupancyOwners++;
 }
 for(const v of groups.population){
  if(!tuple(v,8)){unresolved.invalidCurrentRegistry++;continue}
  const [epoch,at,ordinal,cid,generation,version,revision,lifeState]=v;
  if(epoch!==h.epochId||at!==h.epochAt)continue;
  if(!nat(ordinal)||!str(cid)||!nat(generation)||!generation||!nat(version)||version>h.worldVersion||
    !nat(revision)||!str(lifeState)){unresolved.invalidCurrentRegistry++;continue}
  if(lifeState!=='active')continue;
  const k=String(ordinal);
  if(npc.has(k)){unresolved.duplicateCurrentRegistryOrdinal++;if(npc.get(k))ownership.validCurrentMaterialized--;npc.set(k,null);continue}
  npc.set(k,{cid,generation,motion:null});claim(cid,'generated');ownership.validCurrentMaterialized++;
 }
 for(const kinds of cidClaims.values()){
  if(kinds.filter(x=>x==='people').length>1)unresolved.duplicateActiveCidClaims++;
  if(kinds.length>1)unresolved.crossOwnerCidClaims++;
 }
 const seenJourneys=new Set();
 for(const row of groups.journeys){
  if(!tuple(row,4)||!hex(row[0])||seenJourneys.has(row[0])){unresolved.malformedJourneyRows++;continue}
  seenJourneys.add(row[0]);const binding=scopes.get(row[0]);
  if(!binding){unresolved.unmatchedJourneyRows++;continue}
  const {state,kind}=binding,parsed=stateFrom(row,row[0],kind==='root'?rootPin:currentPin);
  if(!parsed){unresolved.malformedJourneyRows++;continue}
  state[kind]=parsed;
 }
 for(const state of active.values()){
  if(state.modern){
   // The actual R1260 first-generation owner requires exact historical
   // parent raw+seq, or genuine absence. A malformed parent is unresolved.
   const root=state.root,rootRowSeen=seenJourneys.has(state.key);
   const checkpoint={pin:rootPin,seq:root?.sequence??0,digest:root?await digest(root.raw):null};
   if((rootRowSeen&&!root)||state.modern.sequence<=checkpoint.seq||!same(state.modern.s.parentCheckpoint,checkpoint)){
    unresolved.currentParentCheckpointMismatch++;state.modern=null;
   }
  }
  if(state.root){ownership.matchedRootOwners++;if(!state.modern)unresolved.ancestorOnlyOwners++}
  if(state.modern){ownership.matchedCurrentModernOwners++;
   if(state.modern.p.scene==='indoor')unresolved.modernIndoorGeometryUnresolvedOwners++;
   if(state.modern.s.ground.sourceLocation!=null)unresolved.modernRetainedOldGeometryOwners++;
   if(state.modern.s.guide!==null)unresolved.modernGuideOwners++;
   if(state.modern.t.saved!==null||state.modern.s.air!=null||state.modern.s.link!=null||state.modern.s.metroMeter!=null)unresolved.modernTransportStateUnresolvedOwners++;
  }
 }
 const seenPresence=new Set();
 for(const v of groups.presence){
  if(!tuple(v,6)||!str(v[0])||seenPresence.has(v[0])){unresolved.invalidPresence++;continue}
  const [uid,room,x,y,vehicle,seen]=v;seenPresence.add(uid);const state=active.get(uid);
  if(!state){unresolved.presenceWithoutActiveRole++;continue}
  // Original openActor accepts historical legacy street only in first life.
  // A legacy interior is never assumed equivalent to a modern local floor.
  if(state.generation!==1){unresolved.presenceUnboundLaterLife++;continue}
  if(!str(room)||!integerPoint([x,y])||!nat(vehicle)||!nat(seen)){unresolved.invalidPresence++;continue}
  state.legacy={room,point:[x,y],vehicle};ownership.matchedLegacyOwners++;
  if(room!=='street')unresolved.legacyIndoorFrameUnresolvedOwners++;
  if(vehicle)unresolved.legacyVehiclePositionOwners++;
  if(room==='street'&&!vehicle)ownership.matchedLegacyOrdinaryStreetOwners++;
 }
 const seenOutfit=new Set();
 for(const v of groups.outfits){
  if(!tuple(v,1)||!str(v[0])||seenOutfit.has(v[0]))abort();
  seenOutfit.add(v[0]);if(!active.has(v[0]))unresolved.outfitWithoutActiveRole++;
  else unresolved.nativePositionArrivalOwners++;
 }
 const motionKeys=new Set();
 for(const r of groups.motion){
  if(!tuple(r,25)){unresolved.formalUnknownOrInvalidHeads++;continue}
  const [epoch,at,kind,key,cid,generation]=r,sourceKey=JSON.stringify([epoch,at,kind,key]);
  if(motionKeys.has(sourceKey)){unresolved.formalUnknownOrInvalidHeads++;continue}motionKeys.add(sourceKey);
  if(epoch!==h.epochId||at!==h.epochAt){unresolved.formalHistoricalHeads++;continue}
  const state=kind==='player'?active.get(key):kind==='generated-npc'?npc.get(key):null;
  if(!state||state.cid!==cid||state.generation!==generation||!currentReceipt(r,h)||state.motion){
   unresolved.formalUnknownOrInvalidHeads++;continue
  }
  state.motion={point:[r[11],r[12]]};
  if(kind==='player')ownership.matchedFormalPlayerOwners++;
  else ownership.matchedFormalNpcOwners++;
 }
 for(const state of active.values()){
  const m=mask(state),n=Number(m.modern)+Number(m.legacy)+Number(m.motion);
  if(n)ownership.distinctPeopleWithAttributedCurrentSource++;else unresolved.activePeopleWithoutMatchedCurrentSource++;
  if(n||m.root)ownership.distinctPeopleWithAnyRetainedSource++;
  if(n>1)unresolved.currentSourceOverlapOwners++;
  const street=[];
  if(state.modern?.p.scene==='street')street.push(state.modern.p.point);
  if(state.legacy?.room==='street'&&!state.legacy.vehicle)street.push(state.legacy.point);
  if(state.motion)street.push(state.motion.point);
  if(street.length>1&&street.some(p=>!same(p,street[0])))unresolved.numericStreetPointDisagreementOwners++;
 }
 for(const state of npc.values()){if(state?.motion)ownership.distinctGeneratedWithFormalSource++;else unresolved.materializedRegistryWithoutConfirmedPosition++}
 unresolved.legacyNpcPositionOwnerUnresolved=h.counts.legacyNpcRows;
 // These are independent source record counts, not people or live points.
 unresolved.familyMotionOwnerUnresolved=h.counts.familyNpcJourneyRows+h.counts.familyNpcStepRows+h.counts.familyVehicleLiveRows+h.counts.familyVehicleWalkRows;
 unresolved.regionalPositionOwnerUnresolved=h.counts.regionalFrameHeads+h.counts.regionalFrameEvents+h.counts.regionalSourceWatermarks;
 return baseResult(h.counts,unresolved,ownership);
}
