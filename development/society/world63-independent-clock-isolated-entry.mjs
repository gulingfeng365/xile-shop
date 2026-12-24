// Optional signed exclusive-domain entry. Normal website clock untouched.
import {DurableObject} from 'cloudflare:workers';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority,isolatedClockDomain} from './world63-isolated-independent-clock.mjs';
import {withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
export class World63ExclusiveIsolatedMotionOwner extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);const scoped=independentIsolatedClockEnv(env),owner=new LatencyFencedExclusiveOwner(ctx,scoped);
  this.owner=owner;
  this.proof=withExclusiveIsolationProof({async fetch(req){
   const res=await owner.fetch(req);
   if(!scoped[isolatedD1ClockAuthority])return res;
   const payload=await res.json();
   // Explicitly tell authorized client that these positions use a distinct
   // independently running isolated game-time domain; not shared-clock parity.
   if(payload.ok||payload.code==='position-not-established'){
    return Response.json({...payload,clockDomain:isolatedClockDomain,
     pilotCapabilities:{walk:true,wait:false,board:false,advance:false,place:false,lake:false}},{status:res.status,headers:res.headers})
   }
   return Response.json(payload,{status:res.status,headers:res.headers})
  }},scoped)
 }
 fetch(req){return this.proof.fetch(req)}
 alarm(){return this.owner.alarm()}
}
export default {async fetch(req,env){
 try{
  if(env.WORLD63_EXCLUSIVE_ROLLOUT!=='single-pilot-isolated-v1'||env.XILE_DB||
    new URL(req.url).origin!=='https://isolated-motion.internal')return new Response('not-open',{status:404});
  const ns=env.WORLD63_EXCLUSIVE_OWNER;
  if(!ns?.idFromName||!ns?.get)return new Response('owner-unavailable',{status:503});
  return await ns.get(ns.idFromName('apricot-north-exclusive-v1')).fetch(req)
 }catch{return new Response('owner-unavailable',{status:503})}
}};
