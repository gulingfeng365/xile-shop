// Optional successor to the scoped isolated binding only. No ordinary
// production entry or default rollout imports this module.
import {DurableObject} from 'cloudflare:workers';
import {LatencyFencedExclusiveOwner} from './world63-exclusive-latency-step.mjs';
import {withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
export class World63ExclusiveIsolatedMotionOwner extends DurableObject{
 constructor(ctx,env){super(ctx,env);this.controller=new LatencyFencedExclusiveOwner(ctx,env);this.proof=withExclusiveIsolationProof(this.controller,env)}
 fetch(req){return this.proof.fetch(req)}
 alarm(){return this.controller.alarm()}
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
