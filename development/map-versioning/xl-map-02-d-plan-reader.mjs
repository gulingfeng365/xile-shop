// Read-only, bounded, demand-loaded candidate plan reader. Uses A's injected
// authoritative-to-this-candidate map reader rather than another index/route.
import {createHash} from 'node:crypto';
import {project} from '../../site/city2d-nation.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {districtScenePolygons} from '../../site/city2d-district-infill-polygons.js';
const originalDistrictGeometry=new Map(districtScenePolygons.map(([districtId,cityId,type,coordinates])=>[districtId,{cityId,boundary:{type,coordinates}}]));
import {readDistrictArchive,renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&s.length>0;
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Segment/rectangle intersection includes interior holes and boundary touch.
function segmentTouchesRect(a,b,minX,minY,maxX,maxY){
 let lo=0,hi=1;
 for(const [origin,delta,min,max] of [[a[0],b[0]-a[0],minX,maxX],[a[1],b[1]-a[1],minY,maxY]]){
  if(delta===0){if(origin<min||origin>max)return false;continue}
  const u=(min-origin)/delta,v=(max-origin)/delta;
  lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return false;
 }
 return true;
}
function inDistrict(p,district,boundary){
 const r=p.sourceFootprintRectWorld;
 if(!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||r[2]<=0||r[3]<=0)return false;
 const [x,y,w,h]=r;
 // The original footprint, not the UNPLACED alternate shell, is validated
 // against original administrative geometry. Unknown or boundary touch denies.
 if(![[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x+w/2,y+h/2]].every(q=>districtAtKm(project(...q))===district))return false;
 const [minX,minY]=project(x,y),[maxX,maxY]=project(x+w,y+h);
 const parts=boundary.type==='Polygon'?[boundary.coordinates]:boundary.type==='MultiPolygon'?boundary.coordinates:null;
 return !!parts&&!parts.some(poly=>poly.some(ring=>ring.slice(1).some((b,i)=>segmentTouchesRect(ring[i],b,minX,minY,maxX,maxY))));
}
export function createCandidatePlanReader({archiveManifestJson,archiveManifestDigest,readMapManifest,readMapShard,readArchive,maxCachedDistricts=8,maxCachedBytes=8*1024*1024}={}){
 if(typeof archiveManifestJson!=='string'||!hex(archiveManifestDigest)||sha(archiveManifestJson)!==archiveManifestDigest||
   typeof readMapManifest!=='function'||typeof readMapShard!=='function'||typeof readArchive!=='function'||
   !Number.isSafeInteger(maxCachedDistricts)||maxCachedDistricts<1||!Number.isSafeInteger(maxCachedBytes)||maxCachedBytes<1)throw Error('invalid reader inputs');
 const manifest=JSON.parse(archiveManifestJson);
 if(manifest.scope!=='isolated-architecture-archive-manifest-v1'||manifest.formalWriteAuthorized!==false||!id(manifest.mapRevision)||!Array.isArray(manifest.districts)||
    manifest.districtCount!==manifest.districts.length||manifest.completeNationalScope&&manifest.districtCount!==296)throw Error('wrong archive manifest scope');
 const refs=new Map();
 for(const r of manifest.districts){
  if(!id(r.districtId)||!id(r.cityId)||!hex(r.digest)||refs.has(r.districtId))throw Error('bad archive ref');
  refs.set(r.districtId,r);
 }
 const cache=new Map();let bytes=0,reads=0,readBytes=0,hits=0,misses=0,mapShardReads=0;
 async function mapRef(query){
  if(!plain(query)||query.world!=='YD'||query.revision!==manifest.mapRevision||query.archiveManifestDigest!==archiveManifestDigest||
    !hex(query.manifestDigest)||!id(query.districtId)||!refs.has(query.districtId))return null;
  const m=await readMapManifest({world:query.world,revision:query.revision,manifestDigest:query.manifestDigest,districtId:query.districtId});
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
  if(!p||p.shardId!==s.shardId||p.districtId!==s.districtId||p.cityId!==s.cityId||sha(JSON.stringify(p))!==s.digest)return null;
  const original=originalDistrictGeometry.get(query.districtId);
  if(!original||original.cityId!==p.cityId||!same(p.boundary,original.boundary))return null;
  return {...r,boundary:p.boundary,mapShardDigest:s.digest};
 }
 async function load(query,r){
  const key=query.districtId+':'+r.digest;
  if(cache.has(key)){const v=cache.get(key);cache.delete(key);if(v.mapShardDigest===r.mapShardDigest&&v.mapManifestDigest===query.manifestDigest){cache.set(key,v);hits++;return v.archive;}bytes-=v.bytes;}
  misses++;
  const json=await readArchive({districtId:r.districtId,digest:r.digest,mapRevision:manifest.mapRevision});
  if(typeof json!=='string')return null;
  reads++;readBytes+=Buffer.byteLength(json);
  if(Buffer.byteLength(json)>maxCachedBytes)return null;
  const archive=readDistrictArchive(json,r.digest);
  if(!archive||archive.districtId!==r.districtId||archive.cityId!==r.cityId||archive.mapRevision!==manifest.mapRevision||archive.plans.length!==r.buildingCount)return null;
  const plans=new Map();
  for(const p of archive.plans){
   if(plans.has(p.id)||p.sourceDistrictId!==r.districtId)return null;
   plans.set(p.id,p);
  }
  const entry={archive:plans,bytes:Buffer.byteLength(json),boundary:r.boundary,mapShardDigest:r.mapShardDigest,mapManifestDigest:query.manifestDigest};
  while(cache.size&&((bytes+entry.bytes)>maxCachedBytes||cache.size>=maxCachedDistricts)){
   const oldest=cache.keys().next().value;bytes-=cache.get(oldest).bytes;cache.delete(oldest);
  }
  cache.set(key,entry);bytes+=entry.bytes;return plans;
 }
 const stats=()=>({cachedDistricts:cache.size,cachedArchiveBytes:bytes,archiveReads:reads,archiveReadBytes:readBytes,cacheHits:hits,cacheMisses:misses,mapShardReads});
 return Object.freeze({
  async readDistrictIndex(query){
   try{
    const r=await mapRef(query);if(!r)return null;
    const plans=await load(query,r);if(!plans)return null;
    const buildings=[...plans.values()].filter(p=>inDistrict(p,query.districtId,r.boundary)).map(p=>({buildingId:p.id,programme:p.programme,
     existingLevels:p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans.map(f=>f.level):[],
     unplacedLevels:p.unplacedAlternative?.levelPlans.map(f=>f.level)??[],scope:'candidate-only',actualFunctionalFit:null}));
    return {scope:'isolated-plan-index-v1',districtId:query.districtId,revision:query.revision,archiveDigest:r.digest,
      excludedBoundaryBuildings:plans.size-buildings.length,buildings,formalWriteAuthorized:false};
   }catch{return null}
  },
  async readBuildingFloor(query){
   try{
    if(!id(query?.buildingId)||!Number.isSafeInteger(query.level)||!['existing-envelope','unplaced-alternative'].includes(query.placement)||!['json','svg'].includes(query.format))return null;
    const r=await mapRef(query);if(!r)return null;
    const plans=await load(query,r),p=plans?.get(query.buildingId);
    if(!p||!inDistrict(p,query.districtId,r.boundary)||p.actualOperatingCapacity!==null||p.constructionEligible!==false)return null;
    const floors=query.placement==='existing-envelope'?(p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:null):p.unplacedAlternative?.levelPlans;
    const f=floors?.find(f=>f.level===query.level);if(!f)return null;
    const payload=query.format==='json'?structuredClone(f):renderCandidateFloorSVG(p,query.placement,query.level);
    if(payload===null)return null;
    return {scope:'isolated-plan-floor-v1',districtId:query.districtId,revision:query.revision,archiveDigest:r.digest,
      buildingId:p.id,originalDoorId:p.originalDoorId,placement:query.placement,level:query.level,format:query.format,payload,
      placedInActualMap:false,actualWalkabilityVerified:false,actualOperatingCapacity:null,formalWriteAuthorized:false};
   }catch{return null}
  },
  stats
 });
}
