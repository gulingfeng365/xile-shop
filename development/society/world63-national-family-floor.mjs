// Read-only adapter for a separate, already installed, signed family floor.
// Selecting a geometrical option cannot create an installation, a residence,
// an entry point, or tenancy. Never reinterpret an existing one-bed address.
import {planUrbanFamilyOrStudios,chooseExclusiveHousingGeometry,
 urbanFamilyGeometryAuthority as G} from '../../site/city2d-urban-family-interiors.js';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
import {residentialGrantBytes,residentialGeometryProofSha} from './world63-residential-unit-registration.mjs';
import {tenureShardSQL} from './world63-housing-tenure-shard.mjs';
import {national} from '../../site/city2d-grid.js';

const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160;
const time=n=>Number.isSafeInteger(n)&&n>=0;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',residentialGrantBytes(x))),
 n=>n.toString(16).padStart(2,'0')).join('');

// A room with its own number is still a competing right on a whole floor.
// Include other NPC principals, in addition to tenureShardSQL's native rows.
export function typedFloorConflicts(db,row){
 return db.prepare(`WITH target AS (SELECT ? door, ? unit, ? floor, ? floorKey),
  claims AS (SELECT j.value claim,json_extract(j.value,'$.home') home
   FROM society_npc_economic_principals t JOIN json_each(json_array(json_extract(t.actor_json,'$.lease'),
    json_extract(t.actor_json,'$.homeTitle'),json_extract(t.actor_json,'$.birthHome'))) j
   WHERE j.type='object')
  SELECT count(*) conflicts FROM claims CROSS JOIN target WHERE home IN(door,floorKey)
   OR (substr(home,1,length(door)+1)=door||'#' AND
    (CAST(substr(home,length(door)+2) AS INTEGER)/100=floor OR substr(home,length(door)+2) NOT GLOB '[0-9]*'
    OR substr(home,length(door)+2) GLOB '*[^0-9]*'))
   OR ((json_extract(claim,'$.door')=door OR json_extract(claim,'$.unit')=unit)
    AND (json_type(claim,'$.floor') IS NOT 'integer' OR json_extract(claim,'$.floor')=floor))`)
  .bind(row.door,row.legacyMarketUnit,row.floor,row.floorKey);
}

export async function describeFamilyFloor(live,row,beds){
 if(![2,3,4].includes(beds)||!hex(live?.geometryDigest)||!hex(row?.geometrySha)||!hex(row.layoutSha))return null;
 const base=await verifyRegisteredFloorGeometry(live.map,row,live);
 if(!base?.verified||base.sleepingPlacesVerified!==1)return null;
 const tile=live.map.at(...row.entrance),lot=tile.lots.find(l=>l.plotId===row.door);
 const choices=planUrbanFamilyOrStudios(live.map,tile,lot,row.floor,G);
 const selected=chooseExclusiveHousingGeometry(choices,{kind:'whole-floor-family',exclusiveGroup:row.floorKey,beds},G);
 if(!selected?.consumesAllRoomKeys||selected.homeId!==row.homeId||selected.bedCount!==beds||
  selected.mayAllocate!==false||selected.privateBedroomCount!==2||selected.unitCount!==1||
  !selected.reservedRoomKeys.includes(row.homeId)||new Set(selected.reservedRoomKeys).size!==selected.reservedRoomKeys.length||
  choices.allRoomKeys.length!==selected.reservedRoomKeys.length||
  !choices.allRoomKeys.every((k,i)=>selected.reservedRoomKeys[i]===k))return null;
 return {base,selected,shape:{baseLayoutSha:row.layoutSha,geometrySha:row.geometrySha,catalogueProofSha:residentialGeometryProofSha,
  geometryDigest:live.geometryDigest,floorKey:row.floorKey,homeId:row.homeId,layoutSha:await hash(selected),
  roomKeysSha:await hash(choices.allRoomKeys),beds}};
}

export function installedFamilyFloorStatement(db,world,row){
 return db.prepare(`SELECT approval_json,signature_hex,installed_at FROM world63_workday_family_floor_v1
  WHERE epoch_id=? AND epoch_at=? AND floor_key=? AND home_id=? LIMIT 2`)
  .bind(world.epochId,world.epochAt,row.floorKey,row.homeId);
}

