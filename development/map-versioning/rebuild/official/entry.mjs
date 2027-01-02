// Only the original live Worker (and an isolated local test) constructs
// this wrapper. It has no independent host, guest session or game clock.
import {installArmoryMap} from '../../../society/world63-armory-field.mjs';
import {installVehicleWaterMap} from '../../../society/world63-vehicle-water-map.mjs';
import {createReviewedMapAssets,reviewedServerRetentionLease,configuredRetentionManifest,retentionRuntimeFenceConfigured,reviewedRetentionLeaseFingerprint} from '../worker-bundle-map.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {openMapSnapshot,openReviewedOwnerMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {sameRevision} from '../../../../site/city2d-map-contract.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {installRegisteredParkMap} from './registered-park-handoff.mjs';
import {liveActor,playableAccount} from './actor.mjs';
import {openNames,serverDoorSearch} from './search.mjs';
import {createPublicAssetByteCache} from './public-asset-byte-cache.mjs';
import {QA5_MAP_ORIGIN,qa5MapAuthorize} from './qa5-map-identity.mjs';
import {readOriginalReviewedMapAuthority} from './reviewed-map-authority-read.mjs';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const fail=(status=503)=>Response.json({ok:false},{status,headers});
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
 n=>n.toString(16).padStart(2,'0')).join('');
const checked=v=>{if(!v)throw Error('unavailable map integration')};
const base64=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const origin='https://xn--fjqs1p.shop';

