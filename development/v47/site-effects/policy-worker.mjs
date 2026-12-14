import {WorkerEntrypoint} from 'cloudflare:workers';
import {makeD1PolicyStore,makePolicyExecutor} from './policy-executor.mjs';

const HOST='xn--fjqs1p.shop';
const PATH='/game-law/transit-policy.json';
const PRICE_BASIS_SQL="SELECT COUNT(*) AS amount FROM xile_transit_fare_tariff_v1 f CROSS JOIN xile_world_now w WHERE f.scope='xile-local' AND f.effective_ms<=w.world_ms AND w.world_ms<f.ends_ms";
const HEADER={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const response=(req,value,status=200,extra={})=>new Response(req.method==='HEAD'?null:JSON.stringify(value),{status,headers:{...HEADER,...extra}});

export async function handlePublicPolicy(req,env){
 const url=new URL(req.url);
 if(url.hostname!==HOST||url.pathname!==PATH)return response(req,{error:'not_found'},404);
 if(req.method!=='GET'&&req.method!=='HEAD')return response(req,{error:'method_not_allowed'},405,{Allow:'GET, HEAD'});
 try{
  const world=env.WORLD_DB, store=makeD1PolicyStore(world);
  const [effects,basis]=await Promise.all([store.status('xile-local'),world.prepare(PRICE_BASIS_SQL).first()]);
  const active=effects.find(e=>e.phase==='active')??null;
  return response(req,{kind:'xile.transit.public-policy/1',scope:'xile-local',
   status:active?'active':effects.some(e=>e.phase==='scheduled')?'scheduled':'no_effective_policy',
   active,scheduled:effects.filter(e=>e.phase==='scheduled'),
   fare:{approvedPriceBasis:Number(basis?.amount)===1,paidCheckoutAvailable:false},
   governmentIngestionAvailable:Boolean(env.POLICY_PRODUCER_PINS)});
 }catch{return response(req,{error:'policy_store_unavailable'},503);}
}
export default {fetch:handlePublicPolicy};

// RPC is available only to Workers explicitly bound to this entrypoint.
// There is no HTTP route for credential setup, submissions, signing or law adoption.
export class PolicyIngest extends WorkerEntrypoint {
 async execute(bundle){
  if(!this.env.POLICY_PRODUCER_PINS)throw Error('TRUSTED_PRODUCERS_NOT_CONFIGURED');
  const world=this.env.WORLD_DB;
  return makePolicyExecutor({
   pins:JSON.parse(this.env.POLICY_PRODUCER_PINS),
   store:makeD1PolicyStore(world),
   readWorldTime:async()=>Number((await world.prepare('SELECT world_ms FROM xile_world_now').first())?.world_ms)
  }).execute(bundle);
 }
}
