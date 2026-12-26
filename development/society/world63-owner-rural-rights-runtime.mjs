// Private owner control page and bounded read endpoint. The main worker
// supplies its existing real session resolver; this module confers no role.
import {createCanonicalOwnerRuralRights,canonicalOwnerRuralRightsAuthority as A} from './world63-owner-rural-rights-canonical.mjs';
import {ruralRightsPath} from './world63-owner-rural-rights-read.mjs';
import {catalogueApproval,readManifest,readShard} from './world63-rural-rights-catalogue-data.mjs';
const PAGE='/api/world/world63/owner-rural-housing/page',ORIGIN='https://xn--fjqs1p.shop',MODE='owner-approved-rural-rights-read-v1',SAMPLE='0';
const json=(code,status)=>new Response(JSON.stringify({ok:false,code,authorizesWrite:false}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),x=>x.toString(16).padStart(2,'0')).join('');
const title='全国农村住宅权益核对';
function page(){
 const n=nonce();
 const script=`const b=document.getElementById('read'),s=document.getElementById('status'),r=document.getElementById('result');b.disabled=false;s.textContent='就绪。只读核对已定第一批1000个物理地址。';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;r.textContent='';s.textContent='正在核对正式地图与当前住房权益，请等待…';const c=new AbortController(),t=setTimeout(()=>c.abort(),120000);try{const x=await fetch('${ruralRightsPath}',{cache:'no-store',headers:{'X-Xile-Rural-Shard':'0'},signal:c.signal}),v=await x.json();r.textContent=JSON.stringify(v,null,2);s.textContent=x.ok&&v.ok?'核对已完成。这是当前权益快照，不进行分房、续租或扣费。':'核对未通过（HTTP '+x.status+'），没有登记或交易。'}catch(e){s.textContent=e?.name==='AbortError'?'只读核对超时，没有登记或交易。请等待后再主动核对。':'只读核对网络异常，没有登记或交易。'}finally{clearTimeout(t);b.disabled=false}};`;
 return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style nonce="'+n+'">body{font:16px/1.5 system-ui,sans-serif;max-width:50rem;margin:16px auto;padding:0 12px;color:#17212b}button{min-height:44px;padding:8px 14px;font:inherit}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;background:#f4f6f7;padding:10px}</style><h1>'+title+'</h1><p>仅站长查看已批准首个分片的真实地形与现行权利分类。未分配的物理房源不等于可出租、可购买或已有人入住。不会改动任何权利或资金。</p><p id="status" role="status" aria-live="polite">正在加载只读核验程序…</p><button id="read" disabled>核对第一批住宅</button><pre id="result" aria-live="polite"></pre><script nonce="'+n+'">'+script+'</script></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+n+"'; style-src 'nonce-"+n+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'}});
}
export function createOfficialOwnerRuralRightsRuntime({authorize}={}){
 if(typeof authorize!=='function')return null;
 const handle=createCanonicalOwnerRuralRights({authorize,readManifest,readShard,approval:catalogueApproval},A);
 if(!handle)return null;
 return async(request,env)=>{
  const u=new URL(request.url);
  if(u.origin!==ORIGIN||u.search||u.hash||![PAGE,ruralRightsPath].includes(u.pathname))return json('not-found',404);
  if(request.method!=='GET')return json('read-only',405);
  if(env?.WORLD63_RURAL_RIGHTS_MODE!==MODE)return json('disabled',404);
  if(u.pathname===ruralRightsPath){
   // The packed pilot fixes shard 0 even though the independent generic
   // read handler can verify all eighteen. No query/body can widen scope.
   if(request.headers.get('X-Xile-Rural-Shard')!==SAMPLE)return json('sample-not-approved',403);
   return handle(request,env);
  }
  let uid;try{uid=await authorize(request,env)}catch{return json('authentication-unavailable',503)}
  if(typeof uid!=='string'||!uid)return json('authentication-required',401);
  if(typeof env.XILE_OWNER_UID!=='string'||env.XILE_OWNER_UID!==uid)return json('owner-required',403);
  return page();
 };
}
