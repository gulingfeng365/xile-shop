import {createAvatarFaceHandler} from './avatar-face-api.mjs';
import {createCharacterStatsHandler} from './character-stats-runtime.mjs';
import {assets} from './workshop-assets.mjs';

// Same existing first-party session cookie and SQL expiry rules as the account service.
async function currentUser(request,env) {
  const cookie=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-xile_session='));
  const token=cookie?.slice('__Host-xile_session='.length);
  if(!token||token.length>256)return {user:null};
  const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const tokenHash=Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('');
  const row=await env.XILE_DB.prepare(`SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>?`).bind(tokenHash,new Date().toISOString()).first();
  return {user:row?{id:row.id}:null,tokenHash};
}

const face=createAvatarFaceHandler({identify:currentUser});
const stats=createCharacterStatsHandler({currentUser});
export default {fetch(request,env) {
  const path=new URL(request.url).pathname;
  if(path==='/api/avatar-face')return face(request,env);
  if(path==='/api/character-stats')return stats({request,env});
  if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
  const type=path==='/avatar'?'text/html':path.endsWith('.css')?'text/css':'application/javascript';
  return new Response(request.method==='HEAD'?null:assets[path],{headers:{
    'content-type':type+'; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff',
    'x-xile-character-workshop':'appearance-and-stats-v1'
  }});
}};
