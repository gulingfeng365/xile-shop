// Optional XL-RT-01 proof-only observation side channel. Existing navigation,
// business commands, ordinary HTTP peer frames and renderer remain authoritative.
import {VERSION,MAX_DOWN,label,positive,natural,decode} from './protocol.mjs';
const observedPath='/api/world/world63/realtime/observed';
const check=p=>p&&label(p.alias)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&p.vehicle===false&&natural(p.seq)&&['player','npc'].includes(p.kind)&&Object.keys(p).length===6;
export function createObservedClient({fetcher=fetch,now=()=>performance.now(),scope,eligible,onShadow=()=>{},onClear=()=>{},timer=(f,n)=>setTimeout(f,n),cancel=id=>clearTimeout(id),interval=300}={}){
 if([fetcher,now,scope,eligible,onShadow,onClear,timer,cancel].some(f=>typeof f!=='function'))throw Error('scope required');
 let running=false,run=0,current=null,active=null,timeout=null,frame=null,views=new Map(),until=0,backoff=0;
 const drop=reason=>{frame=null;views.clear();until=0;onClear(reason)};
 const invalidate=reason=>{run++;active?.abort();active=null;drop(reason)};
 const enter=()=>{const k=scope();if(k!==current){current=k;invalidate('scope')};return eligible()===true&&typeof k==='string'&&k.length>0};
 function schedule(ms){if(timeout!==null)cancel(timeout);if(running)timeout=timer(tick,ms)}
 function stop(reason='disabled'){running=false;if(timeout!==null)cancel(timeout);timeout=null;invalidate(reason)}
 function isCurrent(){if(!enter()||!frame||now()>=until){if(frame)drop('expired');return false}return true}
 function snapshot(){return isCurrent()?{source:'formal-positive-only',complete:false,displayAuthority:false,scope:current,views:[...views.values()],self:frame.self,number:frame.number}:null}
 function merge(q,prior,t0,t1){
  if(q.source!=='formal-positive-only'||q.complete!==false||q.displayAuthority!==false||q.version!==VERSION||!label(q.generation)||!label(q.epoch)||!positive(q.number)||!natural(q.base)||q.ack!==0||!safeTime(q.at)||!safeTime(q.until)||q.until<=q.at||q.until-q.at>500||!check(q.self)||!Array.isArray(q.up)||!Array.isArray(q.remove)||q.up.length>24||q.remove.length>24)return false;
  const full=q.type==='full';
  if(full?(q.base!==0||q.number!==1||q.remove.length):(q.type!=='delta'||!prior||q.generation!==prior.generation||q.epoch!==prior.epoch||q.base!==prior.number||q.number!==prior.number+1||q.at<prior.at||q.self.alias!==prior.self.alias||q.self.seq<prior.self.seq))return false;
  const next=full?new Map():new Map(views),seen=new Set();
  for(const a of q.remove){if(!label(a)||seen.has(a)||!next.delete(a))return false;seen.add(a)}
  for(const u of q.up){const before=next.get(u?.alias);if(!check(u)||seen.has(u.alias)||u.alias===q.self.alias||before&&(u.kind!==before.kind||u.seq<before.seq||(u.seq===before.seq&&(u.x!==before.x||u.y!==before.y))))return false;seen.add(u.alias);next.set(u.alias,u)}
  if(next.size>24)return false;
  const budget=q.until-q.at-(t1-t0);if(budget<=0)return false;
  views=next;frame=q;until=t1+budget;onShadow(snapshot());return true
 }
 function safeTime(v){return Number.isSafeInteger(v)&&v>=0}
 async function tick(){
  timeout=null;
  if(!running)return;
  if(!enter()){drop('access');schedule(interval);return}
  if(active)return;
  const prior=isCurrent()?frame:null,index=run,controller=new AbortController();active=controller;
  const t0=now();
  try{
   const r=await fetcher(observedPath,{method:'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:VERSION,generation:prior?.generation??null,last:prior?.number??0}),signal:controller.signal});
   if(index!==run||!running||!enter())return;
   if(r.status===403){stop('owner-refused');return}if(r.status===409){drop('owner-changed');backoff=Math.min(4,backoff+1);return}
   if(!r.ok)throw Error('transport');
   const text=await r.text();if(index!==run||!running||!enter())return;
   const t1=now();if(!merge(decode(text,MAX_DOWN),prior,t0,t1)){drop('frame-order');backoff=Math.min(4,backoff+1);return}
   backoff=0;
  }catch{if(index===run){drop('offline');backoff=Math.min(4,backoff+1)}}
  finally{if(active===controller){active=null;schedule(interval*2**backoff)}}
 }
 function start(){if(running)return false;running=true;current=null;schedule(0);return true}
 return {start,stop,tick,snapshot,scopeChanged(){if(running){enter();schedule(0)}}}
}
