// One exact approved isolated test world, no public route and no pose inputs.
// A private self Service Binding may execute each physical D1 tick near its
// primary database, while the existing DO retains control/sequence ownership.
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {shore} from './world63-isolated-shore-scene.mjs';
const url='https://isolated-lake-writer.internal/v1/tick';
const enc=new TextEncoder(),payload=s=>enc.encode('xile-placed-lake-writer-v1\n'+s),dec=new TextDecoder('utf-8',{fatal:true});
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const directions=new Set(['north','south','east','west','hold']);
const fail=code=>({ok:false,code});
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const fields=['op','domain','runId','session','sequence','direction','at','help','issuedMs'];
export const placedLakeEnabled=env=>env?.WORLD63_ISOLATED_LAKE_WRITER==='placed-d1-v1'&&
 env.WORLD63_EXCLUSIVE_ROLLOUT==='single-pilot-isolated-v1'&&
 env.WORLD63_ISOLATED_SCENE_DOMAIN===shore.domain&&
 env.WORLD63_ISOLATED_LAKE_ROLLOUT==='independent-d1-lake-v1'&&!env.XILE_DB&&
 !!env.WORLD63_PRIVATE_SIM_DB?.prepare&&!!env.WORLD63_ISOLATED_SCENE_DB?.prepare;
const valid=(b,now)=>b&&Object.keys(b).length===fields.length&&fields.every(k=>Object.hasOwn(b,k))&&
 ['prime','tick'].includes(b.op)&&b.domain===shore.domain&&id(b.runId)&&hex(b.session)&&nat(b.sequence)&&directions.has(b.direction)&&
 nat(b.at)&&typeof b.help==='boolean'&&nat(b.issuedMs)&&Math.abs(now-b.issuedMs)<=10000;
async function key(env){
 const k=env.WORLD63_ISOLATED_SCOPE_KEY;
 return typeof k==='string'&&k.length>=32&&k.length<=1024?
  crypto.subtle.importKey('raw',enc.encode(k),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']):null
}
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
async function text(req){
 const reader=req.body?.getReader();if(!reader)return null;
 let size=0,s='';
 for(;;){const {done,value}=await reader.read();if(done)break;
  if((size+=value.byteLength)>1024){await reader.cancel();return null}
  s+=dec.decode(value,{stream:true});
 }
 return s+dec.decode()
}
export const placedLakeRequest=req=>new URL(req.url).origin==='https://isolated-lake-writer.internal';
export async function sendPlacedLakeTick(env,run,op='tick'){
 if(!placedLakeEnabled(env)||!env.WORLD63_LAKE_WRITER_SELF?.fetch)return fail('placed-writer-unavailable');
 try{
  const b={op,domain:shore.domain,runId:run.runId,session:run.session,sequence:run.sequence,
   direction:run.input.direction,at:run.input.at,help:!!run.help,issuedMs:Date.now()};
  if(!valid(b,Date.now()))return fail('placed-writer-intent');
  const body=JSON.stringify(b),k=await key(env);if(!k)return fail('placed-writer-key');
  const mac=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,payload(body))),n=>n.toString(16).padStart(2,'0')).join('');
  const start=performance.now();
  const res=await env.WORLD63_LAKE_WRITER_SELF.fetch(new Request(url,{method:'POST',headers:{
   'Content-Type':'application/json','X-Xile-Internal-Mac':mac},body}));
  if(!res.ok)return fail('placed-writer-rejected');
  const v=await res.json(),r=v?.result;
  if(!r||typeof r.ok!=='boolean'||r.ok&&(op==='prime'?(r.primed!==true||r.sequence!==run.sequence):!r.skip&&(r.sequence!==run.sequence+1||!nat(r.x)||!nat(r.y)))||
    !r.ok&&typeof r.code!=='string')return fail('placed-writer-response');
  return {result:r,diagnostic:v.diagnostic??null,timing:v.timing?{...v.timing,serviceRoundTripMs:Math.round(performance.now()-start)}:null}
 }catch{return fail('placed-writer-transport')}
}
// Every request authenticates the exact server-authored body. Only the
// provided private execution callback can mutate, after checking the same
// D1 identity, session, cursor, world, sample and final atomic CAS.
export async function acceptPlacedLakeTick(req,env,execute,now=Date.now()){
 try{
  if(!placedLakeEnabled(env)||req.url!==url||req.method!=='POST'||req.headers.has('cookie')||
    req.headers.get('content-type')!=='application/json'||typeof execute!=='function')return reply(fail('not-open'),404);
  const mac=req.headers.get('X-Xile-Internal-Mac'),k=await key(env),body=await text(req);
  if(!hex(mac)||!k||!body||!await crypto.subtle.verify('HMAC',k,bytes(mac),payload(body)))
   return reply(fail('placed-writer-signature'),403);
  const b=JSON.parse(body);if(!valid(b,now))return reply(fail('placed-writer-intent'),400);
  return reply(await execute(b))
 }catch{return reply(fail('placed-writer-unavailable'),503)}
}

// One stateless placed isolate may retain only pure server-owned snapshots.
// Recreate request-bound database/clock objects on every invocation; never
// transfer a prior request's I/O capability or accept client coordinates.
export function createPlacedLakeExecutor(createOwner){
 let cache=null,busy=false;
 return async(b,env,ctx)=>{
  if(busy)return {result:fail('placed-writer-busy')};
  busy=true;
  try{
   const scoped=independentIsolatedClockEnv({...env,WORLD63_ISOLATED_LAKE_WRITER:undefined});
   const owner=createOwner(ctx,scoped),run={runId:b.runId,session:b.session,sequence:b.sequence,
    input:{direction:b.direction,at:b.at},help:b.help};
   if(b.op==='prime'){
    // Survey/cache expensive pure geometry before the DO samples a new
    // steering command clock. This request performs no physical write.
    const q=await owner.prepareLake(b.session);
    if(!q||q.from.seq!==b.sequence)return {result:fail('placed-writer-prime-conflict')};
    const {db,...pure}=q;cache={runId:b.runId,session:b.session,q:pure};
    return {result:{ok:true,primed:true,sequence:b.sequence}}
   }
   // A cold/evicted isolate fails closed. Never spend the user's live
   // steering window compiling a map or silently trusting HTTP positions.
   if(cache?.runId!==b.runId||cache.session!==b.session||cache.q.from.seq!==b.sequence)
    return {result:fail('placed-writer-cold')};
   run.committed={...cache.q,db:scoped.WORLD63_PRIVATE_SIM_DB};
   owner.lakeRun=run;
   const result=await owner.localLakeTick(run);
   if(result.ok&&!result.skip&&run.committed?.from.seq===result.sequence){
    const {db,...q}=run.committed;cache={runId:b.runId,session:b.session,q}
   }else if(!result.ok&&owner.lakeDiagnostic?.postFailureStateMatches!==true)cache=null;
   return {result,diagnostic:owner.lakeDiagnostic,timing:owner.lakeTiming};
  }finally{busy=false}
 }
}
