// Stand-alone candidate-only adapter. Intentionally no formal Worker route,
// credentials, session store, writes, or deployment logic.
import {createHash} from 'node:crypto';
import {createMapManifestReader,createShadowMapStore,validateMapChange} from './xl-map-02-a-manifest.mjs';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
const hash=text=>createHash('sha256').update(text,'utf8').digest('hex');
const fail=message=>{throw new Error(message)};
const json=(status,data,headers={})=>new Response(JSON.stringify(data),{status,headers:{
  'content-type':'application/json; charset=utf-8','cache-control':'private, no-store',
  'vary':'Authorization','x-content-type-options':'nosniff',...headers}});
const pinFor=m=>({sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest});
const parseQuery=(url,kind)=>{
  const common=['world','revision','manifestDigest'], required=kind==='shard'?[...common,'shardId','digest']:kind==='object'?[...common,'id']:common;
  const allowed=kind==='manifest'?[...common,'districtId']:required;
  for(const k of new Set(url.searchParams.keys())) if(!allowed.includes(k)||url.searchParams.getAll(k).length!==1) return null;
  if(required.some(k=>!url.searchParams.get(k))) return null;
  const query=Object.fromEntries(url.searchParams);
  // No arbitrary room/home IDs or coordinate searches.
  if(kind==='object'&&!/^road-[0-9]{1,16}$/.test(query.id)) return null;
  return query;
};
const finiteArray=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(Number.isFinite);
function publicObjectProjection(value,query,pin,reader,membership) {
  if(!value||value.id!==query.id||value.world!==query.world||value.kind!=='development-site'||value.scope!=='source-map-development-site-only'||
    value.pin?.sourceRevision!==pin.sourceRevision||value.pin?.sourceGeometryVersion!==pin.sourceGeometryVersion||value.pin?.manifestDigest!==pin.manifestDigest||
    typeof value.districtId!=='string'||value.shardId!==value.districtId||
    !finiteArray(value.geometry?.entrance,2)||!finiteArray(value.geometry?.stopBox,4)||
    value.candidateMembership!=='sampled-points-consistent'||value.stopBoxContainment!=='strictly-contained-rectangle'||value.fullFootprintVerified!==false||value.geometry.stopBox[2]<=0||value.geometry.stopBox[3]<=0||!Number.isSafeInteger(value.geometry?.tileKey)||value.geometry?.frame!=='world-units') return null;
  const district=reader.readMapManifest({...query,districtId:value.districtId})?.shards?.[0];
  if(!district||district.cityId!==value.cityId||district.digest!==value.shardDigest)return null;
  const geometry={frame:'world-units',entrance:[...value.geometry.entrance],stopBox:[...value.geometry.stopBox],tileKey:value.geometry.tileKey};
  const contour=membership.checkRectangle({rectangle:geometry.stopBox,declaredDistricts:[district.districtId]});
  if(hash(JSON.stringify(geometry))!==value.geometryDigest||!membership.checkStopBox({...geometry,declaredDistricts:[district.districtId]}).sampledGeometryVerified||
    !contour.strictContainmentVerified||value.stopBoxAreaM2!==contour.rectangleAreaM2)return null;
  // Strict public whitelist. Ignore unexpected owner/room/rights fields, and
  // don't forward arbitrary names or source status strings from adapters.
  return {id:value.id,kind:'development-site',scope:'source-map-development-site-only',
    world:query.world,pin:{...pin},districtId:district.districtId,cityId:district.cityId,
    shardId:district.shardId,shardDigest:district.digest,geometry,geometryDigest:value.geometryDigest,
    candidateMembership:'sampled-points-consistent',stopBoxContainment:'strictly-contained-rectangle',stopBoxAreaM2:contour.rectangleAreaM2,fullFootprintVerified:false,
    sourceMapUse:['civic','residential','retail','healthcare','education','office'].includes(value.sourceMapUse)?value.sourceMapUse:null,
    sourceMapSite:['vacant','derelict','clearing','building','open'].includes(value.sourceMapSite)?value.sourceMapSite:null,
    registeredAddress:null,ownership:null,formalBuildStatus:null,actualCapacity:null,activationEligible:false};
}
export function createShadowMapHttpHandler(manifest,{authorize,resolveMapObject}={}) {
  if(typeof authorize!=='function') fail('Explicit candidate authorization required');
  const reader=createMapManifestReader(manifest),pin=pinFor(manifest);
  const world=manifest.world,membership=typeof resolveMapObject==='function'?createCandidateBoundaryLocator(manifest):null;
  return async request=>{
    if(!(request instanceof Request)) return json(400,{error:'invalid-request'});
    if(request.signal.aborted)return json(408,{error:'candidate-read-cancelled'});
    const url=new URL(request.url);
    const kind=url.pathname==='/shadow-map/manifest'?'manifest':url.pathname==='/shadow-map/shard'?'shard':url.pathname==='/shadow-map/object'?'object':null;
    if(!kind) return json(404,{error:'not-found'});
    const query=parseQuery(url,kind);
    // Even cached requests need fresh authority: no stale-shard or ETag
    // disclosure, including malformed/method-not-allowed request paths.
    let permitted=false;
    try{
      permitted=await authorize(request,{scope:'candidate-admin-index-only',kind,
        districtId:query?.districtId??query?.shardId??null,objectId:query?.id??null,phase:'before-read'})===true;
    }catch{/* unavailable authorization is denial */}
    if(!permitted) return json(403,{error:'forbidden'});
    if(request.signal.aborted)return json(408,{error:'candidate-read-cancelled'});
    if(request.method!=='GET') return json(405,{error:'read-only'},{allow:'GET'});
    if(!query) return json(400,{error:'invalid-query'});
    if(query.world!==world||query.revision!==pin.sourceRevision||query.manifestDigest!==pin.manifestDigest)
      return json(409,{error:'candidate-version-mismatch'});
    let value;
    if(kind==='object') {
      if(typeof resolveMapObject!=='function') return json(404,{error:'not-found'});
      try{value=publicObjectProjection(await resolveMapObject(query),query,pin,reader,membership);}catch{value=null;}
      if(!value) return json(404,{error:'unknown-district-or-content'});
      if(request.signal.aborted)return json(408,{error:'candidate-read-cancelled'});
      // Object-ID preauthorization must succeed before any entity lookup;
      // then independently recheck the resolved district before disclosure,
      // including conditional requests, when rights may have changed.
      let permittedDistrict=false;
      try{permittedDistrict=await authorize(request,{scope:'candidate-admin-index-only',kind,
        districtId:value.districtId,objectId:value.id,phase:'after-read'})===true;}catch{}
      if(!permittedDistrict)return json(403,{error:'forbidden'});
    }else value=kind==='manifest'?reader.readMapManifest(query):reader.readMapShard(query);
    if(!value) return json(404,{error:'unknown-district-or-content'});
    if(request.signal.aborted)return json(408,{error:'candidate-read-cancelled'});
    // Include revision and manifest digest even for identical shard bytes.
    // An ETag from another source revision must not satisfy this request.
    const body=JSON.stringify(value);
    const etag='"'+hash(JSON.stringify({kind,queryScope:kind==='shard'?query.shardId:kind==='object'?query.id:query.districtId??null,pin,body}))+'"';
    const cacheHeaders={'cache-control':'private, no-cache, must-revalidate','vary':'Authorization','etag':etag,
      'x-content-type-options':'nosniff','x-xl-map-source-revision':pin.sourceRevision,'x-xl-map-manifest-digest':pin.manifestDigest};
    // Exact strong tag only; conservative 200 for unmatched/weak/list tags.
    if(request.headers.get('if-none-match')===etag) return new Response(null,{status:304,headers:cacheHeaders});
    return new Response(body,{status:200,headers:{...cacheHeaders,'content-type':'application/json; charset=utf-8'}});
  };
}
// Archive is integrity-checked process-local candidate data; not a signature,
// official backup, or grant. The base must be independently supplied and pinned
// on recovery; it is not accepted from an untrusted archive.
const defaultBudget=64*1024*1024;
function archiveBudget(maxArchiveBytes) {
  if(!Number.isSafeInteger(maxArchiveBytes)||maxArchiveBytes<1) fail('Invalid archive budget');
}
function boundString(serialized,maxArchiveBytes) {
  if(typeof serialized!=='string'||Buffer.byteLength(serialized,'utf8')>maxArchiveBytes) fail('Shadow archive budget exceeded');
}
export function archiveShadowCandidate({base,candidate,plan,expectedBase,requestId,maxArchiveBytes=defaultBudget}) {
  archiveBudget(maxArchiveBytes);
  if(typeof requestId!=='string'||!requestId||requestId.length>128) fail('Invalid shadow request ID');
  const validation=validateMapChange(plan,base,candidate,{expectedBase});
  const payload={schema:'xl-map-02-shadow-archive-v1',scope:'candidate-admin-index-only',
    basePin:pinFor(base),plan,candidate,requestId,validationDigest:validation.validationDigest};
  const serialized=JSON.stringify({payload,archiveDigest:hash(JSON.stringify(payload))});
  boundString(serialized,maxArchiveBytes);
  return serialized;
}
// Pin the exact serialized UTF-8 bytes outside the archive itself (for
// example in a reviewed source handoff). This is still not a signature.
export function shadowArchivePin(serialized,{maxArchiveBytes=defaultBudget}={}) {
  archiveBudget(maxArchiveBytes);boundString(serialized,maxArchiveBytes);
  return hash(serialized);
}
export function restoreShadowCandidate(serialized,{base,expectedBase,expectedArchiveDigest,maxArchiveBytes=defaultBudget,storeLimits={}}={}) {
  archiveBudget(maxArchiveBytes);boundString(serialized,maxArchiveBytes);
  if(typeof expectedArchiveDigest!=='string'||expectedArchiveDigest!==hash(serialized)) fail('External archive pin mismatch');
  const envelope=JSON.parse(serialized),payload=envelope?.payload;
  if(!payload||payload.schema!=='xl-map-02-shadow-archive-v1'||payload.scope!=='candidate-admin-index-only'||
    envelope.archiveDigest!==hash(JSON.stringify(payload))) fail('Invalid shadow archive integrity');
  if(JSON.stringify(payload.basePin)!==JSON.stringify(pinFor(base))) fail('Archive base mismatch');
  const validation=validateMapChange(payload.plan,base,payload.candidate,{expectedBase});
  if(payload.validationDigest!==validation.validationDigest) fail('Archive validation mismatch');
  const store=createShadowMapStore(base,{...storeLimits,expectedBase});
  const receipt=store.stageMapChange(payload.plan,payload.candidate,{expectedBase,requestId:payload.requestId});
  return {store,receipt,candidate:payload.candidate,formalValidationComplete:false,activationEligible:false};
}
