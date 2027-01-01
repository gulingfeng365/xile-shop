// Bind only to a new approved QA-only endpoint. Browser requests cannot
// supply a database, actor proof, price, world time, stock or appointment.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {healthScope} from './world63-health-service-plan.mjs';
import {createHealthService,healthOperations} from './world63-health-service-owner.mjs';

export const healthServicePath='/api/world/world63/pop-health-team';
const hidden=()=>Response.json({error:'独立职业试点未开放。'},{status:404,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'}});
function active(env){
 const db=env?.POP_HEALTH_TEAM_DB,uid=env?.WORLD63_POP_HEALTH_TEAM_UID;
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.XILE_DB?.prepare&&env.WORLD_CLOCK?.fetch&&
  db?.prepare&&db.batch&&!Object.keys(env).some(k=>k!=='POP_HEALTH_TEAM_DB'&&env[k]===db)&&
  env.WORLD63_POP_HEALTH_TEAM_ID===healthScope.pilotId&&env.WORLD63_POP_HEALTH_TEAM_EPOCH===healthScope.epoch&&
  env.WORLD63_POP_HEALTH_TEAM_ACTIVE===healthScope.mode&&typeof uid==='string'&&!!uid.trim();
}
export function healthPageEnabled(url,env,authenticatedUid){
 const q=url?.searchParams;
 return url?.pathname==='/open-world'&&q.getAll('pop-health-team').length===1&&q.get('pop-health-team')==='1'&&
  ![...q.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-health-team')&&!!active(env)&&env.WORLD63_POP_HEALTH_TEAM_UID===authenticatedUid;
}
export function protectedHealthService({enabled=false,authorize}={}){
 if(enabled!==true||typeof authorize!=='function')return async()=>hidden();
 const readView=db=>createHealthService(db).view();
 const actions=Object.fromEntries(healthOperations.map(action=>[action,(db,_scope,input)=>
  createHealthService(db).act({action,...input})]));
 return async(request,env)=>{
  const url=new URL(request.url),db=env?.POP_HEALTH_TEAM_DB;
  const uid=env?.WORLD63_POP_HEALTH_TEAM_UID;
  if(url.pathname!==healthServicePath||!active(env))return hidden();
  // Authorize against the original request. Pass only the separate DB to
  // the inherited exact-origin/map/method/body/UID and marker guards.
  const gateway=occupationPilotGateway({authorize:()=>authorize(request,env),readView,actions});
  url.pathname=occupationPilotPath;
  return gateway(new Request(url,request),{POP_PILOT_DB:db,WORLD63_POP_PILOT_ID:healthScope.pilotId,
   WORLD63_POP_PILOT_EPOCH:healthScope.epoch,WORLD63_POP_PILOT_ACTIVE:healthScope.mode,WORLD63_POP_PILOT_UID:uid});
 };
}
