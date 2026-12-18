import {hash} from '../development/society/worker.mjs';
import {outdoorFarmTrial} from '../site/city2d-farm-sites.js';
import {orderedSeedFixture,paidFixtureSeed,seedFixtureOrigin,seedFixtureSku,seedFixtureSchema} from './isolated-ordered-farm-seed.mjs';
import {orderedFarmBackpack,orderedFarmBackpackPath,verifiedOrderedFarmCrop} from './isolated-ordered-farm-backpack.mjs';

export const seedApplicationPath='/api/world/society/ordered-seed';
const societyPath='/api/world/society';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const sku=seedFixtureSku;

export async function enableManagedOrderedFarm(env,worker,read,{database,managed}={}){
 if(env?.SOCIETY!=='sandbox'||database!==':memory:'||managed!==true||typeof env.db?.location!=='function'||env.db.location()!==null)
  throw Error('Ordered farm requires a managed memory-only preview');
 const sql=env.db;
 for(const name of ['federal-assembly','nutrition','youdan-credit','youdan-debit-checkout'])
  sql.exec(read('database/migrations/'+name+'.sql'));
 sql.exec(seedFixtureSchema);
 Object.assign(env,{SOCIETY_FARM:'isolated',SEED_ORDER_FIXTURE:'memory-v1',XILE_DB:{
  prepare(statement){
   const stmt=sql.prepare(statement),q=args=>({bind:(...more)=>q(more),
    first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)});
   return q([])
  },
  batch(stmts){
   sql.exec('BEGIN IMMEDIATE');
   try{
    const out=stmts.map(s=>({...s.all(),meta:{changes:sql.prepare('SELECT changes() n').get().n}}));
    sql.exec('COMMIT');return out
   }catch(e){sql.exec('ROLLBACK');throw e}
  }
 }});
 // Use the existing checkout itself; the fixture-only SKU is appended to a
 // runtime copy and never enters the ordinary website catalogue or checkout.
 const checkoutCode=read('site/_worker.js')+'\nCATALOG.push('+JSON.stringify(sku)+');\nexport {onRequestPost5 as checkout};\n//# sourceURL=managed-ordered-seed-checkout.mjs';
 const {checkout}=await import('data:text/javascript;base64,'+Buffer.from(checkoutCode).toString('base64'));
 const send=orderedSeedFixture(env,worker),bag=orderedFarmBackpack(env,worker);
 async function session(req){
  const token=req.headers.get('cookie')?.split(/; */).find(s=>s.startsWith('trial_id='))?.slice(9);
  const actor=token&&(await env.XILE_DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .bind(await hash(token),new Date().toISOString()).first())?.user_id;
  return actor?{actor,token}:null
 }
 function internal(req,path,token,body){
  const headers=new Headers(req.headers);
  headers.set('origin',seedFixtureOrigin);
  if(token)headers.set('cookie','trial_id='+token+'; __Host-xile_session='+token);
  return new Request(seedFixtureOrigin+path,{method:req.method,headers,signal:req.signal,
   ...(body!==undefined?{body:JSON.stringify(body)}:{})})
 }
 return {
  // A test-only starting wallet belongs to the new guest, not to any
  // imported or existing account. Used only by the explicit preview main.
  seedNewGuest(actor){sql.prepare('UPDATE users SET balance=120 WHERE id=? AND balance=0').run(actor)},
  async fetch(req){
   const url=new URL(req.url);
   if(![societyPath,societyPath+'/presence',seedApplicationPath,orderedFarmBackpackPath].includes(url.pathname))return json({},404);
   if(!['GET','POST'].includes(req.method))return json({},405);
   if(req.method==='POST'&&(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json'))return json({},403);
   let args;
   if(req.method==='POST'){
    const raw=await req.text();if(raw.length>800)return json({},413);
    try{args=JSON.parse(raw)}catch{return json({},400)}
   }
   if(url.pathname===societyPath&&args?.type==='farmTrial')
    return json({error:'请从隔离背包使用有真实收据的种子或收获。'},409);
   const identity=await session(req);if(!identity)return json({},401);
   const {actor,token}=identity;
   if(url.pathname===orderedFarmBackpackPath)
    return bag(internal(req,orderedFarmBackpackPath,token,args));
   if(url.pathname!==seedApplicationPath){
    const response=url.search?await worker.fetch(internal(req,url.pathname+url.search,token,args),env):await send(internal(req,url.pathname,token,args));
    if(url.pathname!==societyPath+'/presence'||!response.ok)return response;
    const body=await response.json(),crop=body.farmCrop;
    if(!crop)return response.status===204?new Response(null,{status:204}):json(body,response.status);
    const complete=crop.site===outdoorFarmTrial.id&&Number.isSafeInteger(crop.worldMs)&&crop.worldMs>=crop.plot?.startedAt&&
     typeof crop.paused==='boolean'&&await verifiedOrderedFarmCrop(env.XILE_DB,actor,crop.plot);
    return json({...body,farmCrop:complete?{...crop,source:'managed-paid-sow'}:null},response.status);
   }
   if(url.search)return json({},400);
   if(req.method==='GET')return json({price:sku.price,order:await paidFixtureSeed(env.XILE_DB,actor)});
   if(args?.op==='buy'){
    // The true checkout determines ownership. One clicked purchase carries
    // its own idempotency ID, server-selected SKU/price and single units only.
    if(typeof args.request!=='string'||!/^[-a-f0-9]{36}$/i.test(args.request))return json({},400);
    const result=await checkout({request:internal(req,'/api/checkout',token,{
     payment:'wallet',zone:'residential',requestId:args.request,shownTotal:sku.price,
     items:[{id:sku.id,quantity:1}]}),env});
    return json({accepted:result.ok},result.status)
   }
   if(args?.op==='sow'){
    if(typeof args.order!=='string'||typeof args.request!=='string')return json({},400);
    const result=await send(internal(req,societyPath,token,{
     type:'farmTrial',op:'sow',site:outdoorFarmTrial.id,order:args.order,request:args.request}));
    return json({accepted:result.ok},result.status)
   }
   return json({},400)
  }
 };
}
