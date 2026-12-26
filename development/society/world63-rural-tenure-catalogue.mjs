// Versioned rural physical inventory adapter. No title, lease, price or
// occupant is conferred. Static publication is only one prerequisite;
// every housing-eligible address needs current authoritative map geometry.
import {readHousingTenureShard,housingTenureShardAuthority} from './world63-housing-tenure-shard.mjs';
export const ruralTenureCatalogueAuthority=Symbol('internal published rural housing catalogue');
const H=/^[a-f0-9]{64}$/,N=n=>Number.isSafeInteger(n)&&n>=0,kind=['village','hamlet','dispersed','town','satellite','main'],status=/^R\d+-formal-map-unregistered-physical$/;
const sha=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
const verifiedManifests=new WeakSet(),verifiedShards=new WeakSet();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pair=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite);
export function ruralGeometryTuple(r){return [r.homeId,r.floorKey,r.settlement,r.district,r.settlementClass,r.doorPoint,r.landing,r.footprint,r.wholeHouseFloors,r.profile,r.actualIndependentBeds,r.actualRooms,r.physicalGrossAreaM2]}
export function validPublishedRuralAddress(r){
 return !!r&&/^road-\d+$/.test(r.doorId)&&r.homeId===r.doorId+'#101'&&r.floorKey===r.doorId+':1'&&typeof r.district==='string'&&typeof r.settlement==='string'&&kind.includes(r.settlementClass)&&pair(r.doorPoint)&&pair(r.landing)&&Array.isArray(r.footprint)&&r.footprint.length===4&&r.footprint.every(pair)&&(same(r.wholeHouseFloors,[1])||same(r.wholeHouseFloors,[1,2]))&&typeof r.profile==='string'&&N(r.actualIndependentBeds)&&r.actualIndependentBeds>0&&r.actualIndependentBeds<=128&&N(r.actualRooms)&&r.actualRooms>0&&Number.isFinite(r.physicalGrossAreaM2)&&r.physicalGrossAreaM2>0&&H.test(r.geometrySha)&&status.test(r.mapStatus)&&r.registrationPending===true&&r.rightsAssigned===false&&r.actualTenure===null&&r.rentalListing===null&&r.actualOccupants===null;
}
export async function openRuralTenureShardManifest(raw,approval,authority){
 if(authority!==ruralTenureCatalogueAuthority||typeof raw!=='string'||!approval||approval.verifiedPublishedMap!==true||!H.test(approval.approvedManifestSha)||!H.test(approval.sourceRawSha)||!H.test(approval.sourceMainSha)||await sha(raw)!==approval.approvedManifestSha)return null;
 try{const m=JSON.parse(raw);if(m.definition!=='world63-published-rural-physical-tenure-shards-v1'||m.sourceRawSha!==approval.sourceRawSha||m.sourceMainSha!==approval.sourceMainSha||!Array.isArray(m.shards)||!N(m.totalHomes)||m.totalHomes<1||m.shards.length>10000||!m.shards.every((s,i)=>s.id===i&&N(s.homes)&&s.homes>=1&&s.homes<=1000&&H.test(s.sha256)&&typeof s.firstHome==='string'&&typeof s.lastHome==='string')||m.shards.reduce((n,s)=>n+s.homes,0)!==m.totalHomes)return null;const opened=Object.freeze({...m,shards:Object.freeze(m.shards.map(s=>Object.freeze({...s}))),manifestSha:approval.approvedManifestSha});verifiedManifests.add(opened);return opened}catch{return null}
}
export async function openRuralTenureShard(raw,manifest,id,authority){
 if(authority!==ruralTenureCatalogueAuthority||!manifest||!verifiedManifests.has(manifest)||!H.test(manifest.manifestSha)||!N(id)||typeof raw!=='string')return null;const s=manifest.shards[id];if(!s||s.id!==id||await sha(raw)!==s.sha256)return null;
 try{const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length!==s.homes||rows[0]?.homeId!==s.firstHome||rows.at(-1)?.homeId!==s.lastHome||new Set(rows.map(r=>r.homeId)).size!==rows.length)return null;
 for(const r of rows)if(!validPublishedRuralAddress(r)||r.geometrySha!==await sha(JSON.stringify(ruralGeometryTuple(r))))return null;
 const opened=Object.freeze({id,manifestSha:manifest.manifestSha,sourceRawSha:manifest.sourceRawSha,rows:Object.freeze(rows.map(r=>Object.freeze({...r,doorPoint:Object.freeze(r.doorPoint),landing:Object.freeze(r.landing),footprint:Object.freeze(r.footprint.map(p=>Object.freeze(p))),wholeHouseFloors:Object.freeze(r.wholeHouseFloors)}))),publishedPhysicalHomes:rows.length,actualOccupancy:null,actualTenure:null});verifiedShards.add(opened);return opened;
 }catch{return null}
}
// Same actual lot/whole-house interior algorithm used by the map publisher,
// injected by the trusted current map owner, not a client supplied geometry.
export async function verifyCurrentRuralTenureAddress(world,r,interiorPlan,residentialUnits,authority){
 if(authority!==ruralTenureCatalogueAuthority||!world?.at||!world?.venues?.get||typeof interiorPlan!=='function'||typeof residentialUnits!=='function'||!validPublishedRuralAddress(r))return null;
 try{const t=world.at(...r.doorPoint),receipt=t?.ruralHousingCandidate?.receipts?.find(x=>x.home===r.homeId),lot=world.venues.get(r.doorId);if(!receipt||!lot||lot.plotId!==r.doorId||lot.use!=='residential'||lot.site||lot.closed||lot.firm!=null||lot.branch!=null||receipt.door!==r.doorId||receipt.district!==r.district||receipt.settlement!==r.settlement)return null;
 const floors=lot.ruralHouseholdFloors??[1],plans=floors.map(f=>interiorPlan(lot,f));if(plans.some(p=>!p||!N(p.sleepingCapacity)||!N(p.roomCount))||!same([...residentialUnits(lot)].map(x=>x.home),[r.homeId]))return null;
 const beds=plans.reduce((n,p)=>n+p.sleepingCapacity,0),rooms=plans.reduce((n,p)=>n+p.roomCount,0),area=Number((lot.w*lot.footprint/576*floors.length).toFixed(9));
 const live={...r,doorPoint:receipt.doorPoint,landing:receipt.landing,footprint:receipt.footprint,wholeHouseFloors:floors,profile:lot.ruralHousingProfile??'baseline-compact',actualIndependentBeds:beds,actualRooms:rooms,physicalGrossAreaM2:area};
 if(await sha(JSON.stringify(ruralGeometryTuple(live)))!==r.geometrySha)return null;
 return {homeId:r.homeId,door:r.doorId,floor:1,floorKey:r.floorKey,exclusiveScope:'building',district:r.district,settlementClass:r.settlementClass,geometrySha:r.geometrySha,actualIndependentBeds:beds,currentLayoutPersisted:true,liveGeometryVerified:true,legacyMarketUnit:null,nativeMarketListingExact:false};
 }catch{return null}
}
export async function readPublishedRuralTenureShard(db,{shard,geometry,interiorPlan,residentialUnits,verifyCurrentMap,readCurrentRightsAndFence,epochId,epochAt}={},authority){
 if(authority!==ruralTenureCatalogueAuthority||!shard||!verifiedShards.has(shard)||!H.test(shard.manifestSha)||!Array.isArray(shard.rows)||shard.rows.length>1000||!geometry?.map||!H.test(geometry.geometryDigest)||geometry.epochId!==epochId||geometry.epochAt!==epochAt||typeof verifyCurrentMap!=='function'&&typeof readCurrentRightsAndFence!=='function')return null;
 try{const before=geometry.map.busGroundRevision?.(),verified=[],unverified=[];for(const row of shard.rows){const valid=await verifyCurrentRuralTenureAddress(geometry.map,row,interiorPlan,residentialUnits,authority);if(valid)verified.push(valid);else unverified.push(row.homeId)}
 if(before===undefined||geometry.map.busGroundRevision?.()!==before)return {ok:false,code:'live-map-revision-changed',physicalPublished:shard.rows.length,formalAssignments:0,authorizesWrite:false};
 let rights,after;
 if(typeof readCurrentRightsAndFence==='function'){
  // Exact canonical owner batches both authoritative reads in the same D1
  // transaction. Ordinary ticks are admissible only if actual geometry is
  // unchanged and the rights records are read at that same current version.
  const fenced=await readCurrentRightsAndFence({epochId,epochAt,homes:verified,geometry});if(!fenced?.ok)return {ok:false,code:fenced?.code??'current-rights-geometry-unverified',physicalPublished:shard.rows.length,formalAssignments:0,authorizesWrite:false};rights=fenced.rights;after=fenced.fence;
  if(!N(after?.worldVersion)||verified.length&&rights?.worldVersion!==after.worldVersion||!N(geometry.worldVersion)||after.worldVersion<geometry.worldVersion||geometry.map.busGroundRevision?.()!==before)return {ok:false,code:'current-rights-geometry-unverified',physicalPublished:shard.rows.length,formalAssignments:0,authorizesWrite:false};
 }else{
  rights=verified.length?await readHousingTenureShard(db,{epochId,epochAt,homes:verified},housingTenureShardAuthority):null;
  if(verified.length&&!rights)return {ok:false,code:'formal-current-rights-unverified',physicalPublished:shard.rows.length,formalAssignments:0,authorizesWrite:false};
  after=await verifyCurrentMap({epochId,epochAt,geometryDigest:geometry.geometryDigest});
 }
 if(!after||after.epochId!==epochId||after.epochAt!==epochAt||after.geometryDigest!==geometry.geometryDigest)return {ok:false,code:'current-map-changed',physicalPublished:shard.rows.length,formalAssignments:0,authorizesWrite:false};
 return {ok:true,shardId:shard.id,manifestSha:shard.manifestSha,geometryDigest:geometry.geometryDigest,physicalPublished:shard.rows.length,geometryVerified:verified.length,geometryUnverified:unverified.length,unverifiedHomeIds:unverified,rightsSnapshot:rights,actualNewOccupants:0,actualNewRentals:0,actualNewTitles:0,authorizesWrite:false};
 }catch{return null}
}

