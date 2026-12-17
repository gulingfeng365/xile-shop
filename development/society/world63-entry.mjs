// Candidate only: no fallback fetch, scheduled handler, mutation route or Worker deployment.
import {readAuthority} from './authority-read.mjs';
import {hash} from './worker.mjs';

const assetRoot='/world63-assets/';
const apiPath='/api/world/society';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
 'Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(error,status)=>Response.json({error},{status,headers});
const unavailable=()=>reply('正式世界快照暂不可用。',503);

async function snapshot(request,env){
 if(env?.SOCIETY!=='enabled'||!env.XILE_DB?.prepare||!env.WORLD_CLOCK?.fetch)return unavailable();
 const cookie=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith('__Host-xile_session='));
 const token=cookie?.slice('__Host-xile_session='.length);
 if(!token)return reply('请先登录官网账号。',401);
 try{
  const session=await env.XILE_DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .bind(await hash(token),new Date().toISOString()).first();
  if(!session)return reply('请先登录官网账号。',401);
  const authority=await readAuthority(env,session.user_id);
  if(!authority.ok)return unavailable();
  // The authority object is server-only. Do not send UID or any other internal fields.
  return Response.json({
   readOnly:true,worldMs:authority.clock.worldMs,paused:authority.clock.paused,
   rate:authority.clock.rate,worldVersion:authority.world.version,account:authority.account
  },{headers})
 }catch{return unavailable()}
}

export function world63Entry(files){
 const assetFiles=new Map(Object.entries(files));
 return {
  async fetch(request,env){
   const url=new URL(request.url);
   if(url.pathname===apiPath){
    if(request.method!=='GET')return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
    return snapshot(request,env)
   }
   const page=url.pathname==='/open-world';
   const path=page?'/open-world.html':url.pathname.startsWith(assetRoot)
    ?'/'+url.pathname.slice(assetRoot.length):'';
   const asset=path&&assetFiles.get(path);
   if(!asset||(!page&&path.endsWith('.html')))return new Response(null,{status:404,headers});
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
   if(page){
    const state=await snapshot(request,env);
    if(!state.ok)return state
   }
   const contentType=page?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
   const csp=`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src ${url.origin}${apiPath}; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
   const raw=Uint8Array.from(atob(asset),c=>c.charCodeAt(0));
   const body=request.method==='HEAD'?null:new Response(raw).body.pipeThrough(new DecompressionStream('gzip'));
   return new Response(body,{headers:{...headers,'Content-Security-Policy':csp,
    'Content-Type':contentType+'; charset=utf-8','X-City2D-Version':'world63-readonly-r1'}})
  }
 }
}
