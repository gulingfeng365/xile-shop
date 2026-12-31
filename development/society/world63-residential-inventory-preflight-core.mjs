// Internal read-only registration preflight. Physical geometry and absence of
// observed conflicts do not establish vacancy/title/tenancy or permission.
export const residentialInventoryPreflightAuthority=Symbol('trusted residential inventory owner, read only');
export const catalogueSha='5feb0d523d20f50414f9137eacd07460efa5a23f9b994fa8260e771e53eba1e4';
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),v=>v.toString(16).padStart(2,'0')).join('');
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const fields=['epochId','epochAt','worldVersion','worldMs'];
const same=(a,b)=>fields.every(k=>a?.[k]===b?.[k]);
// Materialize only actual rights once per read snapshot, rather than scanning
// base identity rows for every candidate. Each original conflict predicate
// remains unchanged; matching is still conservative and epoch-bound for POP.
export const inventoryRightsSQL="WITH head AS (SELECT w.version,json_extract(w.body,'$.now') ms,w.body,e.request_id epoch_id,e.world_ms epoch_at FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version=?1 AND e.request_id=?2 AND e.world_ms=?3), candidates AS (SELECT h.epoch_id,h.epoch_at,h.body, json_extract(a.value,'$[0]') home_id,json_extract(a.value,'$[1]') floor_key,json_extract(a.value,'$[2]') door_id,json_extract(a.value,'$[4]') legacy_market_unit,json_extract(a.value,'$[5]') floor FROM head h,json_each(?4) a), legacy_rights AS MATERIALIZED (SELECT json_extract(j.value,'$.home') home_ref,json_extract(j.value,'$.door') door_ref,json_extract(j.value,'$.unit') unit_ref,json_type(j.value,'$.floor') floor_type,json_extract(j.value,'$.floor') floor_value FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j WHERE e.kind IN ('people','npcs') AND j.type='object' AND coalesce(json_extract(j.value,'$.home'),json_extract(j.value,'$.door'),json_extract(j.value,'$.unit')) IS NOT NULL),\n typed_rights AS MATERIALIZED (SELECT json_extract(j.value,'$.home') home_ref,json_extract(j.value,'$.door') door_ref,json_extract(j.value,'$.unit') unit_ref,json_type(j.value,'$.floor') floor_type,json_extract(j.value,'$.floor') floor_value FROM society_npc_economic_principals e JOIN json_each(json_array(json_extract(e.actor_json,'$.birthHome'),json_extract(e.actor_json,'$.lease'),json_extract(e.actor_json,'$.homeTitle'))) j WHERE j.type='object' AND coalesce(json_extract(j.value,'$.home'),json_extract(j.value,'$.door'),json_extract(j.value,'$.unit')) IS NOT NULL),\n pop_rights AS MATERIALIZED (SELECT p.epoch_id,p.epoch_at,json_extract(p.current_json,'$.homeId') home_ref FROM society_pop_members p JOIN head h ON p.epoch_id=h.epoch_id AND p.epoch_at=h.epoch_at WHERE json_extract(p.current_json,'$.homeId') IS NOT NULL)\n SELECT c.home_id,EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1 r WHERE r.epoch_id=c.epoch_id AND r.epoch_at=c.epoch_at AND (r.home_id=c.home_id OR r.floor_key=c.floor_key)) registered,\n EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 r WHERE r.epoch_id=c.epoch_id AND r.epoch_at=c.epoch_at AND r.home_id=c.home_id) assigned,\n EXISTS(SELECT 1 FROM json_each(c.body,'$.development') d WHERE d.key=c.door_id) OR EXISTS(SELECT 1 FROM json_each(c.body,'$.works') d WHERE d.key=c.door_id) changed,\n EXISTS(SELECT 1 FROM legacy_rights j WHERE (\n (j.home_ref=c.door_id OR j.home_ref=c.floor_key OR j.home_ref=c.home_id)\n OR (substr(j.home_ref,1,length(c.door_id)+1)=c.door_id||'#' AND\n  (CAST(substr(j.home_ref,length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(j.home_ref,length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(j.home_ref,length(c.door_id)+2) GLOB '*[^0-9]*')))\n OR ((j.door_ref=c.door_id OR j.unit_ref=c.legacy_market_unit) AND\n (j.floor_type IS NOT 'integer' OR j.floor_value=c.floor))\n  )) legacy,\n EXISTS(SELECT 1 FROM typed_rights j WHERE (\n (j.home_ref=c.door_id OR j.home_ref=c.floor_key OR j.home_ref=c.home_id)\n OR (substr(j.home_ref,1,length(c.door_id)+1)=c.door_id||'#' AND\n  (CAST(substr(j.home_ref,length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(j.home_ref,length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(j.home_ref,length(c.door_id)+2) GLOB '*[^0-9]*')))\n OR ((j.door_ref=c.door_id OR j.unit_ref=c.legacy_market_unit) AND\n (j.floor_type IS NOT 'integer' OR j.floor_value=c.floor))\n  )) typed,\n EXISTS(SELECT 1 FROM pop_rights p WHERE p.epoch_id=c.epoch_id AND p.epoch_at=c.epoch_at AND (\n p.home_ref IN (c.home_id,c.floor_key,c.door_id)\n OR (substr(p.home_ref,1,length(c.door_id)+1)=c.door_id||'#' AND\n (CAST(substr(p.home_ref,length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(p.home_ref,length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(p.home_ref,length(c.door_id)+2) GLOB '*[^0-9]*'))))) pop\n FROM candidates c ORDER BY c.home_id";
const flags=['registered','assigned','changed','legacy','typed','pop'];
export function createResidentialInventoryPreflight(deps,authority){
 if(authority!==residentialInventoryPreflightAuthority||!['openCatalogue','readWorldGeometry','verifyGeometry'].every(k=>typeof deps?.[k]==='function'))return null;
 return async function run(env,{rawCatalogue,pin,offset=0,limit=64}){
  try{
   if(typeof rawCatalogue!=='string'||await sha(rawCatalogue)!==catalogueSha||!nat(offset)||!nat(limit)||limit<1||limit>64||!pin||!nat(pin.epochAt)||!nat(pin.worldVersion)||!nat(pin.worldMs)||typeof pin.epochId!=='string')return null;
   const cat=await deps.openCatalogue(rawCatalogue);
   if(cat?.proofSha!==catalogueSha||cat.size!==5746)return null;
   const list=JSON.parse(rawCatalogue).rows.map(([door,legacyMarketUnit,city,district,floor])=>({door,legacyMarketUnit,city,district,floor,homeId:door+'#'+floor+'01'}))
    .sort((a,b)=>a.city-b.city||a.door.localeCompare(b.door)||a.floor-b.floor);
   const batch=list.slice(offset,offset+limit);if(!batch.length)return null;
   const g=await deps.readWorldGeometry(env,pin);if(!g||!same(g,pin)||!g.map||typeof g.geometryDigest!=='string')return null;
   const rows=[];
   for(const v of batch){
    const r=await cat.get(v.homeId);if(!r||r.homeId!==v.homeId||r.floor!==v.floor||r.city!==v.city||r.legacyMarketUnit!==v.legacyMarketUnit)return null;
    const live=await deps.verifyGeometry(g.map,r,pin);
    const valid=live?.verified===true&&live.epochId===pin.epochId&&live.epochAt===pin.epochAt&&live.worldVersion===pin.worldVersion&&live.homeId===r.homeId&&live.geometrySha===r.geometrySha&&live.independentFloorKey===r.floorKey&&live.legacyMarketUnit===r.legacyMarketUnit&&live.legacyMarketFloor===r.legacyMarketFloor&&live.currentlyResidential===true&&live.safeDoorAndStairs===true&&nat(live.sleepingPlacesVerified)&&live.sleepingPlacesVerified>=1&&live.sleepingPlacesVerified<=4;
    rows.push([r.homeId,r.floorKey,r.door,r.city,r.legacyMarketUnit,r.floor,r.geometrySha,valid,valid?live.sleepingPlacesVerified:null]);
   }
   const db=env.XILE_DB,readRights=async()=> (await db.prepare(inventoryRightsSQL).bind(pin.worldVersion,pin.epochId,pin.epochAt,JSON.stringify(rows)).all()).results;
   const rights=await readRights();if(!Array.isArray(rights)||rights.length!==rows.length||new Set(rights.map(x=>x.home_id)).size!==rows.length||rights.some(x=>!flags.every(k=>x[k]===0||x[k]===1)))return null;
   const after=await deps.readWorldGeometry(env,pin);if(!after||!same(after,pin)||after.geometryDigest!==g.geometryDigest||JSON.stringify(await readRights())!==JSON.stringify(rights))return null;
   const clear=[],stats={catalogueSize:cat.size,scanned:rows.length,geometryVerified:0,geometrySleepingPlaces:0,conflictsObserved:0,clearGeometry:0,clearGeometrySleepingPlaces:0,legalVacancyVerified:0,grantReady:0};
   for(const row of rows){const [homeId,floorKey,door,city,legacyMarketUnit,floor,geometrySha,verified,sleep]=row;const status=rights.find(x=>x.home_id===homeId);if(!status)return null;
    if(verified){stats.geometryVerified++;stats.geometrySleepingPlaces+=sleep;}
    if(flags.some(k=>status[k]))stats.conflictsObserved++;
    else if(verified){stats.clearGeometry++;stats.clearGeometrySleepingPlaces+=sleep;
     // Unsigned request to domain owner, NOT a grant or a vacancy proof.
     clear.push({homeId,floorKey,door,city,geometrySha,sleepingPlacesVerified:sleep,request:{domain:'world63-physical-unit-registration-v1',basis:'formal-address-registration-only',epochId:pin.epochId,epochAt:pin.epochAt,worldVersion:pin.worldVersion,homeId,geometrySha,catalogueProofSha:catalogueSha},legalVacancy:null,approved:false});
    }
   }
   return {readOnly:true,scope:'bounded-existing-physical-floor-preflight',pin,geometryDigest:g.geometryDigest,offset,nextOffset:offset+rows.length<list.length?offset+rows.length:null,stats,clearCandidates:clear,registrationOrAssignmentWrites:0};
  }catch{return null}
 };
}
