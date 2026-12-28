// R859 exact owner seam; host passes its original A2, y1, w1 and loader
// callbacks. Keep the original entry identical for every other path.
import {createOwnerProofReader} from './owner-bridge.mjs';
import {createFormalObservedStream,observedPath} from './formal-observed-stream.mjs';
const bad=()=>new Response(null,{status:403,headers:{'Cache-Control':'private, no-store'}});
const mode='owner-reviewed-observed-stream-v1';
const encode=new TextEncoder();
export function wrapR859ObservedEntry(entry,{authorize,readAuthority,hash,loadScene,loadEncounter,wall=Date.now}={}){
 if(typeof entry?.fetch!=='function'||[authorize,readAuthority,hash,loadScene,loadEncounter,wall].some(f=>typeof f!=='function'))throw Error('original official owner required');
 const cache=new WeakMap();
 function build(env){
  if(!env||env.WORLD63_REALTIME_OBSERVED_READ!==mode||env.WORLD63_REALTIME_ACTIVE!=='owner-approved-realtime-v1'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||typeof env.XLRT_GRANT_SECRET!=='string'||env.XLRT_GRANT_SECRET.length<32)return null;
  if(cache.has(env))return cache.get(env);
  const readCtx=async(e,u)=>{const S=await loadScene();return S.readFormalMotionContext(e,u,await readAuthority(e,u),S.formalMotionContextAuthority)};
  const readObserver=async(e,u,q)=>{const M=await loadEncounter();return M.readVerifiedFormalObserver(e.XILE_DB,u,q,M.formalMotionEncounterAuthority,false)};
  const ownerReader=createOwnerProofReader({authorize,hash,readContext:readCtx,readObserver,wall});
  const keyPromise=crypto.subtle.importKey('raw',encode.encode(env.XLRT_GRANT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const observed=createFormalObservedStream({ownerReader,
   readContext:async(e,request)=>{const u=await authorize(request,e);return typeof u==='string'&&u?readCtx(e,u):null},
   readVerifiedObserver:async(db,u,q)=>{const M=await loadEncounter();return M.readVerifiedFormalObserver(db,u,q,M.formalMotionEncounterAuthority,false)},
   readNearbyFormalNpcs:async(db,u,q)=>{const M=await loadEncounter();return M.readNearbyFormalNpcPositions(db,u,q,M.formalMotionEncounterAuthority)},
   privateAlias:async(epoch,epochAt,cid,generation)=>{
    const data=encode.encode(JSON.stringify(['xlrt-observed-npc-v1',epoch,epochAt,cid,generation]));
    const h=new Uint8Array(await crypto.subtle.sign('HMAC',await keyPromise,data));
    return 'npc-'+Array.from(h.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('')
   },wall});
  cache.set(env,observed);return observed
 }
 return {...entry,async fetch(request,env,ctx){
  if(new URL(request.url).pathname!==observedPath)return entry.fetch(request,env,ctx);
  try{const o=build(env);if(o)return await o.handle(request,env)}catch{}
  return bad()
 }}
}