export function wrapNational(base,{bundle,bundleDigest,releaseDigest,authorize,readClock,names,patched,prior,readRelease,qa5MapUntil,readReviewedRetentionActivation}){
 const {pin,prefix,browser}=bundle;
 const previous=new Set(prior),publicAssetBytes=createPublicAssetByteCache();
 const authorizeQa5=qa5MapAuthorize(authorize,qa5MapUntil);
 checked(typeof base.fetch==='function'&&typeof authorize==='function'&&typeof readClock==='function'&&
  typeof readRelease==='function'&&/^[a-f0-9]{64}$/.test(releaseDigest));
 const samePin=(a,b)=>{try{return sameRevision(a,b)}catch{return false}};
 const configured=configuredRetentionManifest(),requiresRetention=!!(configured&&samePin(configured.pin,pin));
 // Preserve the original synchronous active-release string and actor CAS.
 // A future reviewed map also needs a FRESH async receipt from the existing
 // sole formal owner on every map/geometry read. Do not cache a D1 head,
 // substitute caller booleans or compare an async result as a string.
 const activeRelease=()=>readRelease()===releaseDigest?releaseDigest:null;
 // The original #32 owner supplies only its independently authenticated
 // confirmed activation, exact map authority actor and receipt scope.
 // Discard any self-reported D1 verification from that callback; read the
 // actual typed original world/receipt/revocations ourselves in env.XILE_DB.
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const shortKey=x=>typeof x==='string'&&x.length>0&&x.length<=200;
 function outerRecord(live){
  if(live?.status!=='verified-active'||live.bundleDigest!==bundleDigest||
     live.releaseDigest!==releaseDigest||!samePin(live.pin,pin))return null;
  const q=live.streetRetention,c=live.confirmedActivation,actor=live.originalMapAuthorityActor;
  if(!(q?.status==='formal-acceptance-verified'&&q.queue===32&&q.direction==='activate'&&q.service==='xile-world63-official'&&q.positionContinuityFenceVerified===true&&
     q.descriptorDigest===configured.descriptorDigest&&q.bundleDigest===bundleDigest&&q.releaseDigest===releaseDigest&&samePin(q.pin,pin)&&
     [q.positionContinuityDigest,q.scopePinDigest,q.slotDigest,q.receiptDigest,q.originalMapReceiptHash].every(hex)&&
     shortKey(live.workerVersion)&&shortKey(actor)&&shortKey(q.originalMapReleaseId)&&
     q.originalMapAuthorityActor===actor&&c?.confirmed===true&&c.operationId===q.scopePinDigest&&
     c.version===live.workerVersion&&c.positionContinuityFenceVerified===true&&c.positionContinuityDigest===q.positionContinuityDigest&&
     c.originalMapAuthorityActor===actor&&c.originalMapReleaseId===q.originalMapReleaseId&&
     c.originalMapReceiptHash===q.originalMapReceiptHash))return null;
  const streetRetention=Object.freeze({status:q.status,queue:q.queue,direction:q.direction,service:q.service,positionContinuityFenceVerified:true,
    descriptorDigest:q.descriptorDigest,bundleDigest,releaseDigest,pin:Object.freeze({...pin}),
    positionContinuityDigest:q.positionContinuityDigest,scopePinDigest:q.scopePinDigest,slotDigest:q.slotDigest,
    receiptDigest:q.receiptDigest,originalMapAuthorityActor:actor,originalMapReleaseId:q.originalMapReleaseId,
    originalMapReceiptHash:q.originalMapReceiptHash});
  const confirmedActivation=Object.freeze({confirmed:true,operationId:c.operationId,version:c.version,
    positionContinuityFenceVerified:true,positionContinuityDigest:c.positionContinuityDigest,
    originalMapAuthorityActor:actor,originalMapReleaseId:c.originalMapReleaseId,originalMapReceiptHash:c.originalMapReceiptHash});
  return Object.freeze({status:'verified-active',bundleDigest,releaseDigest,pin:Object.freeze({...pin}),
    workerVersion:live.workerVersion,originalMapAuthorityActor:actor,streetRetention,confirmedActivation});
 }
 async function readReviewedActive(env){
  const before=activeRelease();
  if(!retentionRuntimeFenceConfigured()||before!==releaseDigest||typeof readReviewedRetentionActivation!=='function')return null;
  const scope=Object.freeze({pin:Object.freeze({...pin}),bundleDigest,releaseDigest,descriptorDigest:configured.descriptorDigest});
  const first=outerRecord(await readReviewedRetentionActivation(env,scope));
  if(!first||activeRelease()!==before)return null;
  const q=first.streetRetention;
  const actual=await readOriginalReviewedMapAuthority(env.XILE_DB,Object.freeze({...scope,
    originalMapAuthorityActor:first.originalMapAuthorityActor,originalMapReleaseId:q.originalMapReleaseId,
    originalMapReceiptHash:q.originalMapReceiptHash}));
  if(!actual||activeRelease()!==before)return null;
  // The independent actual owner confirms the exact same record after the
  // D1 observation. This isn't an atomic cross-service commit; the fixed
  // runtime fence stays false until the sole owner has that real mechanism.
  const last=outerRecord(await readReviewedRetentionActivation(env,scope));
  if(!last||JSON.stringify(first)!==JSON.stringify(last)||activeRelease()!==before||
     actual.head.expiresRealMs<=Date.now())return null;
  return Object.freeze({...last,formalMapAuthority:Object.freeze({...actual,activeReleaseFenceVerified:true})});
 }
 const readActive=env=>requiresRetention?readReviewedActive(env):activeRelease()?{status:'verified-active',bundleDigest,releaseDigest,pin}:null;
 async function readAsset(path,env){
  checked(path.startsWith(prefix)&&env.XL_MAP_296_ASSETS?.fetch);
  const r=await env.XL_MAP_296_ASSETS.fetch(new Request(origin+path,{redirect:'manual'}));
  checked(r.status===200&&!r.redirected);
  return r.arrayBuffer();
 }
 const byPath=new Map(bundle.resources.map(r=>[r.path,r]));
 // Keep only parsed public geometry between requests. Never cache a
 // request, response body, DB statement, clock, signed-in actor or journey.
 const worlds=new WeakMap(),reviewedWorlds=new WeakMap();
 async function constructWorld(env,key,lease,token){
  const read=path=>readAsset(prefix+path,{XL_MAP_296_ASSETS:key});
  const [view,rows]=await Promise.all([
    lease?openReviewedOwnerMapSnapshot(lease,{limit:5,cacheBlocks:48}):openMapSnapshot({pin,read,limit:5,cacheBlocks:48,acceptCandidate:true}),openNames(names,pin)
  ]);
  const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  const index=serverDoorSearch({view,rows,async readDistrict(id){
    const path='districts/'+id+'.json',ref=byPath.get(path);
    checked(ref&&view.ref(id)?.digest===ref.digest);
    const bytes=await read(path);
    checked(bytes.byteLength===ref.bytes&&await sha(bytes)===ref.digest);
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }});
  const openActor=liveActor({view,original,readClock,activeRelease:token?()=>token.active?activeRelease():null:activeRelease,redirects:rows,
    ...(lease?{reviewedRouteLease:lease,readReviewedRouteLease:async actorEnv=>(await freshLease(actorEnv)).lease}:{})});
  const host=createOwnerScene({view,original,index,openActor,read});
  const opened={host,original,view,openActor};
  return opened;
 }
 async function freshLease(env){
  const lease=await reviewedServerRetentionLease(await obtain(origin),env),fingerprint=reviewedRetentionLeaseFingerprint(lease);
  checked(lease&&fingerprint);return {lease,fingerprint};
 }
 async function world(env){
  const key=env.XL_MAP_296_ASSETS;
  if(requiresRetention){
   let first;
   try{first=await freshLease(env);}catch(error){const stale=reviewedWorlds.get(key);if(stale)stale.token.active=false;reviewedWorlds.delete(key);throw error;}
   let record=reviewedWorlds.get(key);
   if(!record||record.fingerprint!==first.fingerprint){
    if(record)record.token.active=false;
    const token={active:true};
    record={fingerprint:first.fingerprint,token,flight:constructWorld(env,key,first.lease,token)};
    reviewedWorlds.set(key,record);
   }
   try{
    const opened=await record.flight;
    const latest=await freshLease(env);
    checked(record.token.active&&reviewedWorlds.get(key)===record&&latest.fingerprint===record.fingerprint);
    return opened;
   }catch(error){
    record.token.active=false;
    if(reviewedWorlds.get(key)===record)reviewedWorlds.delete(key);
    throw error;
   }
  }
  if(worlds.has(key))return worlds.get(key);
  const flight=constructWorld(env,key,null,null);
  worlds.set(key,flight);
  try{return await flight}catch(error){
    if(worlds.get(key)===flight)worlds.delete(key);
    throw error;
  }
 }
 // Each exact host has its own CSP and authorization; only immutable
 // public geometry is shared through the existing world cache.
 const handlers=new Map();
 async function obtain(host){
  if(handlers.has(host))return handlers.get(host);
  const flight=createReviewedMapAssets({bundle,bundleDigest,origin:host,
   authorize:host===QA5_MAP_ORIGIN?authorizeQa5:authorize,readAsset,readActive,
   scene:async(request,env,context)=>(await world(env)).host(request,env,context)});
  handlers.set(host,flight);
  try{return await flight}catch(error){
    if(handlers.get(host)===flight)handlers.delete(host);
    throw error;
  }
 }
 async function serve(req,url,env,ctx){
  const key='/'+url.pathname.slice(browser.prefix.length);
  if(!/^\/[A-Za-z0-9._-]+\.(js|mjs|css)$/.test(key)&&
    !/^\/three-walk\/vendor\/three\.(core|module)\.min\.js$/.test(key))return fail(404);
  if(!['GET','HEAD'].includes(req.method))return fail(405);
  if(Object.hasOwn(patched,key)){
   const body=req.method==='HEAD'?null:publicAssetBytes.body(key,patched[key],
    ()=>new Response(base64(patched[key])).body.pipeThrough(new DecompressionStream('gzip')),ctx);
   return new Response(body,{headers:{...headers,'Content-Type':key.endsWith('.css')?
    'text/css; charset=utf-8':'text/javascript; charset=utf-8'}});
  }
  // The existing owner still serves unchanged signed scripts and checks
  // all the same access conditions. No arbitrary paths, HTML or API calls.
  if(!previous.has(key))return fail(404);
  const target=new URL(url);
  target.pathname='/world63-assets'+key;
  return base.fetch(new Request(target,req),env,ctx);
 }
 const fetch=async(request,env,ctx)=>{
  const url=new URL(request.url);
  const qa5=url.origin===QA5_MAP_ORIGIN;
  if(url.origin!==origin&&!qa5)return base.fetch(request,env,ctx);
  const page=url.pathname==='/open-world'&&request.method==='GET';
  const api=url.pathname.startsWith('/world63-map/');
  const asset=url.pathname.startsWith(browser.prefix);
  if(requiresRetention&&url.origin!==configured.origin&&(page||api||asset))return page?base.fetch(request,env,ctx):fail(404);
  if(qa5&&url.pathname.startsWith('/world63-assets/national/')&&!asset)return fail(404);
  // The old QA owner continues every unrelated path unchanged. In
  // particular this new grant never authorizes an original society write.
  if(qa5&&!page&&!api&&!asset)return base.fetch(request,env,ctx);
  const key=env?.XL_MAP_296_ASSETS;
  if(!qa5&&request.method==='POST'&&key&&activeRelease()&&(!requiresRetention||await readActive(env))){
   const open=()=>world(requiresRetention?env:{XL_MAP_296_ASSETS:key});
   // The owner forwards the same D1 binding object into the authenticated
   // worker, which has a deliberately narrower environment than the page.
   // Only an opaque weak key is used. No database statement is cached.
   if(env.XILE_DB&&(url.pathname==='/api/world/world63/society'||url.pathname==='/api/world/world63/society/presence'))installRegisteredParkMap(env.XILE_DB,async(nativeEnv,user)=>{
    if(activeRelease()!==releaseDigest||requiresRetention&&!await readActive(env))return null;
    const {openActor}=await open();
    const owner=await openActor(nativeEnv,{user,pin,action:'pose',bundleDigest,releaseDigest});
    return owner.parkingCheckpoint();
   });
   installArmoryMap(key,open);
   installArmoryMap(env.XILE_DB,open);
   if(env.XILE_DB&&(url.pathname==='/api/world/world63/society'||url.pathname==='/api/world/world63/society/presence'))
    installVehicleWaterMap(env.XILE_DB,{pin,releaseDigest,active:()=>!!activeRelease()},open);
  }
  if(!page&&!api&&!asset)return base.fetch(request,env,ctx);
  try{
   if(!activeRelease())return page?base.fetch(request,env,ctx):fail(404);
   if(requiresRetention&&(!retentionRuntimeFenceConfigured()||!await readActive(env)))return page?base.fetch(request,env,ctx):fail(404);
   if(asset){
    if(qa5&&!await authorizeQa5(request,env))return fail(403);
    return await serve(request,url,env,ctx);
   }
   const handlers=await obtain(url.origin);
   if(api)return await handlers.map(request,env)??fail(404);
   const res=await base.fetch(request,env,ctx);
   if(res.status!==200)return res;
   const user=await (qa5?authorizeQa5:authorize)(request,env);
   if(typeof user!=='string'||!user.length)return qa5?res:fail(401);
   // The original owner handles registration before a first playable
   // character exists. This path cannot create a guest or a scene record.
   if(!await playableAccount(env.XILE_DB,user))return res;
   const updated=await handlers.page(request,res,env);
   if(updated.status!==200)return updated;
   const next=new Headers(updated.headers);
   next.set('X-World63-Map',pin.revision);
   return new Response(updated.body,{headers:next,status:200});
  }catch{return fail()}
 };
 const next=Object.create(Object.getPrototypeOf(base),Object.getOwnPropertyDescriptors(base));
 Object.defineProperty(next,'fetch',{value:fetch,enumerable:true});
 return next;
}
