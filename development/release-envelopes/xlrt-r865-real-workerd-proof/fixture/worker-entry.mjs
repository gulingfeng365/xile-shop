import {PATH} from './protocol.mjs';
import {bounds} from './world63.mjs';
import {Region} from './region.mjs';
import {createJoinedOwnerProofReader} from './joined-owner-proof.mjs';
import {createOwnerProofReader,createOwnerGrantBridge} from './owner-bridge.mjs';
import {createFormalObservedStream} from './formal-observed-stream.mjs';
import {createSealedAreaTransport,createSealedDirectoryProxy,createSealedDirectoryClass} from './sealed-bindings.mjs';
import {createSealedObservedAreaClass,createSealedObservedPublisher} from './sealed-observed-area.mjs';
import {authorizeWorld63,hash,readContext,readVerifiedFormalObserver,readNearbyFormalNpcPositions,formalMotionEncounterAuthority,legalObserverPoint} from './original-owner-fixture.mjs';
export const XLRTArea=createSealedObservedAreaClass({bounds,create:options=>new Region({...options,accept:()=>false})});
export const XLRTDirectory=createSealedDirectoryClass({bounds});
const scopes=new WeakMap();
function bridgeFor(env){let b=scopes.get(env);if(b)return b;const readObserver=(e,u,q)=>readVerifiedFormalObserver(e.XILE_DB,u,q,formalMotionEncounterAuthority,false);const reader=env.FIXTURE_JOINED_OWNER==='yes'?createJoinedOwnerProofReader({authorize:authorizeWorld63,hash,readContext,legalPoint:legalObserverPoint}):createOwnerProofReader({authorize:authorizeWorld63,hash,readContext,readObserver});
 const source=createFormalObservedStream({ownerReader:reader,readContext:async(e,r)=>readContext(e,await authorizeWorld63(r,e)),readVerifiedObserver:(d,u,q)=>readVerifiedFormalObserver(d,u,q,formalMotionEncounterAuthority,false),readNearbyFormalNpcs:(d,u,q)=>readNearbyFormalNpcPositions(d,u,q,formalMotionEncounterAuthority),privateAlias:async(e,a,c,g)=>'npc-'+(await hash(JSON.stringify(['fixture-domain',e,a,c,g]))).slice(0,32)});
 const publisher=createSealedObservedPublisher({prepare:source.prepareObservation});
 b={bridge:createOwnerGrantBridge({reader,directory:createSealedDirectoryProxy(env),transport:createSealedAreaTransport(env),afterConfirm:publisher,afterOpen:publisher.afterOpen}),stats:source.stats};scopes.set(env,b);return b}
export default {async fetch(req,env,ctx){const u=new URL(req.url),b=bridgeFor(env);if(u.pathname===PATH)return b.bridge.open(req,env,p=>ctx.waitUntil(p));if(u.pathname==='/fixture/refresh'&&req.method==='POST')return Response.json({ok:await b.bridge.refresh(req,env)});if(u.pathname==='/fixture/stats')return Response.json(b.stats);return new Response(null,{status:404})}};
