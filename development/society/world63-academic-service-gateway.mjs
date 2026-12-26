// Bind only to a new approved QA-only endpoint. Browser requests cannot
// supply a database, actor proof, price, world time, stock or appointment.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {academicScope} from './world63-academic-service-plan.mjs';
import {createAcademicService,academicOperations} from './world63-academic-service-owner.mjs';

export const academicServicePath='/api/world/world63/pop-academic-team';
const hidden=()=>Response.json({error:'独立职业试点未开放。'},{status:404,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'}});
function active(env){
 const db=env?.POP_ACADEMIC_TEAM_DB,uid=env?.WORLD63_POP_ACADEMIC_TEAM_UID;
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.XILE_DB?.prepare&&env.WORLD_CLOCK?.fetch&&
  db?.prepare&&db.batch&&!Object.keys(env).some(k=>k!=='POP_ACADEMIC_TEAM_DB'&&env[k]===db)&&
  env.WORLD63_POP_ACADEMIC_TEAM_ID===academicScope.pilotId&&env.WORLD63_POP_ACADEMIC_TEAM_EPOCH===academicScope.epoch&&
  env.WORLD63_POP_ACADEMIC_TEAM_ACTIVE===academicScope.mode&&typeof uid==='string'&&!!uid.trim();
}
export function academicPageEnabled(url,env,authenticatedUid){
 const q=url?.searchParams;
 return url?.pathname==='/open-world'&&q.getAll('pop-academic-team').length===1&&q.get('pop-academic-team')==='1'&&
  ![...q.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-academic-team')&&!!active(env)&&env.WORLD63_POP_ACADEMIC_TEAM_UID===authenticatedUid;
}
export function protectedAcademicService({enabled=false,authorize}={}){
 if(enabled!==true||typeof authorize!=='function')return async()=>hidden();
 const readView=db=>createAcademicService(db).view();
 const actions=Object.fromEntries(academicOperations.map(action=>[action,(db,_scope,input)=>
  createAcademicService(db).act({action,...input})]));
 return async(request,env)=>{
  const url=new URL(request.url),db=env?.POP_ACADEMIC_TEAM_DB;
  const uid=env?.WORLD63_POP_ACADEMIC_TEAM_UID;
  if(url.pathname!==academicServicePath||!active(env))return hidden();
  // Authorize against the original request. Pass only the separate DB to
  // the inherited exact-origin/map/method/body/UID and marker guards.
  const gateway=occupationPilotGateway({authorize:()=>authorize(request,env),readView,actions});
  url.pathname=occupationPilotPath;
  return gateway(new Request(url,request),{POP_PILOT_DB:db,WORLD63_POP_PILOT_ID:academicScope.pilotId,
   WORLD63_POP_PILOT_EPOCH:academicScope.epoch,WORLD63_POP_PILOT_ACTIVE:academicScope.mode,WORLD63_POP_PILOT_UID:uid});
 };
}
