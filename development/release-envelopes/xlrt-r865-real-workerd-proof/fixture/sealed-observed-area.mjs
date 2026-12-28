// Separate private HMAC domain for XL-RT positive-only observations. No new
// public route. Both reserve and publish use the existing Area binding.
import {createSealedAreaClass} from './sealed-bindings.mjs';
import {createObservedAreaFanout} from './formal-observed-area.mjs';
import {regionKey,validGrant} from './access.mjs';
const mode='owner-reviewed-area-positive-qa-v1',hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const enc=new TextEncoder(),bound=(ns,key)=>ns.get(ns.idFromName(key));
const N=Number.isSafeInteger,id=v=>typeof v==='string'&&v.length>0&&v.length<=220;
const secretReady=s=>typeof s==='string'&&enc.encode(s).length>=32&&enc.encode(s).length<=512;
const status=n=>new Response(null,{status:n,headers:{'Cache-Control':'private, no-store'}});
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]);
const grantKeys=['world','epoch','owner','alias','life','handle','room','version','x','y','expires','active','allowed','vehicle','canRide'];
const grant=p=>p&&Object.getPrototypeOf(p)===Object.prototype&&Object.keys(p).every(k=>grantKeys.includes(k))?Object.fromEntries(grantKeys.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]])):null;
const enabled=e=>e?.WORLD63_REALTIME_AREA_OBSERVED===mode&&e?.WORLD63_REALTIME_ACTIVE==='owner-approved-realtime-v1'&&e?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e?.SOCIETY==='enabled'&&secretReady(e?.XLRT_GRANT_SECRET);
const bytes=(o,k,at,p)=>enc.encode(JSON.stringify(['xlrt-private-observed-area-v1',o,k,at,p]));
async function sign(secret,o,k,at,p){
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes(o,k,at,p)))].map(n=>n.toString(16).padStart(2,'0')).join('')
}
async function verify(secret,o,k,at,p,s,wall){
 if(!secretReady(secret)||!id(k)||!N(at)||at>wall()||wall()-at>750||!hex(s))return false;
 try{const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 return await crypto.subtle.verify('HMAC',key,Uint8Array.from(s.match(/../g),x=>parseInt(x,16)),bytes(o,k,at,p))}catch{return false}
}
async function body(request){
 const stream=request.body?.getReader();if(!stream)return null;
 let n=0,parts=[];for(;;){const {done,value}=await stream.read();if(done)break;n+=value.byteLength;if(n>16384){void stream.cancel();return null}parts.push(value)}
 const all=new Uint8Array(n);let i=0;for(const p of parts){all.set(p,i);i+=p.byteLength}
 try{return JSON.parse(new TextDecoder().decode(all))}catch{return null}
}
export function createSealedObservedAreaClass({bounds,wall=Date.now,create,onTick,period=1000}){
 const fanouts=new WeakMap();
 const Off=createSealedAreaClass({bounds,wall,create,onTick,period});
 const On=createSealedAreaClass({bounds,wall,create,onTick:r=>{onTick?.(r);fanouts.get(r)?.pump()},period:200});
 return class ObservedArea{
  constructor(ctx,env){this.ctx=ctx;this.env=env;this.on=enabled(env);this.base=new (this.on?On:Off)(ctx,env)}
  async fetch(request){
   const u=new URL(request.url),op=u.pathname.slice(1);
   if(!['observed-reserve','observed-publish'].includes(op))return this.base.fetch(request);
   if(!this.on||!enabled(this.env)||u.origin!=='https://scope.invalid'||u.search||u.hash||request.method!=='POST'||request.headers.get('Content-Type')!=='application/json')return status(403);
   const key=request.headers.get('X-RT-Key'),at=request.headers.get('X-RT-At'),sig=request.headers.get('X-RT-Seal'),area=this.base.inner?.area,ns=this.env.XLRT_AREAS;
   if(!area||!id(key)||area.key!==key||!ns?.idFromName||ns.idFromName(key).toString()!==this.ctx.id.toString()||!/^\d{1,16}$/.test(at??''))return status(403);
   const p=await body(request),g=grant(p?.grant);
   if(!p||!g||!validGrant(g,bounds,wall())||regionKey(g,bounds)!==key||!await verify(this.env.XLRT_GRANT_SECRET,op,key,Number(at),p,sig,wall))return status(403);
   let fan=fanouts.get(area);if(!fan){fan=createObservedAreaFanout({region:area,bounds,current:x=>this.base.authority.current(x),wall});fanouts.set(area,fan)}
   if(op==='observed-reserve'){
    if(Object.keys(p).length!==1)return status(400);
    const r=fan.reserve(g);return r?Response.json(r,{headers:{'Cache-Control':'private, no-store'}}):status(409)
   }
   if(Object.keys(p).length!==3||typeof p.token!=='string')return status(400);
   return status(fan.publish({grant:g,token:p.token,snapshot:p.snapshot})?204:409)
  }
 }
}
export function createSealedObservedPublisher({wall=Date.now,prepare}={}){
 if(typeof prepare!=='function')throw Error('original source preparation required');
 async function attempt(request,env,proof,lease){
  if(!enabled(env)||!env.XLRT_AREAS?.get||!env.XLRT_AREAS?.idFromName||!lease||!grant(lease.grant)||!id(lease.key))return false;
  const g=grant(lease.grant),key=lease.key;
  if(!same(proof,g,['world','epoch','alias','life','version','x','y','room','expires','active','allowed','vehicle']))return false;
  async function call(op,p){const at=wall(),signature=await sign(env.XLRT_GRANT_SECRET,op,key,at,p);return bound(env.XLRT_AREAS,key).fetch('https://scope.invalid/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-RT-Key':key,'X-RT-At':String(at),'X-RT-Seal':signature},body:JSON.stringify(p)})}
  try{
   // Reservation is awarded before expensive D1/context reads. All viewers
   // share one source window in this region even across different Workers.
   const reserve=await call('observed-reserve',{grant:g});if(reserve.status!==200)return reserve.status===409?'waiting':false;
   const r=await reserve.json();if(!id(r?.token)||!N(r.until)||r.until<=wall())return false;
   const snapshot=await prepare(request,env,proof);
   if(!snapshot||r.until<=wall())return false;
   const result=await call('observed-publish',{grant:g,token:r.token,snapshot});return result.status===204
  }catch{return false}
 }
 async function publish(request,env,proof,lease){return await attempt(request,env,proof,lease)===true}
 // Bounded private handshake readiness checks only. The expensive original
 // source runs at most once; do not retry an awarded reservation or failure.
 publish.afterOpen=async(request,env,proof,lease)=>{for(const ms of [30,65,120,200]){await new Promise(r=>setTimeout(r,ms));if(!lease?.grant||lease.grant.expires<=wall())return false;const r=await attempt(request,env,proof,lease);if(r!=='waiting')return r===true}return false};
 return publish
}
