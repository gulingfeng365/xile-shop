import society,{hash,sample} from './worker.mjs';

// Optional combined release. Requests to the original entry and assets keep
// going to the current origin until the official world passes every gate.
const paths=['/open-world','/open-world/','/open-world.html','/city2d','/city2d/','/city2d.html'];
const unavailable=()=>Response.json({error:'共享世界尚未开放'},{status:503,headers:{'Cache-Control':'no-store'}});
async function storageReady(env){
 if(env.SOCIETY!=='enabled')return false;
 const {ok}=await env.XILE_DB.prepare(`SELECT
  (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('society_post','society_guard'))=2
  AND (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN
  ('society_world','society_entities','society_receipts','society_presence','society_outfits','sessions','bank_accounts'))=7 AS ok`).first();
 return !!ok
}
async function eligible(request,env){
 const token=request.headers.get('cookie')?.split(/; */).find(c=>c.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
 if(!token||!await storageReady(env))return false;
 const clock=await sample(env);
 if(clock.paused)return false;
 const row=await env.XILE_DB.prepare(`SELECT b.frozen,b.deposit FROM sessions s
    JOIN bank_accounts b ON b.user_id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`)
  .bind(await hash(token),new Date().toISOString()).first();
 return !!row&&Number.isSafeInteger(row.deposit)
}
export function officialEntry(assets,origin=fetch){
 return {
  async fetch(request,env){
   const url=new URL(request.url);
   if(['/api/world/society/official-backpack','/api/world/society/official-backpack/apple'].includes(url.pathname))return society.fetch(request,env);
   if(url.pathname==='/api/world/society'||url.pathname==='/api/world/society/presence'){
    try{
     if(!await storageReady(env))return unavailable();
     return society.fetch(request,env)
    }catch{return unavailable()}
   }
   if(!['GET','HEAD'].includes(request.method))return origin(request);
   if(paths.includes(url.pathname)){
    try{
     if(await eligible(request,env)){
      const response=await assets.fetch(request);
      response.headers.set('Cache-Control','private, no-store');
      response.headers.set('Vary','Cookie');
      return response
     }
    }catch{/* Preserve the existing walking map on missing bindings or clock failure. */}
   }else if(env.SOCIETY==='enabled'&&url.searchParams.get('v')==='r78'&&url.pathname.startsWith('/city2d')){
    return assets.fetch(request)
   }
   return origin(request)
  },
  async scheduled(event,env){
   if(await storageReady(env))await society.scheduled(event,env)
  }
 }
}
