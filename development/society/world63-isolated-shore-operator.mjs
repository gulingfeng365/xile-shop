// OFF by default; standalone isolated gateway only. A fresh 256-bit operator
// capability (represented by its stored SHA256) is NOT a login/session.
// No caller-supplied scenario, role, coordinates, clock or receipt is accepted.
const domain='qa-isolated-lake-20261225-scene',owner='https://isolated-motion.internal';
const edgePath='/api/world/world63/isolated-motion-v1/operator-shore-start';
export const shoreOperatorInnerPath='/ops/isolated-shore-start-v1';
const encoder=new TextEncoder();
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const bytes=v=>Uint8Array.from(v.match(/../g),n=>parseInt(n,16));
const encode=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
export const shoreOperatorReply=(result,status)=>Response.json(result,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const denied=()=>shoreOperatorReply({ok:false,code:'not-open'},404);
export function operatorEvent(env,now=Date.now()){
 if(!Number.isSafeInteger(now)||env.XILE_DB||env.WORLD63_ISOLATED_SCENE_DOMAIN!==domain||
   env.WORLD63_ISOLATED_SHORE_ACTIVATE!=='operator-single-use-v1'||
   env.WORLD63_ISOLATED_SHORE_ONCE!=='owner-approved-shore-v1'||
   !hex(env.WORLD63_ISOLATED_SHORE_ACTIVATION_SHA256)||
   typeof env.WORLD63_ISOLATED_SHORE_START_UTC!=='string'||
   !/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(env.WORLD63_ISOLATED_SHORE_START_UTC))return null;
 const d=new Date(env.WORLD63_ISOLATED_SHORE_START_UTC);
 if(!Number.isFinite(+d)||d.toISOString()!==env.WORLD63_ISOLATED_SHORE_START_UTC||now<+d||now>+d+300000)return null;
 return {cron:d.getUTCMinutes()+' '+d.getUTCHours()+' '+d.getUTCDate()+' '+(d.getUTCMonth()+1)+' *',scheduledTime:+d}
}
function eventPayload(event,env,phase){
 return encoder.encode(JSON.stringify(['isolated-shore-operator-v1',phase,domain,'qa-isolated-lake-20261225-user',
  'qa-isolated-lake-20261225-life',1,'apricot-north-exclusive-lake-qa-v1',env.WORLD63_ISOLATED_SHORE_ACTIVATION_SHA256,
  event.cron,event.scheduledTime]))
}
async function key(env){
 const s=env.WORLD63_ISOLATED_SCOPE_KEY;
 return typeof s==='string'&&s.length>=32&&s.length<=1024?
  crypto.subtle.importKey('raw',encoder.encode(s),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']):null
}
export async function operatorMAC(event,env,phase){
 const k=await key(env);return k?encode(await crypto.subtle.sign('HMAC',k,eventPayload(event,env,phase))):null;
}
export async function verifyOperatorMAC(event,mac,env,phase){
 const k=await key(env);return !!(k&&hex(mac)&&await crypto.subtle.verify('HMAC',k,bytes(mac),eventPayload(event,env,phase)))
}
function equalDigest(a,b){let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0}
export function withShoreOperatorGateway(base){
 return {async fetch(req,env,ctx){
  const u=new URL(req.url);
  if(u.pathname!==edgePath)return base.fetch(req,env,ctx);
  try{
   const event=operatorEvent(env);
   if(!event||u.origin!==env.WORLD63_ISOLATED_GATEWAY_ORIGIN||u.protocol!=='https:'||u.search||
      env.WORLD63_ISOLATED_GATEWAY_ROLLOUT!=='owner-approved-v1'||env.WORLD63_ISOLATED_LOGIN_ROLLOUT!=='operator-approved-v1'||
      req.method!=='POST'||req.body!==null||req.headers.has('cookie')||
      req.headers.has('origin')&&req.headers.get('origin')!==u.origin)return denied();
   const token=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
   if(!hex(token))return denied();
   const actual=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(token)));
   if(!equalDigest(actual,bytes(env.WORLD63_ISOLATED_SHORE_ACTIVATION_SHA256)))return denied();
   const mac=await operatorMAC(event,env,'edge-to-binding');
   if(!mac||!env.WORLD63_ISOLATED_MOTION?.fetch)return denied();
   const result=await env.WORLD63_ISOLATED_MOTION.fetch(new Request(owner+shoreOperatorInnerPath,{
    method:'POST',headers:{'X-Xile-Shore-Operator-Proof':mac}}));
   // Don't expose diagnostics or return any auth material. The operator
   // verifies the actual committed immutable D1 receipt separately.
   return result.status===200?shoreOperatorReply({ok:true,code:'shore-start-committed'},200):
    shoreOperatorReply({ok:false,code:'shore-start-not-confirmed'},409)
  }catch{return shoreOperatorReply({ok:false,code:'shore-start-not-confirmed'},409)}
 }}
}
