// Optional signed exclusive-domain entry. Normal website clock untouched.
import {DurableObject} from 'cloudflare:workers';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {withIndependentWait} from './world63-independent-wait-owner.mjs';
import {withIndependentBoard} from './world63-independent-board-owner.mjs';
import {withIndependentArrival} from './world63-independent-arrival-owner.mjs';
import {withIndependentAutoBoard} from './world63-independent-autoboard-owner.mjs';
import {withIndependentAutoArrival} from './world63-independent-autoarrival-owner.mjs';
import {IndependentLakeOwner,withIndependentLake} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority,isolatedClockDomain} from './world63-isolated-independent-clock.mjs';
import {withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
import {independentOwnerDispatch} from './world63-independent-dispatch.mjs';
import {continuousIsolatedWalkDispatch} from './world63-isolated-continuous-walk.mjs';
import {acceptPlacedLakeTick,placedLakeRequest,createPlacedLakeExecutor} from './world63-placed-lake-writer.mjs';
import {withShoreProvenance,isolatedOwnerName,scheduledShoreGateFailure,shore} from './world63-isolated-shore-scene.mjs';
import {isolatedOwnerStub,dispatchScheduledShore,acceptScheduledShoreRPC,dispatchOperatorShore,acceptOperatorShoreRPC} from './world63-isolated-shore-rpc.mjs';
import {shoreOperatorInnerPath} from './world63-isolated-shore-operator.mjs';
const Owner=withIndependentLake(withIndependentAutoArrival(withIndependentArrival(withIndependentAutoBoard(withIndependentBoard(withIndependentWait(LatencyFencedExclusiveOwner))))));
export class World63ExclusiveIsolatedMotionOwner extends DurableObject{
 #raw;
 #context;
 constructor(ctx,env){
  super(ctx,env);this.#raw=env;this.#context=ctx;const scoped=independentIsolatedClockEnv(env),owner=new Owner(ctx,scoped);
  this.owner=owner;
  const dispatch=scoped[isolatedD1ClockAuthority]?
   (scoped.WORLD63_ISOLATED_CONTINUOUS_WALK==='bounded-writer-walk-v1'?continuousIsolatedWalkDispatch(owner):independentOwnerDispatch(owner)):owner;
  this.dispatch=dispatch;
  const gate=withShoreProvenance(dispatch,scoped);
  this.proof=withExclusiveIsolationProof({async fetch(req){
   const res=await gate.fetch(req);
   if(!scoped[isolatedD1ClockAuthority])return res;
   const payload=await res.json();
   // Explicitly tell authorized client that these positions use a distinct
   // independently running isolated game-time domain; not shared-clock parity.
   if(payload.ok||payload.code==='position-not-established'){
    return Response.json({...payload,clockDomain:isolatedClockDomain,
     pilotCapabilities:{walk:true,continuousWalk:scoped.WORLD63_ISOLATED_CONTINUOUS_WALK==='bounded-writer-walk-v1',wait:scoped.WORLD63_ISOLATED_WAIT_ROLLOUT==='independent-d1-wait-v1',board:scoped.WORLD63_ISOLATED_BOARD_ROLLOUT==='independent-d1-board-v1',advance:scoped.WORLD63_ISOLATED_ARRIVAL_ROLLOUT==='independent-d1-arrival-v1',place:false,lake:scoped.WORLD63_ISOLATED_LAKE_ROLLOUT==='independent-d1-lake-v1'}},{status:res.status,headers:res.headers})
   }
   return Response.json(payload,{status:res.status,headers:res.headers})
  }},scoped)
 }
 // Native binding RPC only; fetch never dispatches to this method.
 startOperatorShoreOnce(event,mac){return acceptOperatorShoreRPC(event,mac,this.#context,this.#raw)}
 startApprovedShoreOnce(event,mac){return acceptScheduledShoreRPC(event,mac,this.#context,this.#raw)}
 fetch(req){return this.proof.fetch(req)}
 alarm(){return this.dispatch.alarm?this.dispatch.alarm():this.owner.alarm()}
}
const placedTick=createPlacedLakeExecutor((ctx,scoped)=>new IndependentLakeOwner(ctx,scoped));
export default {async scheduled(event,env){
  if(env.WORLD63_ISOLATED_SHORE_ACTIVATE==='operator-single-use-v1')throw Error('shore-scheduled-disabled-during-operator-activation');
  // Unarmed deployments remain inert, but an explicitly armed isolated
  // event that fails the gate must appear as a failure in runtime metrics.
  const armed=env.WORLD63_ISOLATED_SCENE_DOMAIN===shore.domain&&env.WORLD63_ISOLATED_SHORE_ONCE==='owner-approved-shore-v1';
  if(armed){
   const refusal=scheduledShoreGateFailure(event,env);
   if(refusal)throw Error('shore-scheduled-gate:'+refusal)
  }
  const result=await dispatchScheduledShore(event,env);
  if(!result.ok&&(result.code!=='disabled-or-not-scheduled'||armed))throw Error(result.code)
 },async fetch(req,env,ctx){
 try{
  if(placedLakeRequest(req))return acceptPlacedLakeTick(req,env,b=>placedTick(b,env,ctx));
  if(env.WORLD63_EXCLUSIVE_ROLLOUT!=='single-pilot-isolated-v1'||env.XILE_DB||
    new URL(req.url).origin!=='https://isolated-motion.internal')return new Response('not-open',{status:404});
  if(new URL(req.url).pathname===shoreOperatorInnerPath)return await dispatchOperatorShore(req,env);
  if(!isolatedOwnerName(env))return new Response('not-open',{status:404});
  const stub=isolatedOwnerStub(env);if(!stub)return new Response('owner-unavailable',{status:503});
  return await stub.fetch(req)
 }catch{return new Response('owner-unavailable',{status:503})}
}};
