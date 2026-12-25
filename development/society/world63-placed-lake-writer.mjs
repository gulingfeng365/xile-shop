// One exact approved isolated test world, no public route and no pose inputs.
// A private self Service Binding may execute each physical D1 tick near its
// primary database, while the existing DO retains control/sequence ownership.
import {independentIsolatedClockEnv} from './world63-isolated-independent-clock.mjs';
import {lakeFooting} from '../../site/city2d-geometry.js';
import {shore} from './world63-isolated-shore-scene.mjs';
const url='https://isolated-lake-writer.internal/v1/tick';
const enc=new TextEncoder(),payload=s=>enc.encode('xile-placed-lake-writer-v1\n'+s),dec=new TextDecoder('utf-8',{fatal:true});
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const id=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const directions=new Set(['north','south','east','west','hold']);
const fail=code=>({ok:false,code});
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const fields=['domain','runId','session','sequence','direction','at','fresh','help','issuedMs'];
export const placedLakeEnabled=env=>env?.WORLD63_ISOLATED_LAKE_WRITER==='placed-d1-v1'&&
 env.WORLD63_EXCLUSIVE_ROLLOUT==='single-pilot-isolated-v1'&&
 env.WORLD63_ISOLATED_SCENE_DOMAIN===shore.domain&&
 env.WORLD63_ISOLATED_LAKE_ROLLOUT==='independent-d1-lake-v1'&&!env.XILE_DB&&
 !!env.WORLD63_PRIVATE_SIM_DB?.prepare&&!!env.WORLD63_ISOLATED_SCENE_DB?.prepare;
const valid=(b,now)=>b&&Object.keys(b).length===fields.length&&fields.every(k=>Object.hasOwn(b,k))&&
 b.domain===shore.domain&&id(b.runId)&&hex(b.session)&&nat(b.sequence)&&directions.has(b.direction)&&
 nat(b.at)&&typeof b.fresh==='boolean'&&typeof b.help==='boolean'&&nat(b.issuedMs)&&Math.abs(now-b.issuedMs)<=10000;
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
export async function sendPlacedLakeTick(env,run){
 if(!placedLakeEnabled(env)||!env.WORLD63_LAKE_WRITER_SELF?.fetch)return fail('placed-writer-unavailable');
 try{
  const b={domain:shore.domain,runId:run.runId,session:run.session,sequence:run.sequence,
   direction:run.input.direction,at:run.input.at,fresh:run.input.fresh===true,help:!!run.help,issuedMs:Date.now()};
  if(!valid(b,Date.now()))return fail('placed-writer-intent');
  const body=JSON.stringify(b),k=await key(env);if(!k)return fail('placed-writer-key');
  const mac=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,payload(body))),n=>n.toString(16).padStart(2,'0')).join('');
  const start=performance.now();
  const res=await env.WORLD63_LAKE_WRITER_SELF.fetch(new Request(url,{method:'POST',headers:{
   'Content-Type':'application/json','X-Xile-Internal-Mac':mac},body}));
  if(!res.ok)return fail('placed-writer-rejected');
  const v=await res.json(),r=v?.result;
  if(!r||typeof r.ok!=='boolean'||r.ok&&!r.skip&&(!nat(r.steps)||r.steps<1||r.steps>6||
    r.sequence!==run.sequence+r.steps||!nat(r.x)||!nat(r.y))||!r.ok&&typeof r.code!=='string'||
    v.acceptedAt!==undefined&&(!nat(v.acceptedAt)||v.acceptedAt<run.input.at))return fail('placed-writer-response');
  return {result:r,acceptedAt:v.acceptedAt,diagnostic:v.diagnostic??null,timing:v.timing?{...v.timing,serviceRoundTripMs:Math.round(performance.now()-start)}:null}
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

// A Worker isolate can vanish between fetch calls. Do not depend on an
// in-memory prime or external cache. One authenticated invocation does a
// bounded series of actual ticks with fresh D1 samples, exact state CAS,
// request-local map evidence and request-local clock capabilities.
const wait=ms=>new Promise(done=>setTimeout(done,ms));
export function createPlacedLakeExecutor(createOwner){
 return async(b,env,ctx)=>{
  const scoped=independentIsolatedClockEnv({...env,WORLD63_ISOLATED_LAKE_WRITER:undefined});
  const owner=createOwner(ctx,scoped),run={runId:b.runId,session:b.session,sequence:b.sequence,
   input:{direction:b.direction,at:b.at},help:b.help};
  const q=await owner.prepareLake(b.session);
  if(!q||q.from.seq!==b.sequence)return {result:fail('placed-writer-state-conflict')};
  // Only an explicitly newly accepted client control may start at the
  // genuine post-survey D1 clock. Subsequent windows retain that timestamp.
  // There is no movement across cold setup; the first >250ms gap rebinds.
  if(Date.now()-b.issuedMs>10000)return {result:fail('placed-writer-command-expired')};
  // Always initialize/check the actual clock before starting the bounded
  // frame window, including a nonfresh hold/rescue. A cold anchor lookup
  // is not an elapsed physical frame and must not consume the window.
  const resp=await scoped.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
  const c=resp.ok?await resp.json():null;
  if(!c||!nat(c.motionMs)||c.motionMs<b.at||c.revision!==q.from.revision||c.worldMs<q.from.world_ms)
   return {result:fail('placed-writer-control-clock')};
  if(Date.now()-b.issuedMs>10000)return {result:fail('placed-writer-command-expired')};
  if(b.fresh)run.input.at=c.motionMs;
  run.committed=q;owner.lakeRun=run;
  let steps=0,last=null,terminal=null,nextStart=performance.now(),wet=!!lakeFooting(q.g.world.at(q.from.x,q.from.y),q.from.x,q.from.y);
  const deadline=nextStart+1300;
  for(let n=0;n<6&&performance.now()<deadline;n++){
   await wait(Math.max(0,nextStart-performance.now()));nextStart=performance.now()+130;
   const r=await owner.localLakeTick(run);
   if(!r.ok){terminal=r.code;break}
   if(r.skip)continue;
   steps++;last=r;run.sequence=r.sequence;
   if(r.assist==='returning')run.help=true;
   if(r.assist==='ashore'||r.zone==='dry'&&wet)break;
   if(r.zone!=='dry')wet=true;
  }
  const result=last?{...last,steps,...(terminal?{windowError:terminal}:{})}:
   terminal?fail(terminal):{ok:true,skip:true};
  return {result,acceptedAt:run.input.at,diagnostic:owner.lakeDiagnostic,timing:owner.lakeTiming};
 }
}
