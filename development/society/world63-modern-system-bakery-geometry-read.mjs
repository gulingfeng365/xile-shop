// Source-only modern signed map geometry seam for existing canonical system bakery.
 // No game runtime, legacy reconstruction, authority creation, hire, wage or data write.
const nat=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pinKeys=['world','major','minor','frame','unitsPerMetre','revision','manifestDigest'];
const same=(a,b,fields)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const pinOf=v=>{
 const p=v?.pin;
 if(p?.world!=='YD'||p.major!==1||!nat(p.minor)||p.frame!=='XL-KM-SE-1'||p.unitsPerMetre!==24||
    !key(p.revision)||!hex(p.manifestDigest))return null;
 return Object.freeze(Object.fromEntries(pinKeys.map(k=>[k,p[k]])));
};
const rowKeys=['worldVersion','processedMs','epochId','epochAt','firmKey','revision','city','sector','name',
 'opened','hiring','sealed','staffCount','postCount','fixedRoleSourceCount','fixedCoverActiveCount'];
export const modernSystemBakeryGeometrySQL=`WITH h AS (
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,json_extract(w.body,'$.tick') tick,
 e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
 AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_valid(w.body) AND json_extract(w.body,'$.format')=2),
 f AS (SELECT entity_id firmKey,revision,body FROM society_entities WHERE kind='firms'
 AND entity_id=? AND json_type(body,'$.city')='integer' AND json_extract(body,'$.city')=?
 AND json_type(body,'$.sector')='integer' AND json_extract(body,'$.sector')=6
 AND entity_id=CAST(json_extract(body,'$.city')*12+6 AS TEXT) AND json_type(body,'$.owner')='null'
 AND COALESCE(json_extract(body,'$.privateOwner'),0)=0 AND COALESCE(json_extract(body,'$.publicOffice'),0)=0)
 SELECT h.worldVersion,h.processedMs,h.epochId,h.epochAt,f.firmKey,f.revision,
 json_extract(f.body,'$.city') city,6 sector,json_extract(f.body,'$.name') name,
 json_type(f.body,'$.open')='true' opened,json_type(f.body,'$.hiring')='true' hiring,
 COALESCE(json_extract(f.body,'$.sealed'),0) sealed,
 CASE WHEN json_type(f.body,'$.staff')='array' THEN json_array_length(f.body,'$.staff') END staffCount,
 CASE WHEN json_type(f.body,'$.formalPopPosts')='array' THEN json_array_length(f.body,'$.formalPopPosts')
      WHEN json_type(f.body,'$.formalPopPosts') IS NULL THEN 0 END postCount,
 (SELECT COUNT(*) FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)) fixedRoleSourceCount,
 (SELECT COUNT(*) FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)
 AND json_type(n.body,'$.coverUntil')='integer' AND json_extract(n.body,'$.coverUntil')>h.tick) fixedCoverActiveCount
 FROM f CROSS JOIN h`;
const copyRow=(r,q)=>r&&r.firmKey===q.firmKey&&r.city===q.city&&r.sector===6&&key(r.name)&&
 nat(r.worldVersion,1)&&nat(r.processedMs,1)&&key(r.epochId)&&nat(r.epochAt,1)&&r.processedMs>=r.epochAt&&
 nat(r.revision,1,r.worldVersion)&&r.opened===1&&[0,1].includes(r.hiring)&&r.sealed===0&&
 nat(r.staffCount)&&nat(r.postCount)&&nat(r.fixedRoleSourceCount,0,1)&&nat(r.fixedCoverActiveCount,0,1)&&r.fixedCoverActiveCount<=r.fixedRoleSourceCount
 ?Object.freeze(Object.fromEntries(rowKeys.map(k=>[k,r[k]]))):null;
