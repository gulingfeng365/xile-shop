const _xlCampusVocational=(()=>{const campusVocationalPath='/api/world/world63/pop-campus-vocational';
const campusVocationalMode='isolated-nonplayer-v1';
const campusPaths=Object.freeze({"/api/world/world63/pop-campus-kindergarten":0,"/api/world/world63/pop-campus-primary":1,"/api/world/world63/pop-campus-secondary-junior":2,"/api/world/world63/pop-campus-secondary-senior":3,"/api/world/world63/pop-campus-vocational":4,"/api/world/world63/pop-campus-research":5});
const campusIndex=url=>Object.hasOwn(campusPaths,url.pathname)?campusPaths[url.pathname]:null;
const isCampusPath=path=>Object.hasOwn(campusPaths,path);
const canCampusExpansion=env=>[0,1,2,3,5].every(n=>!!campusVocationalBinding(env,n));
function campusVocationalBinding(env,index=4){
 if(!Number.isInteger(index)||index<0||index>5)return null;
 const name='POP_CAMPUS_TEAM_'+index+'_DB',db=env?.[name],uid=env?.WORLD63_POP_CAMPUS_TEAM_UID;
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.XILE_DB?.prepare&&env.WORLD_CLOCK?.fetch&&
  db?.prepare&&db.batch&&!Object.keys(env).some(k=>k!==name&&env[k]===db)&&
  env.WORLD63_POP_CAMPUS_TEAM_ACTIVE===campusVocationalMode&&typeof uid==='string'&&!!uid.trim()?db:null;
}

const vocationalQaHost='qa1.xn--fjqs1p.shop',vocationalWriteProofs=new WeakMap();
const vocationalActions=new Set(['teacher-start','teacher-step','teacher-wait','teacher-checkin','learner-route','hold-shift','advance-work','settle-wage','begin','lesson','attend','answer','mark','practice','graduate']);
function vocationalQaUrl(url){return url.protocol==='https:'&&url.hostname===vocationalQaHost&&!url.port}
async function gateQaVocationalWrite(request,env,authorize){
 const url=new URL(request.url);
 const index=campusIndex(url);
 if(!vocationalQaUrl(url)||request.method!=='POST'||index===null||url.search!==''||
    request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json'||
    request.headers.get('X-Xile-Map-Mode')!=='national-63'||!campusVocationalBinding(env,index)||
    typeof authorize!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return {allowed:false};
 try{
  const uid=await authorize(request,env);
  if(typeof uid!=='string'||uid!==env.WORLD63_POP_CAMPUS_TEAM_UID||uid===env.XILE_OWNER_UID)return {allowed:false};
  const actor=await env.XILE_DB.prepare("SELECT u.id uid,u.username,CASE WHEN EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) THEN 1 ELSE 0 END admin FROM users u WHERE u.id=?").bind(uid).first();
  if(actor?.uid!==uid||actor.username!=='xile_qa_01'||actor.admin!==0)return {allowed:false};
  const n=Number(request.headers.get('content-length')??0);if(!Number.isFinite(n)||n>2048||n<0)return {allowed:false};
  const text=await request.clone().text();if(new TextEncoder().encode(text).length>2048)return {allowed:false};
  const body=JSON.parse(text);if(!body||Array.isArray(body)||typeof body!=='object'||Object.getPrototypeOf(body)!==Object.prototype||
    !vocationalActions.has(body.action)||typeof body.requestId!=='string'||!/^[a-zA-Z0-9_-]{16,96}$/.test(body.requestId))return {allowed:false};
  const keys=Object.keys(body).sort().join(',');
  if(body.action==='answer'?(keys!=='action,requestId,selection'||typeof body.selection!=='string'||!/^answer-(?:0|[1-9][0-9]?)$/.test(body.selection)):keys!=='action,requestId')return {allowed:false};
  const proof=Object.freeze({});vocationalWriteProofs.set(proof,{request,env,uid});
  return {allowed:true,proof};
 }catch{return {allowed:false}}
}
function campusVocationalPageEnabled(url,env,uid){
 const q=url?.searchParams;
 return !!url&&vocationalQaUrl(url)&&url.pathname==='/open-world'&&q.size===1&&q.getAll('pop-campus-vocational').length===1&&q.get('pop-campus-vocational')==='1'&&
  !!campusVocationalBinding(env)&&env.WORLD63_POP_CAMPUS_TEAM_UID===uid;
}
async function runCampusVocational(request,env,authorize,load,proof){
 const hidden=()=>Response.json({error:'独立职业培训试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
 const url=new URL(request.url),index=campusIndex(url);
 if(!vocationalQaUrl(url)||index===null||url.search!==''||!campusVocationalBinding(env,index))return hidden();
 try{
  let U;
  if(request.method==='POST'){
   const accepted=vocationalWriteProofs.get(proof);if(!accepted||accepted.request!==request||accepted.env!==env)return hidden();
   vocationalWriteProofs.delete(proof);U=accepted.uid;
  }else U=await authorize(request,env);
  if(typeof U!=='string'||U!==env.WORLD63_POP_CAMPUS_TEAM_UID)return hidden();
  if(index!==4&&request.method!=='POST'){
   if(U===env.XILE_OWNER_UID)return hidden();const actor=await env.XILE_DB.prepare("SELECT u.id uid,u.username,CASE WHEN EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) THEN 1 ELSE 0 END admin FROM users u WHERE u.id=?").bind(U).first();if(actor?.uid!==U||actor.username!=='xile_qa_01'||actor.admin!==0)return hidden();
  }
  const M=await load();url.pathname='/api/world/world63/pop-campus-team';url.search='?campus='+index;
  const result=await M.protectedCampusService({enabled:true,authorize:()=>U})(new Request(url,request),env);
  if(index===4)return result;const headers=new Headers(result.headers);headers.set('X-Xile-Campus-Index',String(index));return new Response(result.body,{status:result.status,headers});
 }catch{return Response.json({error:'职业培训试点暂不可用。'},{status:503,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}})}
}
async function campusTeamPageEnabled(url,env,uid){if(!campusVocationalPageEnabled(url,env,uid)||!canCampusExpansion(env)||uid===env.XILE_OWNER_UID)return false;try{const actor=await env.XILE_DB.prepare("SELECT u.id uid,u.username,CASE WHEN EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) THEN 1 ELSE 0 END admin FROM users u WHERE u.id=?").bind(uid).first();return actor?.uid===uid&&actor.username==='xile_qa_01'&&actor.admin===0}catch{return false}}
const campusTeamPaths=()=>Object.keys(campusPaths).filter(p=>p!==campusVocationalPath);
return {campusVocationalPageEnabled,runCampusVocational,gateQaVocationalWrite,isCampusPath,campusTeamPageEnabled,campusTeamPaths}})();