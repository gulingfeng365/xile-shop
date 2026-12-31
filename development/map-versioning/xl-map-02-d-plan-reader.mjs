// Read-only, bounded, demand-loaded candidate plan reader. Uses A's injected
// authoritative-to-this-candidate map reader rather than another index/route.
import {createHash} from 'node:crypto';
import {project} from '../../site/city2d-nation.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {districtScenePolygons} from '../../site/city2d-district-infill-polygons.js';
const originalDistrictGeometry=new Map(districtScenePolygons.map(([districtId,cityId,type,coordinates])=>[districtId,{cityId,boundary:{type,coordinates}}]));
import {readDistrictArchive,renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&s.length>0;
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function inDistrict(p,district,checkRectangle){
 const r=p.sourceFootprintRectWorld;
 if(!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||r[2]<=0||r[3]<=0)return false;
 const [x,y,w,h]=r;
 // Source-map district identity and A's exact rectangle containment are
 // independent. Do not reimplement A's clipping/hole/boundary algorithms.
 if(districtAtKm(project(x+w/2,y+h/2))!==district)return false;
 const checked=checkRectangle({rectangle:r,declaredDistricts:[district]});
 return checked?.strictContainmentVerified===true&&checked.areaSumMatchesRectangle===true&&checked.activationEligible===false&&
   Array.isArray(checked.districtIds)&&checked.districtIds.length===1&&checked.districtIds[0]===district;
}
export function createCandidatePlanReader({archiveManifestJson,archiveManifestDigest,readMapManifest,readMapShard,boundaryLocator,readArchive,maxCachedDistricts=8,maxCachedBytes=8*1024*1024,maxConcurrentArchiveReads=4}={}){
 if(typeof archiveManifestJson!=='string'||!hex(archiveManifestDigest)||sha(archiveManifestJson)!==archiveManifestDigest||
   typeof readMapManifest!=='function'||typeof readMapShard!=='function'||typeof boundaryLocator?.checkRectangle!=='function'||typeof readArchive!=='function'||
   !Number.isSafeInteger(maxCachedDistricts)||maxCachedDistricts<1||!Number.isSafeInteger(maxCachedBytes)||maxCachedBytes<1||!Number.isSafeInteger(maxConcurrentArchiveReads)||maxConcurrentArchiveReads<1)throw Error('invalid reader inputs');
 function parseManifest(json,digest){
  if(typeof json!=='string'||!hex(digest)||sha(json)!==digest)throw Error('archive manifest digest mismatch');
  const manifest=JSON.parse(json),kind=manifest.archiveKind??'base';
  if(!['base','specialized-additive'].includes(kind)||manifest.scope!=='isolated-architecture-archive-manifest-v1'||manifest.formalWriteAuthorized!==false||!id(manifest.mapRevision)||!Array.isArray(manifest.districts)||
     manifest.districtCount!==manifest.districts.length||manifest.completeNationalScope&&manifest.districtCount!==296)throw Error('wrong archive manifest scope');
  const refs=new Map();
  for(const r of manifest.districts){
   if(!id(r.districtId)||!id(r.cityId)||!hex(r.digest)||refs.has(r.districtId)||!Number.isSafeInteger(r.buildingCount)||r.buildingCount<0||
      !Number.isSafeInteger(r.legacyInteractionCount??0)||(r.legacyInteractionCount??0)<0||kind==='base'&&(r.legacyInteractionCount??0)!==0)throw Error('bad archive ref');
   refs.set(r.districtId,r);
  }
  return {manifest,kind,refs};
 }
 let {manifest,kind,refs}=parseManifest(archiveManifestJson,archiveManifestDigest),activeDigest=archiveManifestDigest;
 const cache=new Map(),pending=new Map();let bytes=0,reads=0,readBytes=0,hits=0,misses=0,mapShardReads=0,rectangleChecks=0,rectangleCacheHits=0,invalidations=0,coalescedArchiveReads=0,rejectedConcurrentReads=0;
 const current=query=>query.archiveManifestDigest===activeDigest;
 function refreshArchiveManifest({json,digest,expectedPriorDigest}={}){
  if(expectedPriorDigest!==activeDigest)throw Error('stale archive manifest');
  const next=parseManifest(json,digest);
  if(next.kind!==kind||next.manifest.mapRevision!==manifest.mapRevision||next.refs.size!==refs.size||[...refs.keys()].some(id=>!next.refs.has(id)))throw Error('archive revision, scope or lineage changed');
  const changed=[...refs].filter(([id,r])=>!same(r,next.refs.get(id))).map(([id])=>id);
  for(const [key,entry] of cache)if(changed.includes(entry.districtId)){
   bytes-=entry.bytes;cache.delete(key);invalidations++;
  }
  manifest=next.manifest;refs=next.refs;activeDigest=digest;
  return {scope:'candidate-archive-refresh-v1',archiveKind:kind,archiveManifestDigest:activeDigest,changedDistricts:changed,unchangedDistricts:refs.size-changed.length,activationEligible:false};
 }
 async function mapRef(query){
  if(!plain(query)||query.world!=='YD'||query.revision!==manifest.mapRevision||!current(query)||
    !hex(query.manifestDigest)||!id(query.districtId)||!refs.has(query.districtId)||boundaryLocator.world!==query.world||boundaryLocator.revision!==query.revision||boundaryLocator.manifestDigest!==query.manifestDigest)return null;
  const m=await readMapManifest({world:query.world,revision:query.revision,manifestDigest:query.manifestDigest,districtId:query.districtId});
  if(!current(query))return null;
  if(m?.schema!=='xl-map-02-shadow-index-v1'||m.scope!=='candidate-admin-index-only'||m.districtId!==query.districtId||
    m.world!==query.world||m.pin?.sourceRevision!==query.revision||m.pin?.manifestDigest!==query.manifestDigest||
    m.selectedCount!==1||m.shards?.length!==1)return null;
  const s=m.shards[0],r=refs.get(query.districtId);
  if(s.shardId!==query.districtId||s.districtId!==query.districtId||s.cityId!==r.cityId||!hex(s.digest)||s.digest!==query.mapShardDigest)return null;
  // The A reader itself checks the exact pinned payload and content digest.
  // No independent administrative manifest created here.
  const key=query.districtId+':'+r.digest,cached=cache.get(key);
  if(cached&&cached.mapShardDigest===s.digest&&cached.mapManifestDigest===query.manifestDigest)return {...r,boundary:cached.boundary,mapShardDigest:s.digest};
  mapShardReads++;
  const p=await readMapShard({world:query.world,revision:query.revision,manifestDigest:query.manifestDigest,shardId:s.shardId,digest:s.digest});
  if(!current(query))return null;
  if(!p||p.shardId!==s.shardId||p.districtId!==s.districtId||p.cityId!==s.cityId||sha(JSON.stringify(p))!==s.digest)return null;
  const original=originalDistrictGeometry.get(query.districtId);
  if(!original||original.cityId!==p.cityId||!same(p.boundary,original.boundary))return null;
  return {...r,boundary:p.boundary,mapShardDigest:s.digest};
 }
 async function load(query,r){
  if(!current(query))return null;
  const key=query.districtId+':'+r.digest;
  if(cache.has(key)){const v=cache.get(key);cache.delete(key);if(v.mapShardDigest===r.mapShardDigest&&v.mapManifestDigest===query.manifestDigest){cache.set(key,v);hits++;return v;}bytes-=v.bytes;}
  const pendingKey=activeDigest+':'+query.manifestDigest+':'+key;
  if(pending.has(pendingKey)){coalescedArchiveReads++;const entry=await pending.get(pendingKey);return current(query)?entry:null;}
  if(pending.size>=maxConcurrentArchiveReads){rejectedConcurrentReads++;return null}
  misses++;
  const job=(async()=>{const json=await readArchive({districtId:r.districtId,digest:r.digest,mapRevision:manifest.mapRevision});
  if(!current(query)||typeof json!=='string')return null;
  reads++;readBytes+=Buffer.byteLength(json);
  if(Buffer.byteLength(json)>maxCachedBytes)return null;
  const archive=readDistrictArchive(json,r.digest);
  if(!archive||archive.districtId!==r.districtId||archive.cityId!==r.cityId||archive.mapRevision!==manifest.mapRevision||(archive.archiveKind??'base')!==kind||archive.plans.length!==r.buildingCount+(r.legacyInteractionCount??0))return null;
  const plans=new Map();
  for(const p of archive.plans){
   if(plans.has(p.id)||p.sourceDistrictId!==r.districtId)return null;
   plans.set(p.id,p);
  }
  const legacyCount=[...plans.values()].filter(p=>p.sourceKind==='legacy-interaction-box-only').length;
  if(legacyCount!==(r.legacyInteractionCount??0))return null;
  const entry={districtId:r.districtId,archive:plans,scopeChecked:new Map(),bytes:Buffer.byteLength(json),boundary:r.boundary,mapShardDigest:r.mapShardDigest,mapManifestDigest:query.manifestDigest};
  while(cache.size&&((bytes+entry.bytes)>maxCachedBytes||cache.size>=maxCachedDistricts)){
   const oldest=cache.keys().next().value;bytes-=cache.get(oldest).bytes;cache.delete(oldest);
  }
  cache.set(key,entry);bytes+=entry.bytes;return entry;})();
  pending.set(pendingKey,job);try{return await job}finally{pending.delete(pendingKey)}
 }
 function eligible(entry,p,district){
  if(entry.scopeChecked.has(p.id)){rectangleCacheHits++;return entry.scopeChecked.get(p.id)}
  rectangleChecks++;const ok=inDistrict(p,district,boundaryLocator.checkRectangle);entry.scopeChecked.set(p.id,ok);return ok;
 }
 const stats=()=>({cachedDistricts:cache.size,cachedArchiveBytes:bytes,archiveReads:reads,archiveReadBytes:readBytes,cacheHits:hits,cacheMisses:misses,mapShardReads,rectangleChecks,rectangleCacheHits,invalidations,coalescedArchiveReads,rejectedConcurrentReads,pendingArchiveReads:pending.size});
 return Object.freeze({
  refreshArchiveManifest,
  async readDistrictIndex(query){
   try{
    const r=await mapRef(query);if(!r)return null;
    const entry=await load(query,r);if(!current(query)||!entry)return null;const plans=entry.archive;
    const physical=[...plans.values()].filter(p=>p.sourceKind!=='legacy-interaction-box-only');
    const buildings=physical.filter(p=>eligible(entry,p,query.districtId)).map(p=>({buildingId:p.id,programme:p.programme,sourceKind:p.sourceKind??'base-sample',classification:p.classification??null,
     existingLevels:p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans.map(f=>f.level):[],
     unplacedLevels:p.unplacedAlternative?.levelPlans.map(f=>f.level)??[],scope:'candidate-only',actualFunctionalFit:null}));
    return {scope:'isolated-plan-index-v1',districtId:query.districtId,revision:query.revision,archiveDigest:r.digest,
      archiveKind:kind,excludedBoundaryBuildings:physical.length-buildings.length,buildings,
      legacyInteractions:[...plans.values()].filter(p=>p.sourceKind==='legacy-interaction-box-only').map(p=>({objectId:p.id,programme:p.programme,geometryScope:'original-interaction-only',physicalFootprintM2:null})),formalWriteAuthorized:false};
   }catch{return null}
  },
  // For service capacity readers needing all candidate floors of one
  // building; still district/digest scoped, not a nationwide payload.
  async readBuildingPlan(query){
   try{
    if(!id(query?.buildingId)||!['existing-envelope','unplaced-alternative'].includes(query.placement))return null;
    const r=await mapRef(query);if(!r)return null;
    const entry=await load(query,r),p=entry?.archive.get(query.buildingId);
    if(!current(query))return null;
    if(!p||p.sourceKind==='legacy-interaction-box-only'||!eligible(entry,p,query.districtId)||p.actualOperatingCapacity!==null||p.constructionEligible!==false)return null;
    if(query.placement==='existing-envelope'&&!p.existingEnvelopeGeometryFits||query.placement==='unplaced-alternative'&&!p.unplacedAlternative)return null;
    const plan=structuredClone({...p,existingPlateFloorPlans:query.placement==='existing-envelope'?p.existingPlateFloorPlans:[],
     unplacedAlternative:query.placement==='unplaced-alternative'?p.unplacedAlternative:null});
    return {scope:'isolated-plan-building-v1',districtId:query.districtId,revision:query.revision,archiveDigest:r.digest,
      buildingId:p.id,placement:query.placement,plan,actualWalkabilityVerified:false,formalWriteAuthorized:false};
   }catch{return null}
  },
  async readBuildingFloor(query){
   try{
    if(!id(query?.buildingId)||!Number.isSafeInteger(query.level)||!['existing-envelope','unplaced-alternative'].includes(query.placement)||!['json','svg'].includes(query.format))return null;
    const r=await mapRef(query);if(!r)return null;
    const entry=await load(query,r),p=entry?.archive.get(query.buildingId);
    if(!current(query))return null;
    if(!p||p.sourceKind==='legacy-interaction-box-only'||!eligible(entry,p,query.districtId)||p.actualOperatingCapacity!==null||p.constructionEligible!==false)return null;
    const floors=query.placement==='existing-envelope'?(p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:null):p.unplacedAlternative?.levelPlans;
    const f=floors?.find(f=>f.level===query.level);if(!f)return null;
    const payload=query.format==='json'?structuredClone(f):renderCandidateFloorSVG(p,query.placement,query.level);
    if(payload===null)return null;
    return {scope:'isolated-plan-floor-v1',districtId:query.districtId,revision:query.revision,archiveDigest:r.digest,
      buildingId:p.id,originalDoorId:p.originalDoorId,placement:query.placement,level:query.level,format:query.format,payload,
      placedInActualMap:false,actualWalkabilityVerified:false,actualOperatingCapacity:null,formalWriteAuthorized:false};
   }catch{return null}
  },
  async readLegacyInteractionFloor(query){
   try{
    if(kind!=='specialized-additive'||query?.buildingId!=='shop'||query.placement!=='unplaced-alternative'||
       !Number.isSafeInteger(query.level)||!['json','svg'].includes(query.format)||typeof boundaryLocator.locatePoint!=='function')return null;
    const r=await mapRef(query);if(!r)return null;
    const entry=await load(query,r),p=entry?.archive.get(query.buildingId);
    if(!current(query))return null;
    if(!p||p.sourceKind!=='legacy-interaction-box-only'||p.sourceFootprintRectWorld!==null||
       !same(p.originalMarkerWorld,streetStops.shop.slice(0,2))||districtAtKm(project(...p.originalMarkerWorld))!==query.districtId)return null;
    const loc=boundaryLocator.locatePoint(p.originalMarkerWorld);
    if(loc?.status!=='unique-candidate-district'||loc.districtId!==query.districtId)return null;
    const f=p.unplacedAlternative?.levelPlans.find(f=>f.level===query.level);if(!f)return null;
    return {scope:'isolated-legacy-interaction-floor-v1',archiveKind:kind,districtId:query.districtId,revision:query.revision,archiveDigest:r.digest,
      objectId:p.id,format:query.format,level:query.level,payload:query.format==='json'?structuredClone(f):renderCandidateFloorSVG(p,'unplaced-alternative',query.level),
      physicalFootprintM2:null,placedInActualMap:false,actualWalkabilityVerified:false,actualOperatingCapacity:null,formalWriteAuthorized:false};
   }catch{return null}
  },
  stats
 });
}
