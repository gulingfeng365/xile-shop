// Only the existing owning Worker may instantiate this internal bridge with
// a real lease directory and authenticated private Area transport.
// No route, binding, migration, scheduling or default activation here.
import {authorizeWorld63} from '../../society/world63-auth-entry.mjs';
import {hash} from '../../society/worker.mjs';
import {readAuthority} from '../../society/authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from '../../society/world63-pop-formal-local-scene-feed.mjs';
import {readVerifiedFormalObserver,readNearbyFormalNpcPositions,formalMotionEncounterAuthority} from '../../society/world63-formal-motion-encounter.mjs';
import {createOwnerProofReader,createOwnerGrantBridge} from './owner-bridge.mjs';
import {createFormalObservedStream} from './formal-observed-stream.mjs';
import {createSealedObservedPublisher} from './sealed-observed-area.mjs';
export function createFormalRealtimeOwner({directory,transport,env=null,wall=Date.now}){
 const reader=createOwnerProofReader({
  authorize:authorizeWorld63,hash,wall,
  readContext:async(env,uid)=>readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority),
  readObserver:(env,uid,q)=>readVerifiedFormalObserver(env.XILE_DB,uid,q,formalMotionEncounterAuthority,false)
 });
 let afterConfirm=null;
 if(env?.WORLD63_REALTIME_AREA_OBSERVED==='owner-reviewed-area-positive-v1'&&typeof env.XLRT_GRANT_SECRET==='string'&&env.XLRT_GRANT_SECRET.length>=32){
  const text=new TextEncoder(),key=crypto.subtle.importKey('raw',text.encode(env.XLRT_GRANT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const readCtx=(e,u)=>Promise.resolve(readAuthority(e,u)).then(a=>readFormalMotionContext(e,u,a,formalMotionContextAuthority));
  const observed=createFormalObservedStream({ownerReader:reader,wall,readContext:async(e,r)=>{const u=await authorizeWorld63(r,e);return typeof u==='string'?readCtx(e,u):null},
   readVerifiedObserver:(db,u,q)=>readVerifiedFormalObserver(db,u,q,formalMotionEncounterAuthority,false),
   readNearbyFormalNpcs:(db,u,q)=>readNearbyFormalNpcPositions(db,u,q,formalMotionEncounterAuthority),
   privateAlias:async(e,a,c,g)=>'npc-'+Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',await key,text.encode(JSON.stringify(['xlrt-observed-npc-v1',e,a,c,g])))).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('')});
  afterConfirm=createSealedObservedPublisher({prepare:observed.prepareObservation,wall})
 }
 return createOwnerGrantBridge({reader,directory,transport,wall,afterConfirm});
}
