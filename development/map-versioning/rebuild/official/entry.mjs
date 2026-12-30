// Only the original live Worker (and an isolated local test) constructs
// this wrapper. It has no independent host, guest session or game clock.
import {installArmoryMap} from '../../../society/world63-armory-field.mjs';
import {installVehicleWaterMap} from '../../../society/world63-vehicle-water-map.mjs';
import {createReviewedMapAssets} from '../worker-bundle-map.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {installRegisteredParkMap} from './registered-park-handoff.mjs';
import {liveActor,playableAccount} from './actor.mjs';
import {openNames,serverDoorSearch} from './search.mjs';
import {createPublicAssetByteCache} from './public-asset-byte-cache.mjs';
import {QA5_MAP_ORIGIN,qa5MapAuthorize} from './qa5-map-identity.mjs';
import {QA6_DRIVE_ORIGIN,qa6DriveMapAuthorize,qa6DriveWriteAllowed,qa6BindCurrentDatabase} from '../../../society/world63-qa6-native-egress.mjs';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const fail=(status=503)=>Response.json({ok:false},{status,headers});
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
 n=>n.toString(16).padStart(2,'0')).join('');
const checked=v=>{if(!v)throw Error('unavailable map integration')};
const base64=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const origin='https://xn--fjqs1p.shop';

export function wrapNational(base,{bundle,bundleDigest,releaseDigest,authorize,readClock,names,patched,prior,readRelease,qa5MapUntil}){
 const {pin,prefix,browser}=bundle;
 const previous=new Set(prior),publicAssetBytes=createPublicAssetByteCache();
 const authorizeQa5=qa5MapAuthorize(authorize,qa5MapUntil),authorizeQa6=qa6DriveMapAuthorize(authorize);
 checked(typeof base.fetch==='function'&&typeof authorize==='function'&&typeof readClock==='function'&&
  typeof readRelease==='function'&&/^[a-f0-9]{64}$/.test(releaseDigest));
 const activeRelease=()=>readRelease()===releaseDigest?releaseDigest:null;
 const readActive=()=>activeRelease()?{status:'verified-active',bundleDigest,releaseDigest,pin}:null;
 async function readAsset(path,env){
  checked(path.startsWith(prefix)&&env.XL_MAP_296_ASSETS?.fetch);
  const r=await env.XL_MAP_296_ASSETS.fetch(new Request(origin+path,{redirect:'manual'}));
  checked(r.status===200&&!r.redirected);
  return r.arrayBuffer();
 }
 const byPath=new Map(bundle.resources.map(r=>[r.path,r]));
 // Keep only parsed public geometry between requests. Never cache a
 // request, response body, DB statement, clock, signed-in actor or journey.
 const worlds=new WeakMap();
 async function world(env){
  const key=env.XL_MAP_296_ASSETS;
  if(worlds.has(key))return worlds.get(key);
  // Deduplicate only public geometry for the same existing binding. No request,
  // actor, clock or private response state is retained in this promise.
  const flight=(async()=>{
  const read=path=>readAsset(prefix+path,{XL_MAP_296_ASSETS:key});
  const [view,rows]=await Promise.all([
    openMapSnapshot({pin,read,limit:5,cacheBlocks:48,acceptCandidate:true}),openNames(names,pin)
  ]);
  const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  const index=serverDoorSearch({view,rows,async readDistrict(id){
    const path='districts/'+id+'.json',ref=byPath.get(path);
    checked(ref&&view.ref(id)?.digest===ref.digest);
    const bytes=await read(path);
    checked(bytes.byteLength===ref.bytes&&await sha(bytes)===ref.digest);
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }});
  const openActor=liveActor({view,original,readClock,activeRelease,redirects:rows});
  const host=createOwnerScene({view,original,index,openActor,read});
  const opened={host,original,view,openActor};
  return opened;
  })();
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
   authorize:host===QA5_MAP_ORIGIN?authorizeQa5:host===QA6_DRIVE_ORIGIN?authorizeQa6:authorize,readAsset,readActive,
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
  const qa5=url.origin===QA5_MAP_ORIGIN,qa6=url.origin===QA6_DRIVE_ORIGIN,qa=qa5||qa6;
  if(url.origin!==origin&&!qa)return base.fetch(request,env,ctx);
  const page=url.pathname==='/open-world'&&request.method==='GET';
  const api=url.pathname.startsWith('/world63-map/');
  const asset=url.pathname.startsWith(browser.prefix);
  if(qa&&url.pathname.startsWith('/world63-assets/national/')&&!asset)return fail(404);
  // The old QA owner continues every unrelated path unchanged. In
  // particular this new grant never authorizes an original society write.
  const qa6Business=qa6&&!page&&!api&&!asset&&await qa6DriveWriteAllowed(request,env,authorize);
  if(qa&&!page&&!api&&!asset&&!qa6Business)return base.fetch(request,env,ctx);
  const qa6Scene=qa6&&api&&url.pathname.startsWith(prefix+'scene/');
  if(qa6Business||qa6Scene){
   if(!activeRelease()||!env?.XL_MAP_296_ASSETS)return fail();
   if(qa6Scene&&!await authorizeQa6(request,env))return fail(401);
   env=await qa6BindCurrentDatabase(request,env,pin);
   if(!env)return fail(403);
  }
  const key=env?.XL_MAP_296_ASSETS;
  if((!qa||qa6Business)&&request.method==='POST'&&key&&activeRelease()){
   const open=()=>world({XL_MAP_296_ASSETS:key});
   // The owner forwards the same D1 binding object into the authenticated
   // worker, which has a deliberately narrower environment than the page.
   // Only an opaque weak key is used. No database statement is cached.
   if(env.XILE_DB&&['/api/world/world63/society','/api/world/world63/society/presence'].includes(url.pathname))installRegisteredParkMap(env.XILE_DB,async(nativeEnv,user)=>{
    if(activeRelease()!==releaseDigest)return null;
    const {openActor}=await open();
    const owner=await openActor(nativeEnv,{user,pin,action:'pose',bundleDigest,releaseDigest});
    return owner.parkingCheckpoint();
   });
   if(!qa){installArmoryMap(key,open);installArmoryMap(env.XILE_DB,open)}
   if(env.XILE_DB&&(url.pathname==='/api/world/world63/society'||url.pathname==='/api/world/world63/society/presence'))
    installVehicleWaterMap(env.XILE_DB,{pin,releaseDigest,active:()=>!!activeRelease()},open);
  }
  if(!page&&!api&&!asset)return base.fetch(request,env,ctx);
  try{
   if(!activeRelease())return page?base.fetch(request,env,ctx):fail(404);
   if(asset){
    if(qa&&!await (qa6?authorizeQa6:authorizeQa5)(request,env))return fail(403);
    return await serve(request,url,env,ctx);
   }
   const handlers=await obtain(url.origin);
   if(api)return await handlers.map(request,env)??fail(404);
   const res=await base.fetch(request,env,ctx);
   if(res.status!==200)return res;
   const user=await (qa6?authorizeQa6:qa5?authorizeQa5:authorize)(request,env);
   if(typeof user!=='string'||!user.length)return qa?res:fail(401);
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
