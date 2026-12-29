import {PATH} from './protocol.mjs';
import {bounds} from './world63.mjs';
import {Region} from './region.mjs';
import {createJoinedOwnerProofReader,committedOwnerEventAuthority} from './joined-owner-proof.mjs';
import {createOwnerGrantBridge} from './owner-bridge.mjs';
import {createFormalObservedStream} from './formal-observed-stream.mjs';
import {createSealedAreaTransport,createSealedDirectoryProxy,createSealedDirectoryClass} from './sealed-bindings.mjs';
import {createSealedObservedAreaClass,createSealedObservedPublisher} from './sealed-observed-area.mjs';
import {authorizeWorld63,hash} from './original-owner-fixture.mjs';
import * as Scene from './original-scene.mjs';
import {createFormalMotionEncounterRuntime} from './motion.mjs';
import {createFormalPostCommitPublisher} from './formal-post-commit-publisher.mjs';
export const XLRTArea=createSealedObservedAreaClass({bounds,create:options=>new Region({...options,accept:()=>false})});
export const XLRTDirectory=createSealedDirectoryClass({bounds});
const scene=Scene.createFormalLocalSceneRuntime(),scopes=new WeakMap();
async function readAuthority(env,uid){const r=await env.XILE_DB.prepare("SELECT version,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1").first();return r?{ok:true,uid,world:{version:r.version,processedMs:r.worldMs},clock:{worldMs:r.worldMs,paused:false}}:null}
let armedGeometryRace=false;const readContext=async(e,u)=>{const q=await scene.readFormalMotionContext(e,u,await readAuthority(e,u),scene.formalMotionContextAuthority);if(q&&armedGeometryRace&&u==='fixture-mover'){armedGeometryRace=false;await e.XILE_DB.prepare("UPDATE society_world SET body=json_set(body,'$.works',json('{}')) WHERE singleton=1").run()}return q};
function legalPoint(q,p){const t=q.map.at(...p),city=q.resolveCity(p);return Number.isSafeInteger(city)&&city>=0&&city<63&&!!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!scene.blocker('street',...p,q.map,true)&&scene.pedestrianRoadPlace(t,...p)!=='road'}
function runtime(env){let b=scopes.get(env);if(b)return b;const reader=createJoinedOwnerProofReader({authorize:authorizeWorld63,hash,readContext,legalPoint,staticContextFence:scene.staticMotionReleaseRuntime.contextFence}),pop={readGeneratedAdmission:async()=>null,generatedAdmissionAuthority:Symbol('fixture'),appendFormalPopEvent:async()=>{throw Error('no life write')}},c38={readFormalC38Bridge:async()=>null,ensureC38GeneratedMember:async()=>{throw Error('no registration')},identityBridgeAuthority:Symbol('fixture')};let rt,bridge;
 const source=createFormalObservedStream({ownerReader:reader,readContext:async(e,r)=>readContext(e,await authorizeWorld63(r,e)),readVerifiedObserver:(d,u,q)=>rt.readVerifiedFormalObserver(d,u,q,rt.formalMotionEncounterAuthority,false),readNearbyFormalNpcs:(d,u,q)=>rt.readNearbyFormalNpcPositions(d,u,q,rt.formalMotionEncounterAuthority),privateAlias:async(e,a,c,g)=>'npc-'+(await hash(JSON.stringify(['fixture-domain',e,a,c,g]))).slice(0,32)});
 const events=[],publisher=createSealedObservedPublisher({prepare:(...args)=>source.prepareObservation(...args)});
 bridge=createOwnerGrantBridge({reader,directory:createSealedDirectoryProxy(env),transport:createSealedAreaTransport(env),afterConfirm:publisher,afterOpen:publisher.afterOpen,committedAuthority:committedOwnerEventAuthority});
 const hook=createFormalPostCommitPublisher({bridge:{refreshCommitted:async(req,e,event,cap)=>{const ok=await bridge.refreshCommitted(req,env,event,cap);events.push({who:event.uid,seq:event.revision,ok});return ok}}});
 rt=createFormalMotionEncounterRuntime(pop,c38,scene,{authorize:authorizeWorld63,readAuthority,onCommittedMotion:hook});
 b={rt,bridge,events};scopes.set(env,b);return b}
export default {async fetch(req,env,ctx){const u=new URL(req.url),b=runtime(env);if(u.pathname===PATH)return b.bridge.open(req,env,p=>ctx.waitUntil(p));if(u.pathname==='/api/world/world63/society/formal-encounter'){
 // Isolated fixture only: each pre-existing synthetic observer has its own
 // exact formal scope for normal hold renewal. No production route, identity
 // creation, permissions or alternate motion writer.
 const uid=await authorizeWorld63(req,env),known=['fixture-observer-a','fixture-observer-b'];
 if(known.includes(uid)){const old=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE),local={...old,approvalId:'isolated-existing-'+uid,uid,cid:'cid-'+uid.slice(8)};return b.rt.fetchFormalEncounter(req,{...env,WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify(local)},p=>ctx.waitUntil(p))}
 return b.rt.fetchFormalEncounter(req,env,p=>ctx.waitUntil(p))
}if(u.pathname==='/fixture/map'){const uid=await authorizeWorld63(req,env),q=typeof uid==='string'?await readContext(env,uid):null;return Response.json(q?{ok:true,topologyHash:q.topologyHash,topologyRevision:q.topologyRevision,epochId:q.epochId,city:q.resolveCity([7899648,8331177]),district:q.resolveDistrict([7899648,8331177]),legal:Array.from({length:88},(_,i)=>8331177+i).every(y=>legalPoint(q,[7899648,y]))}: {ok:false})}if(u.pathname==='/fixture/arm-geometry-race'){armedGeometryRace=true;return Response.json({armed:true})}if(u.pathname==='/fixture/stats')return Response.json({events:b.events});return new Response(null,{status:404})}};