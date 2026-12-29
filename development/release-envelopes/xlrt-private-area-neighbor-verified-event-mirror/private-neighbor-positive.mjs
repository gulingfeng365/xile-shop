// Private adjacent Area read-only mirror of already authorized original
// formal player grants. No D1, no actor/session IDs, no writes, no new scope,
// no NPC or collision authority. Explicit exact protected epoch only.
import {regionKey,validGrant,validPoint} from './access.mjs';
import {label,positive,natural} from './protocol.mjs';
const mode='owner-reviewed-neighbor-positive-v1',ttl=250,cadence=150,maxPeers=24;
const enc=new TextEncoder(),H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),secretReady=s=>typeof s==='string'&&enc.encode(s).length>=32&&enc.encode(s).length<=512;
const keyRE=/^world63@([a-f0-9]{64})\|([0-9]+),([0-9]+)$/;
function parseKey(k){const m=typeof k==='string'&&k.match(keyRE);if(!m)return null;const x=Number(m[2]),y=Number(m[3]);return Number.isSafeInteger(x)&&Number.isSafeInteger(y)?{epoch:m[1],x,y}:null}
function adjacent(a,b,bounds){const p=parseKey(a),q=parseKey(b);return !!p&&!!q&&p.epoch===q.epoch&&a!==b&&Math.abs(p.x-q.x)<=1&&Math.abs(p.y-q.y)<=1&&q.x*bounds.cell<bounds.width&&q.y*bounds.cell<bounds.maxY}
const enabled=(e,key)=>e?.SOCIETY==='enabled'&&e?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e?.WORLD63_REALTIME_ACTIVE==='owner-approved-realtime-v1'&&e?.WORLD63_REALTIME_AREA_OBSERVED==='owner-reviewed-area-positive-qa-v1'&&e?.WORLD63_REALTIME_NEIGHBOR_MODE===mode&&H(e?.WORLD63_REALTIME_NEIGHBOR_EPOCH)&&parseKey(key)?.epoch===e.WORLD63_REALTIME_NEIGHBOR_EPOCH&&secretReady(e?.XLRT_GRANT_SECRET);
const wire=(op,from,to,t,p)=>enc.encode(JSON.stringify(['xlrt-private-neighbor-v1',op,from,to,t,p]));
async function sign(secret,op,from,to,t,p){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,wire(op,from,to,t,p))),x=>x.toString(16).padStart(2,'0')).join('')}
async function verify(secret,op,from,to,t,p,s,wall){try{if(!secretReady(secret)||!natural(t)||wall()<t||wall()-t>500||!H(s))return false;const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);return await crypto.subtle.verify('HMAC',k,Uint8Array.from(s.match(/../g),x=>parseInt(x,16)),wire(op,from,to,t,p))}catch{return false}}
const fields=['alias','world','epoch','owner','version','room','x','y','vehicle','expires'];
const exact=(p,k)=>p&&Object.getPrototypeOf(p)===Object.prototype&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const copy=g=>Object.fromEntries(fields.map(k=>[k,g[k]]));
const inside=(a,p)=>Math.abs(a.x-p.x)<=1600&&Math.abs(a.y-p.y)<=1200;
function localActive(region,c,wall){return c&&c.ready&&!c.closed&&!c.frozen&&c.number>0&&c.actor.room==='street'&&c.actor.vehicle===false&&validGrant(c.actor,region.bounds,wall())&&regionKey(c.actor,region.bounds)===region.key&&region.check(c,region.now())}
function wanted(region,wall){const result=new Set(),p=parseKey(region.key),b=region.bounds;if(!p)return result;
 for(const c of region.members.values())if(localActive(region,c,wall)){const a=c.actor;for(let x=p.x-1;x<=p.x+1;x++)for(let y=p.y-1;y<=p.y+1;y++){if(x<0||y<0||x*b.cell>=b.width||y*b.cell>=b.maxY||x===p.x&&y===p.y)continue;const dx=Math.max(0,x*b.cell-a.x,a.x-(x+1)*b.cell),dy=Math.max(0,y*b.cell-a.y,a.y-(y+1)*b.cell);if(dx<=1600&&dy<=1200)result.add(a.world+'@'+a.epoch+'|'+x+','+y)}}return result}
