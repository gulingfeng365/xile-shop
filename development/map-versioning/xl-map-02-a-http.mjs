// Stand-alone candidate-only adapter. Intentionally no formal Worker route,
// credentials, session store, writes, or deployment logic.
import {createHash} from 'node:crypto';
import {createMapManifestReader,createShadowMapStore,validateMapChange} from './xl-map-02-a-manifest.mjs';
const hash=text=>createHash('sha256').update(text,'utf8').digest('hex');
const fail=message=>{throw new Error(message)};
const json=(status,data,headers={})=>new Response(JSON.stringify(data),{status,headers:{
  'content-type':'application/json; charset=utf-8','cache-control':'private, no-store',
  'vary':'Authorization','x-content-type-options':'nosniff',...headers}});
const pinFor=m=>({sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest});
const parseQuery=(url,kind)=>{
  const common=['world','revision','manifestDigest'], required=kind==='shard'?[...common,'shardId','digest']:common;
  const allowed=kind==='shard'?required:[...common,'districtId'];
  for(const k of new Set(url.searchParams.keys())) if(!allowed.includes(k)||url.searchParams.getAll(k).length!==1) return null;
  if(required.some(k=>!url.searchParams.get(k))) return null;
  const query=Object.fromEntries(url.searchParams);
  return query;
};
export function createShadowMapHttpHandler(manifest,{authorize}={}) {
  if(typeof authorize!=='function') fail('Explicit candidate authorization required');
  const reader=createMapManifestReader(manifest),pin=pinFor(manifest);
  const world=manifest.world;
  return async request=>{
    if(!(request instanceof Request)) return json(400,{error:'invalid-request'});
    const url=new URL(request.url);
    const kind=url.pathname==='/shadow-map/manifest'?'manifest':url.pathname==='/shadow-map/shard'?'shard':null;
    if(!kind) return json(404,{error:'not-found'});
    const query=parseQuery(url,kind);
    // Even cached requests need fresh authority: no stale-shard or ETag
    // disclosure, including malformed/method-not-allowed request paths.
    let permitted=false;
    try{
      permitted=await authorize(request,{scope:'candidate-admin-index-only',kind,
        districtId:query?.districtId??query?.shardId??null})===true;
    }catch{/* unavailable authorization is denial */}
    if(!permitted) return json(403,{error:'forbidden'});
    if(request.method!=='GET') return json(405,{error:'read-only'},{allow:'GET'});
    if(!query) return json(400,{error:'invalid-query'});
    if(query.world!==world||query.revision!==pin.sourceRevision||query.manifestDigest!==pin.manifestDigest)
      return json(409,{error:'candidate-version-mismatch'});
    const value=kind==='manifest'?reader.readMapManifest(query):reader.readMapShard(query);
    if(!value) return json(404,{error:'unknown-district-or-content'});
    // Include revision and manifest digest even for identical shard bytes.
    // An ETag from another source revision must not satisfy this request.
    const body=JSON.stringify(value);
    const etag='"'+hash(JSON.stringify({kind,queryScope:kind==='shard'?query.shardId:query.districtId??null,pin,body}))+'"';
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
