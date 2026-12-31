// Private owner control page and bounded read endpoint. The main worker
// supplies its existing real session resolver; this module confers no role.
import {createCanonicalOwnerRuralRights,canonicalOwnerRuralRightsAuthority as A} from './world63-owner-rural-rights-canonical.mjs';
import {ruralRightsPath} from './world63-owner-rural-rights-read.mjs';
import {catalogueApproval,readManifest,readShard} from './world63-rural-rights-catalogue-data.mjs';
import {catalogueApproval as extensionApproval,readManifest as readExtensionManifest,readShard as readExtensionShard} from './world63-rural-rights-extension-data.mjs';
const PAGE='/api/world/world63/owner-rural-housing/page',ORIGIN='https://xn--fjqs1p.shop',MODE='owner-approved-rural-rights-read-v1',MULTI='owner-approved-rural-rights-multi-v1',EXTENSION='owner-approved-rural-rights-extension-v1',SAMPLE='0';
const json=(code,status)=>new Response(JSON.stringify({ok:false,code,authorizesWrite:false}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),x=>x.toString(16).padStart(2,'0')).join('');
const title='全国农村住宅权益核对';
function page(multi=false,extension=false){
 const n=nonce(),groups=extension?8:6;
 const script=multi?`const b=document.getElementById('read'),g=document.getElementById('group'),s=document.getElementById('status'),r=document.getElementById('result');b.disabled=false;g.disabled=false;s.textContent='就绪。选择一个固定批组，最多3000个物理地址；不同批组各自独立核验。';b.onclick=async()=>{if(b.disabled)return;const group=g.value;if(!/^[0-7]$/.test(group)||Number(group)>=${groups})return;b.disabled=true;g.disabled=true;r.textContent='';s.textContent='正在核对第 '+(Number(group)+1)+' 组的正式地图与现行权益，请等待…';const c=new AbortController(),t=setTimeout(()=>c.abort(),120000);try{const x=await fetch('${ruralRightsPath}',{cache:'no-store',headers:{'X-Xile-Rural-Group':group},signal:c.signal}),v=await x.json();r.textContent=JSON.stringify(v,null,2);s.textContent=x.ok&&v.ok?'核对已完成。这是同一正式快照，不进行分房、租售或扣费。':'核对未通过（HTTP '+x.status+'），没有登记或交易。'}catch(e){s.textContent=e?.name==='AbortError'?'只读核对超时，没有登记或交易。请稍后自主重新核对。':'只读核对网络异常，没有登记或交易。'}finally{clearTimeout(t);b.disabled=false;g.disabled=false}};`:`const b=document.getElementById('read'),s=document.getElementById('status'),r=document.getElementById('result');b.disabled=false;s.textContent='就绪。只读核对已定第一批1000个物理地址。';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;r.textContent='';s.textContent='正在核对正式地图与当前住房权益，请等待…';const c=new AbortController(),t=setTimeout(()=>c.abort(),120000);try{const x=await fetch('${ruralRightsPath}',{cache:'no-store',headers:{'X-Xile-Rural-Shard':'0'},signal:c.signal}),v=await x.json();r.textContent=JSON.stringify(v,null,2);s.textContent=x.ok&&v.ok?'核对已完成。这是当前权益快照，不进行分房、续租或扣费。':'核对未通过（HTTP '+x.status+'），没有登记或交易。'}catch(e){s.textContent=e?.name==='AbortError'?'只读核对超时，没有登记或交易。请等待后再主动核对。':'只读核对网络异常，没有登记或交易。'}finally{clearTimeout(t);b.disabled=false}};`;
 const controls=multi?'<label for="group">固定分组：</label><select id="group" disabled>'+Array.from({length:groups},(_,i)=>'<option value="'+i+'">第'+(i+1)+'组（'+(i*3+1)+'–'+Math.min(i*3+3,extension?23:18)+'片）</option>').join('')+'</select> <button id="read" disabled>核对所选固定组</button>':'<button id="read" disabled>核对第一批住宅</button>';
 return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style nonce="'+n+'">body{font:16px/1.5 system-ui,sans-serif;max-width:50rem;margin:16px auto;padding:0 12px;color:#17212b}button,select{min-height:44px;padding:8px 14px;font:inherit}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;background:#f4f6f7;padding:10px}</style><h1>'+title+'</h1><p>'+(extension?'本次只核验新增22,263个地址，不重复此前已核验的17,298个地址。':'')+'仅站长查看已批准的固定分片范围及现行权利分类。未分配的物理房源不等于可出租、可购买或已有人入住。不会改动任何权利或资金。</p><p id="status" role="status" aria-live="polite">正在加载只读核验程序…</p>'+controls+'<pre id="result" aria-live="polite"></pre><script nonce="'+n+'">'+script+'</script></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+n+"'; style-src 'nonce-"+n+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'}});
}
export function createOfficialOwnerRuralRightsRuntime({authorize,readPublishedRuralMapAsset}={}){
 if(typeof authorize!=='function'||typeof readPublishedRuralMapAsset!=='function')return null;
 const handle=createCanonicalOwnerRuralRights({authorize,readManifest,readShard,approval:catalogueApproval,readPublishedRuralMapAsset},A);
 const extensionHandle=createCanonicalOwnerRuralRights({authorize,readManifest:readExtensionManifest,readShard:readExtensionShard,approval:extensionApproval,readPublishedRuralMapAsset,cataloguePolicy:'r631-new-physical-22263-v1'},A);
 if(!handle||!extensionHandle)return null;
 return async(request,env)=>{
  const u=new URL(request.url);
  if(u.origin!==ORIGIN||u.search||u.hash||![PAGE,ruralRightsPath].includes(u.pathname))return json('not-found',404);
  if(request.method!=='GET')return json('read-only',405);
  const mode=env?.WORLD63_RURAL_RIGHTS_MODE,extension=mode===EXTENSION,multi=mode===MULTI||extension;if(mode!==MODE&&!multi)return json('disabled',404);
  if(u.pathname===ruralRightsPath){
   // The packed pilot fixes shard 0 even though the independent generic
   // read handler can verify all eighteen. No query/body can widen scope.
   if(multi?(!/^[0-7]$/.test(request.headers.get('X-Xile-Rural-Group')??'')||Number(request.headers.get('X-Xile-Rural-Group'))>=(extension?8:6)||request.headers.has('X-Xile-Rural-Shard')):(request.headers.get('X-Xile-Rural-Shard')!==SAMPLE||request.headers.has('X-Xile-Rural-Group')))return json(multi?'group-not-approved':'sample-not-approved',403);
   return (extension?extensionHandle:handle)(request,env);
  }
  let uid;try{uid=await authorize(request,env)}catch{return json('authentication-unavailable',503)}
  if(typeof uid!=='string'||!uid)return json('authentication-required',401);
  if(typeof env.XILE_OWNER_UID!=='string'||env.XILE_OWNER_UID!==uid)return json('owner-required',403);
  return page(multi,extension);
 };
}
