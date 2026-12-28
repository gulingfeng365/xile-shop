// Dedicated QA release wrapper only. Reuses the exact existing approved
// formal-encounter identity/role/topology/target scope; no expansion to
// unrelated formal players or NPCs, no production write or new authority.
import {createQAFormalProofReader} from './qa-formal-proof-reader.mjs';
import {createFormalObservedStream,observedPath} from './formal-observed-stream.mjs';
const mode='owner-reviewed-observed-qa-v1';
const bad=()=>new Response(null,{status:403,headers:{'Cache-Control':'private, no-store'}});
const enc=new TextEncoder(),S=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=x=>Number.isSafeInteger(x)&&x>=0;
const fields=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'];
function approved(env){
 try{
  if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1')return null;
  const x=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);
  if(!x||Object.keys(x).length!==fields.length||!fields.every(k=>Object.hasOwn(x,k))||!S(x.approvalId)||!S(x.uid)||!S(x.cid)||!N(x.generation)||x.generation<1||!S(x.epochId)||!N(x.epochAt)||!Array.isArray(x.anchorPosition)||x.anchorPosition.length!==2||!x.anchorPosition.every(Number.isSafeInteger)||!/^[0-9a-f]{64}$/.test(x.topologyHash)||!N(x.targetOrdinal)||x.targetOrdinal<1||x.targetOrdinal>25000000)return null;
  return x
 }catch{return null}
}
const same=(a,b)=>a&&b&&fields.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
const ctxOk=(q,a)=>q&&a&&q.uid===a.uid&&q.actorCid===a.cid&&q.actorGeneration===a.generation&&q.epochId===a.epochId&&q.epochAt===a.epochAt&&q.topologyHash===a.topologyHash&&q.clockRunning===true;
export function wrapQAFormalOnlyObservedEntry(entry,{authorize,readAuthority,hash,loadScene,loadEncounter,wall=Date.now}={}){
 if(typeof entry?.fetch!=='function'||[authorize,readAuthority,hash,loadScene,loadEncounter,wall].some(f=>typeof f!=='function'))throw Error('original official owner required');
 const cache=new WeakMap();
 function build(env){
  const a=approved(env);
  if(!a||env.WORLD63_REALTIME_OBSERVED_READ!==mode||env.WORLD63_REALTIME_ACTIVE!=='owner-approved-realtime-v1'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||typeof env.XLRT_GRANT_SECRET!=='string'||enc.encode(env.XLRT_GRANT_SECRET).length<32||enc.encode(env.XLRT_GRANT_SECRET).length>512)return null;
  const prior=cache.get(env);if(prior&&same(prior.scope,a))return prior.observed;
  const auth=async(r,e)=>{if(!same(a,approved(e))||r.headers.get('X-Xile-Map-Mode')!=='national-63')return null;const uid=await authorize(r,e);return uid===a.uid?uid:null};
  const readCtx=async(e,uid)=>{
   if(uid!==a.uid||!same(a,approved(e)))return null;
   const S=await loadScene(),q=await S.readFormalMotionContext(e,uid,await readAuthority(e,uid),S.formalMotionContextAuthority);
   return ctxOk(q,a)?q:null
  };
  const readObserver=async(e,u,q)=>{const M=await loadEncounter();return M.readVerifiedFormalObserver(e.XILE_DB,u,q,M.formalMotionEncounterAuthority,false)};
  const key=crypto.subtle.importKey('raw',enc.encode(env.XLRT_GRANT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const alias=async(domain,ep,et,cid,g)=>Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',await key,enc.encode(JSON.stringify([domain,ep,et,cid,g])))).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
  const reader=createQAFormalProofReader({authorize:auth,hash,readContext:readCtx,readObserver,wall,privateAlias:async(ep,et,cid,g)=>'qa-formal-'+await alias('xlrt-qa-formal-player-v1',ep,et,cid,g)});
  const observed=createFormalObservedStream({ownerReader:reader,scopeMode:mode,qaOrdinal:a.targetOrdinal,wall,
   readContext:async(e,r)=>{const u=await auth(r,e);return u?readCtx(e,u):null},
   readVerifiedObserver:async(db,u,q)=>{const M=await loadEncounter();return M.readVerifiedFormalObserver(db,u,q,M.formalMotionEncounterAuthority,false)},
   readNearbyFormalNpcs:async(db,u,q)=>{const M=await loadEncounter();return (await M.readNearbyFormalNpcPositions(db,u,q,M.formalMotionEncounterAuthority)).filter(n=>n.ordinal===a.targetOrdinal)},
   privateAlias:async(ep,et,cid,g)=>'npc-'+await alias('xlrt-observed-npc-v1',ep,et,cid,g)});
  cache.set(env,{scope:a,observed});return observed
 }
 return {...entry,async fetch(request,env,ctx){
  if(new URL(request.url).pathname!==observedPath)return entry.fetch(request,env,ctx);
  try{const o=build(env);if(o)return await o.handle(request,env)}catch{}
  return bad()
 }}
}
