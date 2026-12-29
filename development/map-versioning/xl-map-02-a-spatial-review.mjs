// National candidate-source spatial review projection. Uses original A
// manifest/shard and public registry readers; no world generation, shared
// renderer modifications, real cadastral/operating claims or editing.
// XL-KM-SE-1 is the base source's east/south km display frame; original
// world-unit scale is 24 units/metre => 24,000 units/km.
import {createHash} from 'node:crypto';
import {measurePolygon} from './xl-map-02-a-manifest.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw Error(m)};
const KINDS=['building','development-site','public-entrance','road-segment','bus-stop','metro-station','rail-station','airport-terminal','bus-curb'];
const SCALE=24000;
const numCount=x=>Array.isArray(x)?x.reduce((n,v)=>n+numCount(v),0):1;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const ring=r=>Array.isArray(r)&&r.length>=4&&r.every(point)&&same(r[0],r.at(-1));
const polygon=p=>Array.isArray(p)&&p.length>0&&p.every(ring);
function geometryKm(g){
 if(g===null)return null;
 if(!g||!['XL-KM-SE-1','world-units'].includes(g.frame))fail('Unknown original spatial frame');
 const c=g.coordinates,valid=g.type==='Point'?point(c):g.type==='Rectangle'?Array.isArray(c)&&c.length===4&&c.every(Number.isFinite)&&c[2]>0&&c[3]>0:
  g.type==='LineString'?Array.isArray(c)&&c.length>=2&&c.every(point):
  g.type==='Polygon'?polygon(c):g.type==='MultiPolygon'?Array.isArray(c)&&c.length>0&&c.every(polygon):false;
 if(!valid)fail('Invalid original spatial geometry');
 const divide=x=>Array.isArray(x)?x.map(divide):x/(g.frame==='world-units'?SCALE:1);
 return {type:g.type,frame:'XL-KM-SE-1',coordinates:divide(c)};
}
function boundaryView(g){
 const converted=geometryKm({...g,frame:'XL-KM-SE-1'});if(!['Polygon','MultiPolygon'].includes(converted.type))fail('Wrong district boundary type');
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const visit=x=>{if(point(x)){minX=Math.min(minX,x[0]);minY=Math.min(minY,x[1]);maxX=Math.max(maxX,x[0]);maxY=Math.max(maxY,x[1])}
 else for(const a of x)visit(a)};
 visit(converted.coordinates);if(!(maxX>minX&&maxY>minY))fail('Invalid original district extent');
 return {boundary:converted,extentKm:[minX,minY,maxX,maxY]};
}
const publicPinForScope=scope=>scope?.pin;
function checkedPin(p){return p&&id(p.world)&&id(p.revision)&&sha(p.manifestDigest)&&sha(p.registryDigest)}
const mapPinMatches=(q,p)=>q?.sourceRevision===p.revision&&q.manifestDigest===p.manifestDigest;
export {geometryKm as displaySpatialGeometry};
export async function readExactSpatialBoundary({pin:p,districtId,readMapManifest,readMapShard,scope}={}){
 if(!checkedPin(p)||!id(districtId))fail('Exact source boundary pin required');
 const m=await readMapManifest({world:p.world,revision:p.revision,manifestDigest:p.manifestDigest,districtId},scope);
 if(m?.scope!=='candidate-admin-index-only'||m.world!==p.world||!mapPinMatches(m.pin,p)||m.districtId!==districtId||m.shards?.length!==1)fail('Wrong selected district source index');
 const shard=m.shards[0];
 if(shard.shardId!==districtId||shard.districtId!==districtId||!sha(shard.digest)||!sha(shard.geometryRevision))fail('Invalid source shard reference');
 const payload=await readMapShard({world:p.world,revision:p.revision,manifestDigest:p.manifestDigest,shardId:shard.shardId,digest:shard.digest},scope);
 if(!payload||payload.districtId!==districtId||payload.cityId!==shard.cityId||hash(payload)!==shard.digest||hash(payload.boundary)!==shard.geometryRevision)fail('Corrupt source district shard');
 return {districtId,cityId:shard.cityId,stateId:shard.stateId,shardDigest:shard.digest,boundaryGeometryRevision:shard.geometryRevision,
  candidateBoundaryM2:measurePolygon(payload.boundary,{unitsPerMetre:.001}),...boundaryView(payload.boundary)};
}
export function createSpatialReviewSource({readRegistry,readMapManifest,readMapShard,authorize,readIntegrationBaseline=()=>null}={}){
 if([readRegistry,readMapManifest,readMapShard,authorize,readIntegrationBaseline].some(f=>typeof f!=='function'))fail('Explicit spatial source readers and permission required');
 const permitted=async(scope,action,extra={})=>{if(await authorize({version:scope.version,pin:scope.pin,districtId:scope.districtId??null,action,...extra})!==true)fail('Original spatial review permission denied')};
 async function getRegistry(scope){
   const p=publicPinForScope(scope);if(!checkedPin(p))fail('Exact public registry pin required');
   const reader=await readRegistry(scope);if(!reader||!same(reader.pin(),p)||reader.summary(p)?.districtCount!==296)fail('Stale public spatial registry');
   return reader;
 }
 async function integrationView(){
   let v=null;try{v=await readIntegrationBaseline()}catch{}
   return v&&typeof v.release==='string'&&/^[a-f0-9]{40}$/.test(v.revision)?{release:v.release,revision:v.revision,formalGeometryVerified:false}:null;
 }
 return Object.freeze({
  async index(scope){
   await permitted(scope,'index',{phase:'before-read'});
   const registry=await getRegistry(scope),p=registry.pin();
   const m=await readMapManifest({world:p.world,revision:p.revision,manifestDigest:p.manifestDigest},scope);
   if(m?.scope!=='candidate-admin-index-only'||m.world!==p.world||!mapPinMatches(m.pin,p)||m.shards?.length!==296||m.stateCount!==12||m.cityCount!==63||
     new Set(m.shards.map(r=>r.districtId)).size!==296||new Set(m.shards.map(r=>r.cityId)).size!==63||new Set(m.shards.map(r=>r.stateId)).size!==12||
     m.shards.some(s=>!id(s.districtId)||!sha(s.digest)||!sha(s.geometryRevision)||!registry.readDistrictPin({...p,districtId:s.districtId})))fail('Wrong complete spatial index');
   await permitted(scope,'index',{phase:'after-read'});
   await getRegistry(scope);
   return {scope:'national-source-spatial-review-index',pin:p,sourceFrame:'XL-KM-SE-1',worldUnitsPerKm:SCALE,
      integrationBaseline:await integrationView(),districtCount:296,cityCount:63,stateCount:12,
      districts:m.shards.map(s=>({districtId:s.districtId,cityId:s.cityId,stateId:s.stateId,shardDigest:s.digest,geometryRevision:s.geometryRevision})),
      activationEligible:false,formalGeometryVerified:false};
  },
  async readDistrict(scope,{kind,offset=0,limit=100}={}){
   if(!id(scope?.districtId)||!KINDS.includes(kind)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)fail('Explicit district/kind and bounded source page required');
   await permitted(scope,'district',{kind,phase:'before-read'});
   const registry=await getRegistry(scope),p=registry.pin(),districtId=scope.districtId;
   const boundary=await readExactSpatialBoundary({pin:p,districtId,readMapManifest,readMapShard,scope});
   const districtPin=registry.readDistrictPin({...p,districtId});
   if(!districtPin||!sha(districtPin.districtDigest))fail('Missing public source district content pin');
   const page=registry.readDistrict({...p,districtId,kind,offset,limit,expectedDistrictDigest:districtPin.districtDigest});
   if(!page||page.districtDigest!==districtPin.districtDigest||page.registryDigest!==p.registryDigest||page.districtId!==districtId||page.offset!==offset||page.limit!==limit||page.records.length>limit)fail('Invalid public source page');
   const features=[],unresolved=[];let coordinateNumbers=numCount(boundary.boundary.coordinates);
   // Authorize every candidate reference before opening any object bucket.
   // The immutable archive groups only the exact allowed page by source
   // bucket; response order and digest remain the original source page.
   const refs=[];
   for(const ref of page.records){
     if(ref.kind!==kind||!id(ref.id))fail('Wrong source object reference');
     await permitted(scope,'object',{kind:ref.kind,objectId:ref.id,phase:'before-read'});
     if(ref.status==='source-record'){
       if(!sha(ref.recordDigest))fail('Wrong source reference digest');
       refs.push({kind:ref.kind,id:ref.id,expectedRecordDigest:ref.recordDigest});
     }
   }
   const batch=typeof registry.readObjects==='function'?registry.readObjects({...p,references:refs}):null;
   if(typeof registry.readObjects==='function'&&(!Array.isArray(batch)||batch.length!==refs.length))fail('Source object batch changed or missing');
   let batchIndex=0;
   for(const ref of page.records){
     if(ref.status!=='source-record'){
       unresolved.push({id:ref.id,kind:ref.kind,status:ref.status,sourceGeometry:null});continue;
     }
     const o=batch?batch[batchIndex++]:registry.readObject({...p,kind:ref.kind,id:ref.id,expectedRecordDigest:ref.recordDigest});
     if(!o||o.kind!==ref.kind||o.id!==ref.id||o.status!==ref.status||o.recordDigest!==ref.recordDigest||o.geometryRevision!==ref.geometryRevision||!o.districtIds.includes(districtId))fail('Source object changed or missing');
     await permitted(scope,'object',{kind:ref.kind,objectId:ref.id,declaredDistricts:o.districtIds,phase:'after-read'});
     if(o.geometry===null){unresolved.push({id:o.id,kind:o.kind,status:'source-geometry-unknown',sourceGeometry:null});continue}
     if(hash(o.geometry)!==o.geometryRevision)fail('Wrong original object geometry digest');
     coordinateNumbers+=numCount(o.geometry.coordinates);if(coordinateNumbers>200000)fail('Original geometry page exceeds display budget; request a smaller page');
     const view=geometryKm(o.geometry);
     const sourceRectangleM2=o.geometry.type==='Rectangle'?(o.geometry.frame==='world-units'?o.geometry.coordinates[2]*o.geometry.coordinates[3]/576:o.geometry.coordinates[2]*o.geometry.coordinates[3]*1e6):null;
     features.push({id:o.id,kind:o.kind,category:o.category,recordDigest:o.recordDigest,geometryRevision:o.geometryRevision,
       districtIds:o.districtIds,sourceFrame:o.geometry.frame,geometryKm:view,sourceRectangleM2,
       areaScope:sourceRectangleM2===null?null:o.kind==='development-site'?'original-stop-box-only-not-cadastral-footprint':'original-source-rectangle-only-not-floor-area',
       formalRights:null,actualCapacity:null,operatingStatus:null,activationEligible:false});
   }
   await permitted(scope,'district',{kind,phase:'after-read'});
   await getRegistry(scope);
   return {scope:'district-source-spatial-review-only',pin:p,districtId,districtDigest:districtPin.districtDigest,
      sourceFrame:'XL-KM-SE-1',worldUnitsPerKm:SCALE,...boundary,kind,offset,limit,total:page.total,nextOffset:page.nextOffset,
      features,unresolved,activationEligible:false,formalGeometryVerified:false,sourceCompleteness:false};
  }
 });
}
