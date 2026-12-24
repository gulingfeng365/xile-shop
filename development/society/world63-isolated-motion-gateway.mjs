// Optional same-origin boundary for the EXCLUSIVE isolated scene. Neither
// ordinary player credentials nor the ordinary game's coordinates cross it.
// Do not mount before separately approved dedicated isolated login, DB and
// binding provisioning. This module provides no account or session issuance.
const domain='isolated-motion-v1',prefix='/api/world/world63/isolated-motion-v1/';
const paths=new Map([[prefix+'motion','/api/world/world63/society/private-motion-pilot'],
 [prefix+'lake','/api/world/world63/lake'],[prefix+'continuous-walk','/api/world/world63/society/private-continuous-walk']]);
const internalOrigin='https://isolated-motion.internal';
const isolatedCookie='__Host-xile_isolated_session',innerCookie='__Host-xile_session';
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const validId=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/\s/.test(s);
const tokenOk=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,256}$/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const reply=(body,status)=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const fail=(code,status)=>reply({ok:false,code},status);
function cookie(req,name){
 const values=(req.headers.get('cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));
 const token=values.length===1?values[0].slice(name.length+1):null;
 return tokenOk(token)?token:null
}
async function sha(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('')
}
async function signed(secret,payload){
 const data=new TextEncoder(),key=await crypto.subtle.importKey('raw',data.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const value=await crypto.subtle.sign('HMAC',key,data.encode(JSON.stringify(payload)));
 return Array.from(new Uint8Array(value),b=>b.toString(16).padStart(2,'0')).join('')
}
const scopeOf=(secret,a)=>signed(secret,[domain,a.domain,a.uid,a.cid,a.generation]);
const receiptOf=(secret,nonce,scope,method,path,status,body)=>signed(secret,['isolated-binding-receipt-v1',nonce,scope,method,path,status,body]);
const nonceOk=n=>typeof n==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(n);
function ready(env,db,name){
 return db?.prepare&&validId(name)&&typeof env.WORLD63_ISOLATED_SCOPE_KEY==='string'&&
  env.WORLD63_ISOLATED_SCOPE_KEY.length>=32&&env.WORLD63_ISOLATED_SCOPE_KEY.length<=1024
}
async function authenticate(req,env,db,name,cookieName){
 if(!ready(env,db,name))return null;
 const token=cookie(req,cookieName);if(!token)return null;
 // One exact query: the private token must refer to the one actual
 // ordinary account, its immutable marker and the current life row.
 // No regular session or matching UID alone can authorize this.
 const row=await db.prepare(`SELECT m.domain,m.uid,m.cid,m.generation,
  json_extract(p.body,'$.cid') AS current_cid,
  COALESCE(json_extract(p.body,'$.generation'),1) AS current_generation,
  COALESCE(json_type(p.body,'$.deceased'),'null') AS deceased,
  COALESCE(json_extract(p.body,'$.lifeStatus'),'') AS life_status,
  COALESCE(json_extract(p.body,'$.incident.stage'),'') AS incident_stage
 FROM isolated_motion_identity m JOIN sessions s ON s.user_id=m.uid
 JOIN users u ON u.id=m.uid
 JOIN society_world w ON w.singleton=1
 JOIN society_entities p ON p.kind='people' AND p.entity_id=m.uid AND p.revision<=w.version
 WHERE m.singleton=1 AND m.domain=? AND s.token_hash=? AND s.expires_at>?
 AND (SELECT count(*) FROM users)=1
 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)`).bind(name,await sha(token),new Date().toISOString()).first();
 if(!row||row.domain!==name||!validId(row.uid)||!validId(row.cid)||!natural(row.generation)||!row.generation||
  row.current_cid!==row.cid||row.current_generation!==row.generation||row.deceased==='true'||
  row.life_status==='deceased'||row.incident_stage==='dead')return null;
 return {token,pilotScope:await scopeOf(env.WORLD63_ISOLATED_SCOPE_KEY,row)}
}
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const directions=new Set(['north','south','east','west']);
const route=s=>typeof s==='string'&&/^apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/.test(s);
function validIntent(msg,path){
 if(path.endsWith('/private-continuous-walk')){
  if(exact(msg,['op','request','direction','steps'])&&msg.op==='walkStart'&&
   typeof msg.request==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(msg.request)&&
   directions.has(msg.direction)&&natural(msg.steps)&&msg.steps>=1&&msg.steps<=64)return true;
  return exact(msg,['op','jobId'])&&['walkPause','walkStop','walkResume'].includes(msg.op)&&nonceOk(msg.jobId)
 }
 if(path.endsWith('/lake')){
  if(exact(msg,['op','sequence'])&&natural(msg.sequence)&&['help','disconnect'].includes(msg.op))return true;
  return exact(msg,['op','direction','sequence'])&&msg.op==='steer'&&
   (directions.has(msg.direction)||msg.direction==='hold')&&natural(msg.sequence)
 }
 if(exact(msg,['op'])&&['place','advance'].includes(msg.op))return true;
 if(!natural(msg?.sequence)||msg.sequence<1)return false;
 if(exact(msg,['op','direction','sequence'])&&msg.op==='step'&&directions.has(msg.direction))return true;
 return exact(msg,['op','route','sequence'])&&['wait','board'].includes(msg.op)&&route(msg.route)
}
async function bounded(stream,max){
 if(!stream)return null;
 const read=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,text='';
 try{for(;;){const {done,value}=await read.read();if(done)break;n+=value.byteLength;
  if(n>max){await read.cancel();return null}text+=decoder.decode(value,{stream:true})}
  return JSON.parse(text+decoder.decode())
 }catch{return null}
}
const taggable=(status,body)=>body&&((status>=200&&status<300&&body.ok===true)||
 (status===409&&body.ok===false&&body.code==='position-not-established'));
const bad=()=>fail('invalid-isolated-scope',403);
// The inner binding must authenticate independently using its OWN
// simulation DB and the same scoped secret. A wrong (even HTTP-successful)
// service cannot produce an accepted result merely by having a similar API.
export function withExclusiveIsolationProof(controller,env){
 return {async fetch(req){
  try{
   if(env.WORLD63_EXCLUSIVE_ROLLOUT!=='single-pilot-isolated-v1'||env.XILE_DB||
    new URL(req.url).origin!==internalOrigin||!pathsHas(new URL(req.url).pathname))return fail('not-open',404);
   const db=env.WORLD63_PRIVATE_SIM_DB,name=env.WORLD63_ISOLATED_SCENE_DOMAIN;
   const a=await authenticate(req,env,db,name,innerCookie);
   const nonce=req.headers.get('X-Xile-Isolated-Nonce');
   if(!a||!nonceOk(nonce)||req.headers.get('X-Xile-Expected-Pilot-Scope')!==a.pilotScope)return bad();
   const result=await controller.fetch(req);
   const after=await authenticate(req,env,db,name,innerCookie);
   if(!after||after.pilotScope!==a.pilotScope)return bad();
   const data=await bounded(result.body,16384);
   if(!data)return fail('invalid-owner-response',503);
   if(!taggable(result.status,data))return fail(typeof data.code==='string'?data.code:'isolated-rejected',result.status>=400?result.status:409);
   const tagged={...data,worldDomain:domain,pilotScope:a.pilotScope};
   const response=reply(tagged,result.status);
   response.headers.set('X-Xile-Isolated-Receipt',await receiptOf(env.WORLD63_ISOLATED_SCOPE_KEY,nonce,a.pilotScope,
    req.method,new URL(req.url).pathname,result.status,tagged));
   return response;
  }catch{return fail('isolated-unavailable',503)}
 }}
}
const pathsHas=p=>[...paths.values()].includes(p);
function permittedOrigin(env,req){
 const origin=env.WORLD63_ISOLATED_GATEWAY_ORIGIN;
 try{return new URL(origin).origin===origin&&new URL(origin).protocol==='https:'&&new URL(req.url).origin===origin}catch{return false}
}
// Standalone opt-in route middleware; unrelated ordinary routes pass through
// base. Only the isolated cookie is transformed into the inner cookie after
// successful local validation. No session is created or copied from formal.
export function withIsolatedMotionGateway(base){
 return {async fetch(req,env,ctx){
  try{
   const u=new URL(req.url),innerPath=paths.get(u.pathname);
   if(!innerPath)return u.pathname===prefix.slice(0,-1)||u.pathname.startsWith(prefix)?fail('not-open',404):base.fetch(req,env,ctx);
   if(env.WORLD63_ISOLATED_GATEWAY_ROLLOUT!=='owner-approved-v1')return fail('not-open',404);
   const db=env.WORLD63_GATEWAY_ISOLATED_DB,name=env.WORLD63_ISOLATED_SCENE_DOMAIN;
   if(!ready(env,db,name)||db===env.XILE_DB||!env.WORLD63_ISOLATED_MOTION?.fetch)return fail('isolated-unavailable',503);
   if(!permittedOrigin(env,req)||u.search||!['GET','POST'].includes(req.method)||
     req.headers.get('X-Xile-Map-Mode')!=='national-63'||req.headers.has('authorization'))return fail('invalid-request',400);
   if(req.method==='POST'&&(req.headers.get('origin')!==u.origin||
     req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'))return fail('invalid-origin',403);
   const a=await authenticate(req,env,db,name,isolatedCookie);
   if(!a)return fail('isolated-sign-in-required',401);
   const expected=req.headers.get('X-Xile-Pilot-Scope');
   if(expected!==null&&(!hex(expected)||expected!==a.pilotScope))return bad();
   let msg;
   if(req.method==='POST'){
    msg=await bounded(req.body,512);
    if(!validIntent(msg,innerPath))return fail('invalid-intent',400)
   }
   const nonce=crypto.randomUUID();
   const headers={'X-Xile-Map-Mode':'national-63','X-Xile-Expected-Pilot-Scope':a.pilotScope,
    'X-Xile-Isolated-Nonce':nonce,cookie:innerCookie+'='+a.token};
   if(msg){headers.origin=internalOrigin;headers['content-type']='application/json'}
   const result=await env.WORLD63_ISOLATED_MOTION.fetch(new Request(internalOrigin+innerPath,{
    method:req.method,headers,...(msg?{body:JSON.stringify(msg)}:{})}));
   const after=await authenticate(req,env,db,name,isolatedCookie);
   if(!after||after.pilotScope!==a.pilotScope)return bad();
   const data=await bounded(result.body,16384);
   if(!data)return fail('invalid-owner-response',503);
   if(!taggable(result.status,data))return fail(typeof data.code==='string'?data.code:'isolated-rejected',result.status>=400?result.status:409);
   if(data.worldDomain!==domain||data.pilotScope!==a.pilotScope||
     result.headers.get('X-Xile-Isolated-Receipt')!==await receiptOf(env.WORLD63_ISOLATED_SCOPE_KEY,nonce,a.pilotScope,
      req.method,innerPath,result.status,data))return fail('isolated-binding-mismatch',503);
   return reply(data,result.status)
  }catch{return fail('isolated-unavailable',503)}
 }}
}
