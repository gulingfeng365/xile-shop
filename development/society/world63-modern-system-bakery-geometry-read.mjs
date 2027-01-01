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
// Exact national city-index list from current original native territories, not a caller guess.
const nativeCityIds=Object.freeze(["YD-XL-XLC","YD-XL-02","YD-XL-03","YD-XL-04","YD-XL-05","YD-XL-06","YD-HT-01","YD-HT-02","YD-HT-03","YD-HT-04","YD-HT-05","YD-HT-06","YD-QL-01","YD-QL-02","YD-QL-03","YD-QL-04","YD-QL-05","YD-YL-01","YD-YL-02","YD-YL-03","YD-YL-04","YD-YL-05","YD-JH-01","YD-JH-02","YD-JH-03","YD-JH-04","YD-JH-05","YD-JC-01","YD-JC-02","YD-JC-03","YD-JC-04","YD-JC-05","YD-JC-06","YD-BC-01","YD-BC-02","YD-BC-03","YD-BC-04","YD-SY-01","YD-SY-02","YD-SY-03","YD-SY-04","YD-SY-05","YD-FY-01","YD-FY-02","YD-FY-03","YD-FY-04","YD-FY-05","YD-YJ-01","YD-YJ-02","YD-YJ-03","YD-YJ-04","YD-YJ-05","YD-CG-01","YD-CG-02","YD-CG-03","YD-CG-04","YD-CG-05","YD-CG-06","YD-XL2-01","YD-XL2-02","YD-XL2-03","YD-XL2-04","YD-XL2-05"]);
const matchesNativeCities=x=>Array.isArray(x)&&x.length===nativeCityIds.length&&nativeCityIds.every((v,i)=>x[i]===v);
const bodyDigest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const rowKeys=['worldVersion','processedMs','tick','worldBodySha256','firmBodySha256','epochId','epochAt','firmKey','revision','city','sector','name',
 'opened','hiring','sealed','staffCount','postCount','fixedRoleSourceCount','fixedCoverKnownCount','fixedCoverActiveCount','fixedRoleRevision','fixedCoverUntil'];
export const modernSystemBakeryGeometrySQL=`WITH h AS (
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,json_extract(w.body,'$.tick') tick,w.body exactWorldBody,
 e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
 AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_valid(w.body) AND json_extract(w.body,'$.format')=2 AND json_type(w.body,'$.tick')='integer'),
 f AS (SELECT entity_id firmKey,revision,body FROM society_entities WHERE kind='firms'
 AND entity_id=? AND json_type(body,'$.city')='integer' AND json_extract(body,'$.city')=?
 AND json_type(body,'$.sector')='integer' AND json_extract(body,'$.sector')=6
 AND entity_id=CAST(json_extract(body,'$.city')*12+6 AS TEXT) AND json_type(body,'$.owner')='null'
 AND COALESCE(json_extract(body,'$.privateOwner'),0)=0 AND COALESCE(json_extract(body,'$.publicOffice'),0)=0)
 SELECT h.worldVersion,h.processedMs,h.tick,h.exactWorldBody,h.epochId,h.epochAt,f.firmKey,f.revision,f.body exactFirmBody,
 json_extract(f.body,'$.city') city,6 sector,json_extract(f.body,'$.name') name,
 json_type(f.body,'$.open')='true' opened,json_type(f.body,'$.hiring')='true' hiring,
 COALESCE(json_extract(f.body,'$.sealed'),0) sealed,
 CASE WHEN json_type(f.body,'$.staff')='array' THEN json_array_length(f.body,'$.staff') END staffCount,
 CASE WHEN json_type(f.body,'$.formalPopPosts')='array' THEN json_array_length(f.body,'$.formalPopPosts')
      WHEN json_type(f.body,'$.formalPopPosts') IS NULL THEN 0 END postCount,
 (SELECT COUNT(*) FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)) fixedRoleSourceCount,
 (SELECT COUNT(*) FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)
 AND json_type(n.body,'$.coverUntil')='integer' AND json_extract(n.body,'$.coverUntil') BETWEEN 0 AND 9007199254740991) fixedCoverKnownCount,
 (SELECT COUNT(*) FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)
 AND json_type(n.body,'$.coverUntil')='integer' AND json_extract(n.body,'$.coverUntil') BETWEEN 0 AND 9007199254740991 AND json_extract(n.body,'$.coverUntil')>h.tick) fixedCoverActiveCount,
 (SELECT n.revision FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)) fixedRoleRevision,
 (SELECT CASE WHEN json_type(n.body,'$.coverUntil')='integer' THEN json_extract(n.body,'$.coverUntil') END FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)) fixedCoverUntil
 FROM f CROSS JOIN h`;
