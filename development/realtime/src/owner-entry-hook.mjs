// Source-only wrapper for the original game owner. Default-off, never
// changes ordinary HTTP response, status, body, request or write owner.
// Do not use a raw client position as a grant.
import {PATH} from './protocol.mjs';
import {createBoundFormalRealtimeOwner} from './bound-formal-owner.mjs';
const formal='/api/world/world63/society/formal-encounter';
const presence='/api/world/world63/society/presence';
async function operation(request,path){
 if(request.method!=='POST'||![formal,presence].includes(path))return null;
 try{
  // The original owner has its own validation; inspect at most the tiny
  // operation envelope to decide which successful original response gets
  // a private follow-up. Never treat fields as owner proof.
  const len=request.headers.get('Content-Length');
  if(len!==null&&(!/^\d+$/.test(len)||Number(len)>2048))return null;
  const r=request.clone().body?.getReader();if(!r)return null;let chunks=[],n=0;
  for(;;){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>2048){void r.cancel().catch(()=>{});return null}chunks.push(value)}
  const data=new Uint8Array(n);let i=0;for(const chunk of chunks){data.set(chunk,i);i+=chunk.byteLength}
  const q=JSON.parse(new TextDecoder().decode(data));
  if(path===presence&&q?.leave===true)return 'revoke';
  if(path===formal&&['start','step'].includes(q?.op))return 'refresh'
 }catch{}
 return null
}
export function wrapFormalRealtimeOwnerEntry(entry,{bind=createBoundFormalRealtimeOwner}={}){
 if(typeof entry?.fetch!=='function'||typeof bind!=='function')throw Error('original owner required');
 return {...entry,async fetch(request,env,ctx){
  const path=new URL(request.url).pathname;
  // Never consult a new binding on unrelated reads/ordinary heartbeats.
  if(![PATH,formal,presence].includes(path))return entry.fetch(request,env,ctx);
  let realtime;try{realtime=bind(env)}catch{return entry.fetch(request,env,ctx)}
  if(!realtime)return entry.fetch(request,env,ctx);
  if(path===PATH){
   try{return await realtime.open(request,env)}catch{return new Response(null,{status:503,headers:{'Cache-Control':'private, no-store'}})}
  }
  const op=await operation(request,path);
  // Preserve the exact original request and return the same Response object.
  // No synthetic success: only consider private notification after the
  // original owner actually accepted the normal request.
  const response=await entry.fetch(request,env,ctx);
  if(!op||!response.ok)return response;
  if(op==='revoke'){
   // Explicit leaving must not wait on background work. Bounded owner
   // lease expiry still protects against transport/network failure.
   try{await realtime.revoke(request,env)}catch{}
  }else{
   const follow=Promise.resolve().then(()=>realtime.refresh(request,env)).catch(()=>false);
   if(typeof ctx?.waitUntil==='function'){try{ctx.waitUntil(follow)}catch{await follow}}else await follow;
  }
  return response;
 }}
}