// Bounded owner-only group read. Verify each physical address from its
// immutable admitted catalogue and a single current canonical map. The final
// trusted callback reads all per-shard rights and the same geometry fence in
// one D1 read transaction, so different versions can never be aggregated.
export async function readPublishedRuralTenureGroup(db,{shards,geometry,interiorPlan,residentialUnits,readCurrentRightsAndFenceGroup,epochId,epochAt}={},authority){
 if(authority!==ruralTenureCatalogueAuthority||!Array.isArray(shards)||shards.length<1||shards.length>3||!shards.every(s=>verifiedShards.has(s)&&Array.isArray(s.rows)&&s.rows.length>=1&&s.rows.length<=1000&&s.manifestSha===shards[0].manifestSha&&s.sourceRawSha===shards[0].sourceRawSha)||new Set(shards.map(s=>s.id)).size!==shards.length||!geometry?.map||!H.test(geometry.geometryDigest)||geometry.epochId!==epochId||geometry.epochAt!==epochAt||!N(geometry.worldVersion)||typeof readCurrentRightsAndFenceGroup!=='function')return null;
 const fail=code=>({ok:false,code,formalAssignments:0,authorizesWrite:false});
 try{
  const before=geometry.map.busGroundRevision?.(),groups=[],seen=new Set(),doors=new Set();
  if(before===undefined)return fail('live-map-revision-unverified');
  for(const shard of shards){
   const homes=[],unverified=[];for(const row of shard.rows){
    if(seen.has(row.homeId)||doors.has(row.doorId))return fail('overlapping-published-physical-shards');seen.add(row.homeId);doors.add(row.doorId);
    const v=await verifyCurrentRuralTenureAddress(geometry.map,row,interiorPlan,residentialUnits,authority);if(v)homes.push(v);else unverified.push(row.homeId);
   }groups.push({id:shard.id,homes,physicalPublished:shard.rows.length,geometryUnverified:unverified.length});
  }
  if(geometry.map.busGroundRevision?.()!==before)return fail('live-map-revision-changed');
  const f=await readCurrentRightsAndFenceGroup({epochId,epochAt,groups,geometry});if(!f?.ok)return fail(f?.code??'current-rights-geometry-unverified');
  const after=f.fence;if(!after||after.epochId!==epochId||after.epochAt!==epochAt||after.geometryDigest!==geometry.geometryDigest||!N(after.worldVersion)||after.worldVersion<geometry.worldVersion||geometry.map.busGroundRevision?.()!==before||!Array.isArray(f.rights)||f.rights.length!==groups.length)return fail('current-rights-geometry-unverified');
  const completed=[];for(let i=0;i<groups.length;i++){const g=groups[i],r=f.rights[i];if(g.homes.length?(!r||r.worldVersion!==after.worldVersion||r.items?.length!==g.homes.length):r!==null)return fail('formal-current-rights-unverified');completed.push({shardId:g.id,physicalPublished:g.physicalPublished,geometryVerified:g.homes.length,geometryUnverified:g.geometryUnverified,rightsSnapshot:r})}
  return {ok:true,manifestSha:shards[0].manifestSha,geometryDigest:geometry.geometryDigest,rightsSnapshotVersion:after.worldVersion,groups:completed,authorizesWrite:false};
 }catch{return fail('current-rights-geometry-unverified')}
}