// Calls must be injected by the original modern map owner (world(env).view,
// verified active release) and the established private unit owner. No fallback.
export function createModernSystemBakeryGeometryRead({db,readOriginalSignedMap,authorizeOriginalOwner}={}){
 if(!db?.prepare||typeof readOriginalSignedMap!=='function'||typeof authorizeOriginalOwner!=='function')return null;
 const read=q=>db.prepare(modernSystemBakeryGeometrySQL).bind(q.firmKey,q.city).first();
 return Object.freeze({async lookup(ownerContext,input){
  try{
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='city,firmKey,roleKey')return null;
   const {city,firmKey,roleKey}=input;
   if(!nat(city,0,62)||firmKey!==String(city*12+6)||roleKey!=='base:0')return null;
   const query=Object.freeze({city,firmKey,roleKey});
   if(await authorizeOriginalOwner(ownerContext,query,null)!==true)return null;
   const before=copyRow(await read(query),query);if(!before)return null;
   const original=await readOriginalSignedMap(ownerContext,query);
   if(original?.verified!==true||original.active!==true||!hex(original.releaseDigest))return null;
   const view=original.view,pin=pinOf(view);
   if(!pin||!['districtFor','hierarchy','ref','locate'].every(k=>typeof view[k]==='function'))return null;
   const doorId='district-'+city+'-6',districtId=view.districtFor(doorId),hierarchy=view.hierarchy(districtId),ref=view.ref(districtId);
   if(!key(districtId)||!hierarchy||hierarchy.district!==districtId||!key(hierarchy.city)||!hex(ref?.digest))return null;
   const lot=await view.locate(doorId,pin);
   if(!lot||lot.id!==doorId||lot.district!==districtId||lot.name!==before.name||lot.source?.city!==city||
      lot.source?.sector!==6||!nat(lot.source?.variant)||!nat(lot.source?.lotId,1)||
      lot.spec?.kind!=='service'||lot.spec?.type!=='food-retail-production'||lot.spec?.use!=='retail'||
      !nat(lot.spec.workstations)||!nat(lot.spec.levels,1)||!Number.isFinite(lot.spec.usableM2)||lot.spec.usableM2<=0||
      !Array.isArray(lot.point)||lot.point.length!==2||!lot.point.every(Number.isFinite))return null;
   const geometry=Object.freeze({doorId,districtId,cityId:hierarchy.city,districtDigest:ref.digest,
     pin,releaseDigest:original.releaseDigest,sourceVariant:lot.source.variant,lotId:lot.source.lotId,
     designWorkstationCount:lot.spec.workstations,buildingLevels:lot.spec.levels,usableM2:lot.spec.usableM2,
     entrance:Object.freeze([...lot.point])});
   const after=copyRow(await read(query),query);
   const latest=await readOriginalSignedMap(ownerContext,query);
   if(!same(before,after,rowKeys)||latest?.verified!==true||latest.active!==true||latest.view!==view||
      latest.releaseDigest!==geometry.releaseDigest||!same(pin,pinOf(latest.view),pinKeys)||
      latest.view.districtFor(doorId)!==districtId||latest.view.ref(districtId)?.digest!==geometry.districtDigest)return null;
   const evidence=Object.freeze({query,geometry,unit:before});
   // Final existing owner checks this exact current epoch/head, signed map,
   // unit scope and role; no caller-provided authority or signature accepted.
   if(await authorizeOriginalOwner(ownerContext,query,evidence)!==true)return null;
   return Object.freeze({kind:'signed-system-bakery-geometry-reference-only',privateOwnerOnly:true,
    formalQuote:null,approvedPayrollBudget:null,actualVacancy:null,actualAvailableWorkstations:null,
    actualAttendance:null,authorizesEmployment:false,authorizesPay:false,writes:0,geometry,
    recordedUnit:Object.freeze(Object.fromEntries(rowKeys.filter(k=>k!=='epochId'&&k!=='epochAt').map(k=>[k,before[k]]))),roleKey});
  }catch{return null;}
 }});
}