const single=x=>x?.success!==false&&x?.results?.length===1?x.results[0]:null;
export async function readInstalledFamilyFloor({env,isolated,readTrustedIssuer,live,row,binding,pending=false}={}){
 try{
  const db=env?.XILE_DB;
  const enabled=()=>national&&isolated===true&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&db?.batch&&db===env.XILE_DB;
  if(!enabled()||!key(live?.epochId)||!time(live.epochAt)||!time(live.worldVersion)||!time(live.worldMs)||
   !key(binding?.batchApprovalId)||!key(binding.householdId)||!hex(binding.sourceDigest))return null;
  const {batchApprovalId,householdId,sourceDigest,memberCount,registeredAt,registrationVersion}=binding;
  const geometry=await describeFamilyFloor(live,row,memberCount);
  if(!geometry)return null;
  const {shape,base,selected}=geometry;
  const read=()=>installedFamilyFloorStatement(db,live,row);
  const record=await read().first();
  if(!record||!time(record.installed_at)||!/^([0-9a-f]{2}){64}$/.test(record.signature_hex)||
   typeof record.approval_json!=='string'||record.approval_json.length>4096)return null;
  const {issuerKeyId,issuedAt,expiresAt,worldVersion,worldMs}=JSON.parse(record.approval_json);
  if(!key(issuerKeyId)||!time(issuedAt)||!time(expiresAt)||!time(worldVersion)||!time(worldMs)||
   issuedAt>record.installed_at||expiresAt<=record.installed_at||expiresAt-issuedAt>3600000||
   worldVersion>live.worldVersion||worldMs>live.worldMs||worldMs<live.epochAt||
   (pending?(live.worldVersion!==worldVersion||live.worldMs!==worldMs):
     (!time(registeredAt)||record.installed_at>registeredAt||registrationVersion!==worldVersion)))return null;
  const grant={domain:'world63-isolated-installed-family-floor-v1',basis:'new-exclusive-interior-no-occupancy-right',
   epochId:live.epochId,epochAt:live.epochAt,issuerKeyId,issuedAt,expiresAt,worldVersion,worldMs,
   installedAt:record.installed_at,batchApprovalId,householdId,sourceDigest,...shape,
   previousHoldings:0,ambiguousDoorClaims:0,editorLayouts:0,previousRegistrations:0,oldSaveReferences:0};
  if(await hash(grant)!==await hash(JSON.parse(record.approval_json)))return null;
  const issuer=await readTrustedIssuer(issuerKeyId,'family-interior');
  if(issuer?.valid!==true||issuer.revoked===true||
   !await crypto.subtle.verify('Ed25519',issuer.publicKey,Uint8Array.from(record.signature_hex.match(/../g),h=>parseInt(h,16)),
    residentialGrantBytes(grant)))return null;
  const [again,typed,rights]=await db.batch([read(),typedFloorConflicts(db,row),
   db.prepare(tenureShardSQL).bind(live.epochId,live.epochAt,JSON.stringify([{...row,exclusiveScope:'floor',nativeMarketListingExact:false}]))]);
  const r=single(rights);
  if(!enabled()||JSON.stringify(single(again))!==JSON.stringify(record)||single(typed)?.conflicts!==0||
   r?.version!==live.worldVersion||r.nativeRights!==0||r.registeredCount!==r.exactRegistration||
   r.registeredCount>1||r.publicAssignments!==r.exactAssignments||r.popResidents!==r.exactResidents||
   (pending?(r.publicAssignments!==0||r.popResidents!==0):
    (r.registeredCount!==1||r.publicAssignments!==1||r.popResidents!==memberCount||r.assignedMatchedResidents!==memberCount)))return null;
  return {geometry:{...base,sleepingPlacesVerified:memberCount},record,
   interior:{layoutSha:shape.layoutSha,kind:selected.kind,roomKeys:[...selected.reservedRoomKeys],beds:memberCount,
    bedrooms:selected.privateBedroomCount,mayEnter:false,mayAllocate:false}};
 }catch{return null}
}
