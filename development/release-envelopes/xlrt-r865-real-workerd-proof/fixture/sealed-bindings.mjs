// Default-off private binding adapter. No public route and no binding or
// secret installation. Each Area accepts only a short HMAC-sealed message
// from the authenticated owner bridge; verify before touching Region state.
import {areaClass} from './worker.mjs';
import {ownerLeaseDirectory} from './owner-bridge.mjs';
import {regionKey,validGrant} from './access.mjs';
import {label,positive} from './protocol.mjs';
const asciiKey=k=>typeof k==='string'&&k.length>0&&k.length<=220;
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const maxAge=2000;
const headers={'Cache-Control':'private, no-store'};
const refuse=n=>new Response(null,{status:n,headers});
const fields=['world','epoch','owner','alias','life','handle','expires','version','x','y','room','active','allowed','vehicle','canRide'];
const bytes=s=>new TextEncoder().encode(s);
const secretReady=s=>typeof s==='string'&&bytes(s).length>=32&&bytes(s).length<=512;
const grant=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>fields.includes(k))?Object.fromEntries(fields.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]])):null;
const sameGrant=(a,b)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const sameLease=(a,b)=>!!a&&!!b&&['world','epoch','owner','alias','life','handle','room','vehicle'].every(k=>a[k]===b[k]);
const wire=(domain,op,key,at,p)=>JSON.stringify(['xlrt-private-owner-binding-v1',domain,op,key,at,p]);
const signHex=async(secret,data)=>{
 const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes(data)))].map(n=>n.toString(16).padStart(2,'0')).join('');
};
async function seal(secret,domain,op,key,at,p){
 if(!secretReady(secret)||!asciiKey(key)||!natural(at))throw Error('private seal unavailable');
 return signHex(secret,wire(domain,op,key,at,p));
}
async function verify(secret,domain,op,key,at,p,signature,wall){
 try{
  if(!secretReady(secret)||!asciiKey(key)||!natural(at)||!hex(signature)||at>wall()||wall()-at>maxAge)return false;
  const k=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('HMAC',k,Uint8Array.from(signature.match(/../g),b=>parseInt(b,16)),bytes(wire(domain,op,key,at,p)));
 }catch{return false}
}
const bind=(ns,key)=>ns.get(ns.idFromName(key));
const own=(ctx,ns,key)=>asciiKey(key)&&ns?.idFromName(key).toString()===ctx.id.toString();
function signedHeaders(key,at,signature){return {'X-RT-Key':key,'X-RT-At':String(at),'X-RT-Seal':signature}}
async function trustedRequest(request,secret,domain,op,key,p,wall){
 const at=request.headers.get('X-RT-At'),signature=request.headers.get('X-RT-Seal');
 if(!/^[0-9]{1,16}$/.test(at??'')||request.headers.get('X-RT-Key')!==key)return false;
 return verify(secret,domain,op,key,Number(at),p,signature,wall)
}
export function createSealedAreaTransport(env,{wall=Date.now}={}){
 const ns=env?.XLRT_AREAS,secret=env?.XLRT_GRANT_SECRET;
 if(!ns?.get||!ns?.idFromName||!secretReady(secret))throw Error('private Area binding unavailable');
 async function send(op,key,p){
  const at=wall(),sig=await seal(secret,'area',op,key,at,p),h=signedHeaders(key,at,sig);
  if(op==='open')return bind(ns,key).fetch('https://scope.invalid/open',{headers:{...h,Upgrade:'websocket','X-RT-Grant':JSON.stringify(p)}});
  return bind(ns,key).fetch('https://scope.invalid/'+op,{method:'POST',headers:{...h,'Content-Type':op==='confirm'?'application/json':'text/plain'},body:op==='confirm'?JSON.stringify(p):p});
 }
 return {open:(key,p)=>send('open',key,grant(p)),confirm:(key,p)=>send('confirm',key,grant(p)),revoke:(key,handle)=>send('revoke',key,handle),transferClose:(key,handle)=>send('transfer-close',key,handle)}
}
// In-memory display authority only: per-Area connection is never durable and
// must start again through the private owner after a restart. All records
// expire rapidly, owner watermark and closed handles never grow unbounded.
export function areaDisplayAuthority({wall=Date.now,maximum=3000}={}){
 const active=new Map(),pending=new Map(),watermarks=new Map(),retired=new Map();
 function prune(){
  const now=wall();
  for(const [k,p] of active)if(p.expires<=now)active.delete(k);
  for(const [k,p] of pending)if(p.expires<=now)pending.delete(k);
  for(const [k,v] of retired)if(v<=now)retired.delete(k);
  for(const [k,v] of watermarks)if(v.until<=now)watermarks.delete(k)
 }
 function begin(op,p){
  prune();if(!p||p.expires<=wall()||p.expires>wall()+maxAge||pending.has(p.alias)||retired.has(p.handle))return false;
  const old=active.get(p.alias),mark=watermarks.get(p.alias);
  if(op==='open'){
   if(old||mark&&p.owner<=mark.owner||active.size+pending.size>=maximum||watermarks.size>=maximum&&!mark)return false;
  }else if(op==='confirm'){
   if(!sameLease(old,p)||p.version<=old.version)return false;
  }else return false;
  pending.set(p.alias,p);return true;
 }
 function finish(p,ok){
  if(!sameGrant(p,pending.get(p.alias)))return false;
  pending.delete(p.alias);
  if(!ok||p.expires<=wall())return false;
  active.set(p.alias,p);watermarks.set(p.alias,{owner:p.owner,until:p.expires+maxAge});return true
 }
 function current(p){
  prune();return !!p&&(sameGrant(active.get(p.alias),p)||sameGrant(pending.get(p.alias),p))
 }
 function revoke(handle){
  prune();let found=false;
  for(const map of [active,pending])for(const [alias,p] of map)if(p.handle===handle){
   found=true;map.delete(alias);
   watermarks.set(alias,{owner:Math.max(p.owner,watermarks.get(alias)?.owner??0),until:p.expires+maxAge});
  }
  // Revocation can precede arrival of a slow signed grant. Keep a bounded
  // tombstone for at least the signature window before accepting any opens.
  if(retired.size>=maximum&&!retired.has(handle))return false;
  if(label(handle))retired.set(handle,wall()+2*maxAge);
  return found||retired.has(handle)
 }
 return {begin,finish,current,revoke,prune}
}
export function createSealedAreaClass({bounds,wall=Date.now,create,onTick,period=1000}){
 return class SealedArea{
  constructor(ctx,env){
   this.ctx=ctx;this.env=env;this.authority=areaDisplayAuthority({wall});
   const Inner=areaClass({bounds,current:p=>this.authority.current(p),...(create?{create}:{}),onTick,period});
   this.inner=new Inner(ctx,env)
  }
  async fetch(request){
   const u=new URL(request.url),op=u.pathname.slice(1),key=request.headers.get('X-RT-Key');
   if(u.origin!=='https://scope.invalid'||u.search||u.hash||!own(this.ctx,this.env.XLRT_AREAS,key)||!['open','confirm','revoke','transfer-close'].includes(op))return refuse(404);
   let payload;
   try{
    if(op==='open'){
     if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return refuse(403);
     const raw=request.headers.get('X-RT-Grant');if(!raw||raw.length>2048)return refuse(413);payload=grant(JSON.parse(raw));
    }else{
     if(request.method!=='POST')return refuse(403);
     const raw=await request.clone().text();if(raw.length>2048)return refuse(413);payload=op==='confirm'?grant(JSON.parse(raw)):raw;
    }
   }catch{return refuse(400)}
   const isClose=op==='revoke'||op==='transfer-close';
   if(!payload||isClose&&!label(payload)||!isClose&&(payload.world!=='world63'||payload.room!=='street'||payload.vehicle!==false||!validGrant(payload,bounds,wall())||regionKey(payload,bounds)!==key)||
     !await trustedRequest(request,this.env.XLRT_GRANT_SECRET,'area',op,key,payload,wall))return refuse(403);
   if(isClose){
    if(!this.authority.revoke(payload))return refuse(409);
    if(op==='transfer-close'){for(const c of this.inner.area?.connections??[])if(c.actor.handle===payload)this.inner.area.close(c,'transfer');if(this.inner.area)this.inner.sweep();return refuse(204)}
    return this.inner.fetch(request)
   }
   if(!this.authority.begin(op,payload))return refuse(409);
   try{
    const r=await this.inner.fetch(request),ok=r.status===(op==='open'?101:204);
    if(!this.authority.finish(payload,ok)||!ok){this.inner.area?.revoke(payload.handle);this.authority.revoke(payload.handle);return refuse(409)}
    return r
   }catch{this.authority.finish(payload,false);this.inner.area?.revoke(payload.handle);this.authority.revoke(payload.handle);return refuse(503)}
  }
 }
}
export function createSealedDirectoryProxy(env,{wall=Date.now}={}){
 const ns=env?.XLRT_DIRECTORY,secret=env?.XLRT_GRANT_SECRET;
 if(!ns?.get||!ns?.idFromName||!secretReady(secret))throw Error('private directory binding unavailable');
 return actorKey=>{
  if(!hex(actorKey))throw Error('invalid opaque actor key');
  async function call(op,payload){
   const key=actorKey,at=wall(),p={actorKey,payload},sig=await seal(secret,'directory',op,key,at,p);
   const response=await bind(ns,key).fetch('https://directory.invalid/'+op,{method:'POST',headers:{...signedHeaders(key,at,sig),'Content-Type':'application/json'},body:JSON.stringify(p)});
   if(response.status!==200)throw Error('private directory unavailable');
   return response.json()
  }
  return {claim:p=>call('claim',p),refresh:p=>call('refresh',p),current:l=>call('current',l),live:p=>call('live',p),revoke:(p,handle,version)=>call('revoke',{proof:p,handle:handle??null,version:version??null})}
 }
}
export function createSealedDirectoryClass({bounds,wall=Date.now}){
 return class SealedDirectory{
  constructor(ctx,env){this.ctx=ctx;this.env=env}
  async fetch(request){
   const u=new URL(request.url),op=u.pathname.slice(1),actorKey=request.headers.get('X-RT-Key');
   if(u.origin!=='https://directory.invalid'||u.search||u.hash||request.method!=='POST'||!hex(actorKey)||!own(this.ctx,this.env.XLRT_DIRECTORY,actorKey)||!['claim','refresh','current','live','revoke'].includes(op))return refuse(404);
   let p;try{const raw=await request.text();if(raw.length>4096)return refuse(413);p=JSON.parse(raw)}catch{return refuse(400)}
   if(!p||p.actorKey!==actorKey||!await trustedRequest(request,this.env.XLRT_GRANT_SECRET,'directory',op,actorKey,p,wall))return refuse(403);
   try{
    const dir=ownerLeaseDirectory(this.ctx.storage,{bounds,wall,actorKey}),v=p.payload;
    const result=op==='revoke'?await dir.revoke(v?.proof,v?.handle,v?.version):await dir[op](v);
    return Response.json(result,{headers})
   }catch{return refuse(503)}
  }
 }
}
