// Exact approved QA-only realtime Area transport. Original formal movement
// and all business writes remain on the existing HTTP owner. New socket
// accepts controls/handshake only, no browser movement input.
import {PATH} from './protocol.mjs';
import {bounds} from './world63.mjs';
import {Region} from './region.mjs';
import {createQAFormalProofReader} from './qa-formal-proof-reader.mjs';
import {createFormalObservedStream} from './formal-observed-stream.mjs';
import {createOwnerGrantBridge} from './owner-bridge.mjs';
import {createSealedAreaTransport,createSealedDirectoryProxy,createSealedDirectoryClass} from './sealed-bindings.mjs';
import {createSealedObservedAreaClass,createSealedObservedPublisher} from './sealed-observed-area.mjs';
export const XLRTArea=createSealedObservedAreaClass({bounds,create:options=>new Region({...options,accept:()=>false})});
export const XLRTDirectory=createSealedDirectoryClass({bounds});
const formal='/api/world/world63/society/formal-encounter',presence='/api/world/world63/society/presence';
const mode='owner-reviewed-area-positive-qa-v1',enc=new TextEncoder(),S=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=x=>Number.isSafeInteger(x)&&x>=0;
const fields=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'];
function approved(env){try{if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1')return null;const x=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);return x&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k))&&S(x.approvalId)&&S(x.uid)&&S(x.cid)&&N(x.generation)&&x.generation>0&&S(x.epochId)&&N(x.epochAt)&&Array.isArray(x.anchorPosition)&&x.anchorPosition.length===2&&x.anchorPosition.every(Number.isSafeInteger)&&/^[0-9a-f]{64}$/.test(x.topologyHash)&&N(x.targetOrdinal)&&x.targetOrdinal>=1&&x.targetOrdinal<=25000000?x:null}catch{return null}}
const same=(a,b)=>a&&b&&fields.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
const status=n=>new Response(null,{status:n,headers:{'Cache-Control':'private, no-store'}});
async function operation(request,path){
 if(request.method!=='POST'||![formal,presence].includes(path))return null;
 try{const reader=request.clone().body?.getReader();if(!reader)return null;let n=0,chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2048){void reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.byteLength}const q=JSON.parse(new TextDecoder().decode(bytes));if(path===presence&&q?.leave===true)return 'revoke';if(path===formal&&['start','step','place-npc'].includes(q?.op))return 'refresh'}catch{}return null
}
export function wrapQAObservedAreaEntry(entry,{authorize,readAuthority,hash,loadScene,loadEncounter,wall=Date.now}={}){
 if(typeof entry?.fetch!=='function'||[authorize,readAuthority,hash,loadScene,loadEncounter,wall].some(f=>typeof f!=='function'))throw Error('original packed owner required');
 const cache=new WeakMap();
 function build(env){
  const a=approved(env);
  if(!a||env.WORLD63_REALTIME_AREA_OBSERVED!==mode||env.WORLD63_REALTIME_OBSERVED_READ!=='owner-reviewed-observed-qa-v1'||env.WORLD63_REALTIME_ACTIVE!=='owner-approved-realtime-v1'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||typeof env.XLRT_GRANT_SECRET!=='string'||enc.encode(env.XLRT_GRANT_SECRET).length<32||enc.encode(env.XLRT_GRANT_SECRET).length>512)return null;
  const old=cache.get(env);if(old&&same(old.scope,a))return old.bridge;
  const auth=async(r,e)=>{const u=new URL(r.url),ws=u.pathname===PATH&&r.method==='GET'&&r.headers.get('Upgrade')?.toLowerCase()==='websocket';if(!same(a,approved(e))||!ws&&r.headers.get('X-Xile-Map-Mode')!=='national-63')return null;const uid=await authorize(r,e);return uid===a.uid?uid:null};
  const ctx=async(e,u)=>{if(u!==a.uid||!same(a,approved(e)))return null;const S=await loadScene(),q=await S.readFormalMotionContext(e,u,await readAuthority(e,u),S.formalMotionContextAuthority);return q?.uid===a.uid&&q.actorCid===a.cid&&q.actorGeneration===a.generation&&q.epochId===a.epochId&&q.epochAt===a.epochAt&&q.topologyHash===a.topologyHash&&q.clockRunning===true?q:null};
  const observer=async(e,u,q)=>{const M=await loadEncounter();return M.readVerifiedFormalObserver(e.XILE_DB,u,q,M.formalMotionEncounterAuthority,false)};
  const key=crypto.subtle.importKey('raw',enc.encode(env.XLRT_GRANT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const alias=async(domain,ep,et,cid,g)=>Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',await key,enc.encode(JSON.stringify([domain,ep,et,cid,g])))).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
  const reader=createQAFormalProofReader({authorize:auth,hash,readContext:ctx,readObserver:observer,wall,privateAlias:async(ep,et,cid,g)=>'qa-formal-'+await alias('xlrt-qa-formal-player-v1',ep,et,cid,g)});
  const source=createFormalObservedStream({ownerReader:reader,scopeMode:'owner-reviewed-observed-qa-v1',qaOrdinal:a.targetOrdinal,wall,
   readContext:async(e,r)=>{const u=await auth(r,e);return u?ctx(e,u):null},
   readVerifiedObserver:async(db,u,q)=>{const M=await loadEncounter();return M.readVerifiedFormalObserver(db,u,q,M.formalMotionEncounterAuthority,false)},
   readNearbyFormalNpcs:async(db,u,q)=>{const M=await loadEncounter();return (await M.readNearbyFormalNpcPositions(db,u,q,M.formalMotionEncounterAuthority)).filter(n=>n.ordinal===a.targetOrdinal)},
   privateAlias:async(ep,et,cid,g)=>'npc-'+await alias('xlrt-observed-npc-v1',ep,et,cid,g)});
  const afterConfirm=createSealedObservedPublisher({prepare:source.prepareObservation,wall});
  const bridge=createOwnerGrantBridge({reader,directory:createSealedDirectoryProxy(env,{wall}),transport:createSealedAreaTransport(env,{wall}),wall,afterConfirm,afterOpen:afterConfirm.afterOpen});
  cache.set(env,{scope:a,bridge});return bridge
 }
 return {...entry,async fetch(request,env,ctx){
  const path=new URL(request.url).pathname;
  if(![PATH,formal,presence].includes(path))return entry.fetch(request,env,ctx);
  let bridge;try{bridge=build(env)}catch{}
  if(!bridge)return path===PATH?status(403):entry.fetch(request,env,ctx);
  if(path===PATH){try{return await bridge.open(request,env,typeof ctx?.waitUntil==='function'?p=>ctx.waitUntil(p):null)}catch{return status(503)}}
  const op=await operation(request,path),response=await entry.fetch(request,env,ctx);
  if(!op||!response.ok)return response;
  if(op==='revoke'){try{await bridge.revoke(request,env)}catch{}}
  else{const follow=Promise.resolve().then(()=>bridge.refresh(request,env)).catch(()=>false);if(typeof ctx?.waitUntil==='function'){try{ctx.waitUntil(follow)}catch{await follow}}else await follow}
  return response
 }}
}
