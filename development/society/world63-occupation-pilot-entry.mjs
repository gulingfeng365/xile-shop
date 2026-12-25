// Worker-only entry. No listener, DB bootstrap or map construction at import.
// Main Worker calls the lazy gateway for the pilot path only.
import {createOccupationPilotRuntime} from './world63-occupation-pilot-runtime.mjs';
import {occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {readTrialCity2ApprovedConfig,prepareTrialCity2Bootstrap} from './world63-occupation-trial-city2-bootstrap.mjs';
export {createOccupationPilotRuntime,readTrialCity2ApprovedConfig};
export function occupationPilotBuildScope(){
 const p=occupationCapacityPlan();
 return {formal:false,scope:p.scope,cities:p.cities.length,districts:p.cities.reduce((n,c)=>n+c.occupations[0].districts.length,0),population:p.totalPopulation};
}
// The reproducible build verifies bootstrap geometry in a separate compiler pass,
// then embeds only the approved immutable manifest. Source-level Node/QA imports
// without that lexical build constant still perform the original validation.
const compiledPrepared=typeof __XILE_POP_RUNTIME_MANIFEST__==='undefined'?null:__XILE_POP_RUNTIME_MANIFEST__;
const enableAcademicPayroll=typeof __XILE_POP_ENABLE_ACADEMIC_PAYROLL__==='boolean'&&__XILE_POP_ENABLE_ACADEMIC_PAYROLL__===true;
const mode='isolated-nonplayer-v1';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(status,error,extra={})=>Response.json({error},{status,headers:{...headers,...extra}});
const hidden=()=>reply(404,'独立职业试点未开放。');
const validScopeId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9.-]{0,79}$/.test(x);
// Trusted local gate before the only expensive packaged-map preparation. The actual
// runtime repeats its authoritative marker guard per action; this early check never
// substitutes for the transaction and is performed only before the lazy factory exists.
async function markerAdmitted(db,pilotId,epoch){
 try{
  const r=await db.prepare(`SELECT pilot_id,epoch,mode FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1'
   AND (SELECT count(*) FROM pop_pilot_meta)=1 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table'
    AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))`)
   .bind(pilotId,epoch).first();
  return r?.pilot_id===pilotId&&r.epoch===epoch&&r.mode===mode;
 }catch{return false}
}
export function createTrialCity2OccupationPilotGateway({authorize,readPilotClock}={}){
 if(typeof authorize!=='function')throw TypeError('trusted pilot authorizer required');
 let gateway;
 // A request is handed to the existing runtime only after real authorization.
 // Weak keys and finally cleanup prevent stale/parallel preauthorization reuse.
 const preauthorized=new WeakMap();
 return async function trialCity2OccupationPilot(request,env){
  const url=new URL(request.url),db=env?.POP_PILOT_DB,pilotId=env?.WORLD63_POP_PILOT_ID,epoch=env?.WORLD63_POP_PILOT_EPOCH,allowed=env?.WORLD63_POP_PILOT_UID;
  if(url.pathname!==occupationPilotPath||env?.WORLD63_POP_PILOT_ACTIVE!==mode||
    !db?.prepare||db===env.XILE_DB||!allowed||typeof allowed!=='string'||
    !validScopeId(pilotId)||!validScopeId(epoch)||pilotId!==readTrialCity2ApprovedConfig().approvalId)return hidden();
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply(403,'地图运行模式不匹配。');
  if(!['GET','POST'].includes(request.method))return reply(405,'请求方法不支持。',{Allow:'GET, POST'});
  if(url.search)return reply(400,'试点请求不接受查询参数。');
  if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||
    request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json'))return reply(403,'请在本站操作。');
  let uid;try{uid=await authorize(request,env)}catch{return hidden()}
  if(typeof uid!=='string'||uid!==allowed)return hidden();
  if(!gateway){
   if(!await markerAdmitted(db,pilotId,epoch))return hidden();
   // Independent geometry/manifest validation, no D1 writes or civil bootstrap.
   if(!gateway){
   const prepared=compiledPrepared??prepareTrialCity2Bootstrap();
   if(!prepared.ok||prepared.scope.pilotId!==pilotId||prepared.scope.epoch!==epoch||prepared.scope.mode!==mode)return hidden();
   const manifest={...prepared.scope,syntheticOnly:true,formal:false,localIds:prepared.proofs.map(p=>p.localId),policy:prepared.manifest,
     modelCopyDistrictId:prepared.modelCopyDistrictId,physicalMapWorksite:prepared.physicalMapWorksite,
     sourceRef:prepared.sourceRef,warning:prepared.warning};
   gateway=createOccupationPilotRuntime({authorize:r=>preauthorized.get(r),manifest,readPilotClock,enableAcademicPayroll});
   }
  }
  preauthorized.set(request,uid);
  try{
   const response=await gateway(request,env);
   if(response.status!==200)return response;
   const h=new Headers(response.headers);
   h.set('X-Xile-Pilot-Manifest',compiledPrepared?'embedded-build-v1':'runtime-verified-v1');
   return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});
  }finally{preauthorized.delete(request)}
 };
}
