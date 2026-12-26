// Runtime-neutral guard for an explicitly configured, isolated, non-player
// pilot. Never authorize by any client-supplied UID, CID, epoch or proof.
export const occupationPilotPath='/api/world/world63/pop-pilot';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(status,error,extra={})=>Response.json({error},{status,headers:{...headers,...extra}});
const hidden=()=>reply(404,'独立职业试点未开放。');
const scopePattern=/^[a-z0-9][a-z0-9.-]{0,79}$/;
const actionPattern=/^[a-z][a-z0-9-]{0,47}$/;
const requestPattern=/^[a-zA-Z0-9_-]{16,96}$/;
const own=(obj,key)=>Object.hasOwn(obj,key);

async function readMarker(db,pilotId,epoch){
 try{
  const row=await db.prepare(`SELECT pilot_id,epoch,mode FROM pop_pilot_meta
   WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1' AND (SELECT count(*) FROM pop_pilot_meta)=1
    AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table'
     AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))`)
   .bind(pilotId,epoch).first();
  return row?.pilot_id===pilotId&&row.epoch===epoch&&row.mode==='isolated-nonplayer-v1'
 }catch{return false}
}

// readView and performAction must return already redacted pilot-local public
// projections. No generic state dump; actions are registered server functions,
// not arbitrary commands. This guard never gives the adapter the formal DB.
export function occupationPilotGateway({authorize,readView,actions={}}={}){
 return async function fetchOccupationPilot(request,env){
  const url=new URL(request.url);
  if(url.pathname!==occupationPilotPath||env?.WORLD63_POP_PILOT_ACTIVE!=='isolated-nonplayer-v1')return hidden();
  const db=env.POP_PILOT_DB,pilotId=env.WORLD63_POP_PILOT_ID,epoch=env.WORLD63_POP_PILOT_EPOCH,allowed=env.WORLD63_POP_PILOT_UID;
  if(typeof authorize!=='function'||typeof readView!=='function'||!db?.prepare||db===env.XILE_DB||
     typeof allowed!=='string'||!allowed||typeof pilotId!=='string'||!scopePattern.test(pilotId)||typeof epoch!=='string'||!scopePattern.test(epoch))return hidden();
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply(403,'地图运行模式不匹配。');
  if(!['GET','POST'].includes(request.method))return reply(405,'请求方法不支持。',{Allow:'GET, POST'});
  if(url.search)return reply(400,'试点请求不接受查询参数。');
  if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||
     request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json'))return reply(403,'请在本站操作。');
  let uid;
  try{uid=await authorize(request,env)}catch{return hidden()}
  if(typeof uid!=='string'||uid!==allowed)return hidden();
  if(!await readMarker(db,pilotId,epoch))return hidden();
  // The runtime scope excludes UID, session token and formal DB bindings.
  const scope=Object.freeze({pilotId,epoch,mode:'isolated-nonplayer-v1'});
  try{
   if(request.method==='GET')return Response.json({pilot:await readView(db,scope)},{headers});
   const length=Number(request.headers.get('content-length')??0);
   if(!Number.isFinite(length)||length>2048)return reply(413,'试点请求过大。');
   const text=await request.text();
   if(new TextEncoder().encode(text).length>2048)return reply(413,'试点请求过大。');
   let body;try{body=JSON.parse(text)}catch{return reply(400,'无效命令。')}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.getPrototypeOf(body)!==Object.prototype||
      typeof body.action!=='string'||!actionPattern.test(body.action)||typeof body.requestId!=='string'||!requestPattern.test(body.requestId)||!own(actions,body.action)||
      typeof actions[body.action]!=='function')return reply(400,'无效命令。');
   // Each registered action gets only a bounded selector (no money, evidence,
   // actor, CID, epoch, revision or location supplied by the browser).
   if(Object.keys(body).some(k=>!['action','requestId','selection'].includes(k))||
      body.selection!==undefined&&(typeof body.selection!=='string'||!scopePattern.test(body.selection)))return reply(400,'无效命令。');
   const result=await actions[body.action](db,scope,{requestId:body.requestId,selection:body.selection??null});
   return Response.json({pilot:result},{headers});
  }catch{return reply(503,'独立职业试点暂不可用。')}
 }
}