const copyRow=async(r,q)=>{
 if(!(r&&r.firmKey===q.firmKey&&r.city===q.city&&r.sector===6&&key(r.name)&&
 nat(r.worldVersion,1)&&nat(r.processedMs,1)&&nat(r.tick)&&key(r.epochId)&&nat(r.epochAt,1)&&r.processedMs>=r.epochAt&&
 nat(r.revision,1,r.worldVersion)&&r.opened===1&&[0,1].includes(r.hiring)&&r.sealed===0&&
 typeof r.exactWorldBody==='string'&&r.exactWorldBody.length>0&&typeof r.exactFirmBody==='string'&&r.exactFirmBody.length>0&&
 nat(r.staffCount)&&nat(r.postCount)&&r.fixedRoleSourceCount===1&&r.fixedCoverKnownCount===1&&
 nat(r.fixedRoleRevision,1,r.worldVersion)&&nat(r.fixedCoverUntil)&&nat(r.fixedCoverActiveCount,0,1)&&r.fixedCoverActiveCount===(r.fixedCoverUntil>r.tick?1:0)))return null;
 // Exact bodies stay private and are immediately reduced to digests.
 const worldBodySha256=await bodyDigest(r.exactWorldBody),firmBodySha256=await bodyDigest(r.exactFirmBody);
 return Object.freeze(Object.fromEntries(rowKeys.map(k=>[k,k==='worldBodySha256'?worldBodySha256:k==='firmBodySha256'?firmBodySha256:r[k]])));
};
// Calls must be injected by the original modern map owner (world(env).view,
// verified active release) and the established private unit owner. No fallback.
export function createModernSystemBakeryGeometryRead({db,readOriginalSignedMap,authorizeOriginalOwner}={}){
 if(!db?.prepare||typeof readOriginalSignedMap!=='function'||typeof authorizeOriginalOwner!=='function')return null;
 const originalDb=db;
 const read=q=>originalDb.prepare(modernSystemBakeryGeometrySQL).bind(q.firmKey,q.city).first();
 return Object.freeze({async lookup(ownerContext,input){
  try{
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='city,firmKey,roleKey')return null;
   const {city,firmKey,roleKey}=input;
   if(!nat(city,0,62)||firmKey!==String(city*12+6)||roleKey!=='base:0')return null;
   const query=Object.freeze({city,firmKey,roleKey});
   if(await authorizeOriginalOwner(ownerContext,query,Object.freeze({db:originalDb,phase:'before-read'}))!==true)return null;
   const before=await copyRow(await read(query),query);if(!before)return null;
   const original=await readOriginalSignedMap(ownerContext,query,originalDb);
   if(original?.db!==originalDb||original.verified!==true||original.active!==true||!hex(original.releaseDigest)||!matchesNativeCities(original.nativeCityIds))return null;
   const view=original.view,pin=pinOf(view),releaseDigest=original.releaseDigest;
   if(!pin||!['districtFor','hierarchy','ref','locate'].every(k=>typeof view[k]==='function'))return null;
   const doorId='district-'+city+'-6',districtId=view.districtFor(doorId),hierarchy=view.hierarchy(districtId),ref=view.ref(districtId);
   if(!key(districtId)||!hierarchy||hierarchy.district!==districtId||hierarchy.city!==nativeCityIds[city]||!hex(ref?.digest))return null;
   const lot=await view.locate(doorId,pin);
   if(!lot||lot.id!==doorId||lot.district!==districtId||lot.name!==before.name||lot.source?.city!==city||
      lot.source?.sector!==6||lot.source?.variant!==0||!nat(lot.source?.lotId,1)||
      lot.spec?.kind!=='service'||lot.spec?.type!=='food-retail-production'||lot.spec?.use!=='retail'||
      !nat(lot.spec.workstations)||!nat(lot.spec.levels,1)||!Number.isFinite(lot.spec.usableM2)||lot.spec.usableM2<=0||
      !Array.isArray(lot.point)||lot.point.length!==2||!lot.point.every(Number.isFinite))return null;
   const geometry=Object.freeze({doorId,districtId,cityId:hierarchy.city,districtDigest:ref.digest,
     pin,releaseDigest,sourceVariant:lot.source.variant,lotId:lot.source.lotId,
     designWorkstationCount:lot.spec.workstations,buildingLevels:lot.spec.levels,usableM2:lot.spec.usableM2,
     entrance:Object.freeze([...lot.point])});
   const after=await copyRow(await read(query),query);
   const latest=await readOriginalSignedMap(ownerContext,query,originalDb);
   if(!same(before,after,rowKeys)||latest?.db!==originalDb||latest.verified!==true||latest.active!==true||latest.view!==view||!matchesNativeCities(latest.nativeCityIds)||
      latest.releaseDigest!==geometry.releaseDigest||!same(pin,pinOf(latest.view),pinKeys)||
      latest.view.districtFor(doorId)!==districtId||latest.view.hierarchy(districtId)?.city!==nativeCityIds[city]||latest.view.ref(districtId)?.digest!==geometry.districtDigest)return null;
   const evidence=Object.freeze({db:originalDb,phase:'final-exact-proof',query,geometry,unit:before});
   // Final existing owner checks this exact current epoch/head, signed map,
   // unit scope and role; no caller-provided authority or signature accepted.
   if(await authorizeOriginalOwner(ownerContext,query,evidence)!==true)return null;
   return Object.freeze({kind:'signed-system-bakery-geometry-reference-only',privateOwnerOnly:true,
    formalQuote:null,approvedPayrollBudget:null,actualVacancy:null,actualAvailableWorkstations:null,
    actualAttendance:null,authorizesEmployment:false,authorizesPay:false,writes:0,geometry,
    recordedUnit:Object.freeze(Object.fromEntries(rowKeys.filter(k=>!['epochId','epochAt','tick','worldBodySha256','firmBodySha256','fixedRoleRevision','fixedCoverUntil'].includes(k)).map(k=>[k,before[k]]))),roleKey});
  }catch{return null;}
 }});
}