const frameKeys=['source','generation','number','at','until','peers','complete','displayAuthority'];
export function createNeighborPositiveSource(region,{wall=Date.now,id=()=>crypto.randomUUID()}={}){
 const generation=id();if(!label(generation))throw Error('source generation');let number=0;
 return {read(){const at=wall(),peers=[];let until=at+ttl;for(const c of region.members.values()){if(!localActive(region,c,wall))continue;const p=copy(c.actor);peers.push(p);until=Math.min(until,p.expires)}if(peers.length>maxPeers||until<=at)return null;
 return {source:'formal-neighbor-positive-v1',generation,number:++number,at,until,peers,complete:false,displayAuthority:false}}}
}
export function createNeighborPositiveMirror(region,{wall=Date.now}={}){
 const mirrors=new Map(),marks=new Map(),stats={accepted:0,rejected:0,pruned:0};
 function prune(){const now=wall(),keys=wanted(region,wall);for(const [key,v] of mirrors)if(!keys.has(key)||v.until<=now){mirrors.delete(key);stats.pruned++}for(const [key,v] of marks)if(v.markUntil<=now)marks.delete(key);return keys}
 function apply(key,f){const now=wall(),keys=wanted(region,wall);if(!keys.has(key)||!adjacent(region.key,key,region.bounds)||!exact(f,frameKeys)||f.source!=='formal-neighbor-positive-v1'||f.complete!==false||f.displayAuthority!==false||!label(f.generation)||!positive(f.number)||!natural(f.at)||!natural(f.until)||f.at>now||f.until<=now||f.until-f.at>ttl||!Array.isArray(f.peers)||f.peers.length>maxPeers){stats.rejected++;return false}
 const old=marks.get(key);if(old&&(f.at<old.at||f.generation===old.generation&&f.number<=old.number||old.retired.has(f.generation))){stats.rejected++;return false}
 const peers=new Map();for(const p of f.peers){if(!exact(p,fields)||!label(p.alias)||!positive(p.owner)||!positive(p.version)||p.room!=='street'||p.vehicle!==false||!natural(p.expires)||p.expires<f.until||p.expires<=now||p.expires-f.at>2000||!validPoint(p,region.bounds)||regionKey(p,region.bounds)!==key||peers.has(p.alias)){stats.rejected++;return false}peers.set(p.alias,{...p})}
 const retired=old?.retired??new Set();if(old&&old.generation!==f.generation){retired.add(old.generation);if(retired.size>8)retired.delete(retired.values().next().value)}
 if(marks.size>=16&&!marks.has(key))return false;marks.set(key,{generation:f.generation,number:f.number,at:f.at,retired,markUntil:now+2000});mirrors.set(key,{generation:f.generation,number:f.number,at:f.at,until:f.until,peers,retired});stats.accepted++;return true
 }
 function project(c,local){if(!localActive(region,c,wall))return local;prune();const now=wall(),a=c.actor,chosen=new Map(),conflict=new Set();
 for(const m of mirrors.values())for(const p of m.peers.values()){if(p.alias===a.alias||p.expires<=now||p.world!==a.world||p.epoch!==a.epoch||!inside(a,p))continue;const same=region.members.get(p.alias);if(same){if(same.actor.owner>=p.owner)continue;local.delete(p.alias)}const old=chosen.get(p.alias);if(old&&old.owner===p.owner){chosen.delete(p.alias);conflict.add(p.alias);continue}if(conflict.has(p.alias)||old&&old.owner>p.owner)continue;chosen.set(p.alias,p)}
 for(const p of chosen.values())local.set(p.alias,{alias:p.alias,x:p.x,y:p.y,vehicle:false});return local
 }
 return {apply,project,wanted:()=>wanted(region,wall),prune,clear:()=>{mirrors.clear();marks.clear()},stats}
}
const status=n=>new Response(null,{status:n,headers:{'Cache-Control':'private, no-store'}});
export function createSealedNeighborAreaClass({Base,bounds,wall=Date.now,projectMode}){
 if(typeof Base!=='function'||projectMode!=='basic-formal-positive-v1')throw Error('explicit existing basic formal owner projection required');
 return class{
  constructor(ctx,env){this.ctx=ctx;this.env=env;this.base=new Base(ctx,env);this.source=null;this.mirror=null;this.timer=null;this.running=false;this.off=false}
  region(){return this.base.base?.inner?.area??null}
  setup(){const r=this.region();if(!r||!enabled(this.env,r.key)||this.mirror)return;
   this.source=createNeighborPositiveSource(r,{wall});this.mirror=createNeighborPositiveMirror(r,{wall});const original=r.project,m=this.mirror;
   // Existing basic local projection and exact current owner check stay.
   r.project=(c,members,at,full,batch)=>m.project(c,original(c,members,at,full,batch));if(original.prepare)r.project.prepare=original.prepare;
   this.timer=setInterval(()=>void this.tick(),cadence)
  }
  async tick(){const r=this.region();if(this.running||!r||!this.mirror)return;if(!r.connections.size||!enabled(this.env,r.key)){this.mirror.clear();if(this.timer!==null)clearInterval(this.timer);this.timer=null;return}this.running=true;
   try{this.mirror.prune();const changed=await Promise.all([...this.mirror.wanted()].map(async to=>{try{const at=wall(),sig=await sign(this.env.XLRT_GRANT_SECRET,'pull',r.key,to,at,null),ns=this.env.XLRT_AREAS;
    const res=await ns.get(ns.idFromName(to)).fetch('https://scope.invalid/neighbor-positive',{method:'POST',headers:{'X-RT-From':r.key,'X-RT-To':to,'X-RT-At':String(at),'X-RT-Seal':sig}});
    if(res.status!==200)return false;const body=await res.json();if(!body||!await verify(this.env.XLRT_GRANT_SECRET,'frame',to,r.key,body.at,body.frame,body.signature,wall))return false;return this.mirror.apply(to,body.frame)
   }catch{return false}}));if(this.region()===r&&r.connections.size&&(changed.some(Boolean)||this.mirror.prune().size>0))r.broadcast()
   }finally{this.running=false}
  }
  async fetch(req){const u=new URL(req.url);
   if(u.origin==='https://scope.invalid'&&u.pathname==='/neighbor-positive'){
    if(req.method!=='POST'||u.search||u.hash)return status(403);const from=req.headers.get('X-RT-From'),to=req.headers.get('X-RT-To'),at=Number(req.headers.get('X-RT-At')),r=this.region();
    if(!r||r.key!==to||!enabled(this.env,to)||!adjacent(from,to,bounds)||this.env.XLRT_AREAS.idFromName(to).toString()!==this.ctx.id.toString()||!await verify(this.env.XLRT_GRANT_SECRET,'pull',from,to,at,null,req.headers.get('X-RT-Seal'),wall))return status(403);
    this.setup();const frame=this.source?.read();if(!frame)return status(409);const now=wall(),signature=await sign(this.env.XLRT_GRANT_SECRET,'frame',to,from,now,frame);return Response.json({at:now,frame,signature},{headers:{'Cache-Control':'private, no-store'}})
   }
   const reply=await this.base.fetch(req);this.setup();const r=this.region();if(this.mirror&&r?.connections.size&&this.timer===null)this.timer=setInterval(()=>void this.tick(),cadence);return reply
  }
 }
}
