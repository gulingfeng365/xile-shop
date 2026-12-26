// New guarded pilot only, reuse approved UID + exact origin/mode/marker gate.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {communityScope} from './world63-health-service-community.mjs';
import {communityOperations,createCommunityOperator} from './world63-health-community-operator.mjs';
export const communityServicePath='/api/world/world63/pop-community-team';
const hidden=()=>Response.json({error:'独立职业试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'}});
function active(env){
 const db=env?.POP_COMMUNITY_TEAM_DB,uid=env?.WORLD63_POP_COMMUNITY_TEAM_UID;
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.XILE_DB?.prepare&&env.WORLD_CLOCK?.fetch&&
  db?.prepare&&db.batch&&!Object.keys(env).some(k=>k!=='POP_COMMUNITY_TEAM_DB'&&env[k]===db)&&
  env.WORLD63_POP_COMMUNITY_TEAM_ID===communityScope.pilotId&&env.WORLD63_POP_COMMUNITY_TEAM_EPOCH===communityScope.epoch&&
  env.WORLD63_POP_COMMUNITY_TEAM_ACTIVE===communityScope.mode&&typeof uid==='string'&&!!uid.trim();
}
export function communityPageEnabled(url,env,authenticatedUid){
 const q=url?.searchParams;
 return url?.pathname==='/open-world'&&q.getAll('pop-community-team').length===1&&q.get('pop-community-team')==='1'&&
  ![...q.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-community-team')&&!!active(env)&&env.WORLD63_POP_COMMUNITY_TEAM_UID===authenticatedUid;
}
export function protectedCommunityService({enabled=false,authorize}={}){
 if(enabled!==true||typeof authorize!=='function')return async()=>hidden();
 const readView=db=>createCommunityOperator(db).view();
 const actions=Object.fromEntries(communityOperations.map(action=>[action,(db,_scope,input)=>createCommunityOperator(db).act({action,...input})]));
 return async(request,env)=>{
  const url=new URL(request.url),db=env?.POP_COMMUNITY_TEAM_DB,uid=env?.WORLD63_POP_COMMUNITY_TEAM_UID;
  if(url.pathname!==communityServicePath||!active(env))return hidden();
  const gateway=occupationPilotGateway({authorize:()=>authorize(request,env),readView,actions});
  url.pathname=occupationPilotPath;
  return gateway(new Request(url,request),{POP_PILOT_DB:db,WORLD63_POP_PILOT_ID:communityScope.pilotId,
    WORLD63_POP_PILOT_EPOCH:communityScope.epoch,WORLD63_POP_PILOT_ACTIVE:communityScope.mode,WORLD63_POP_PILOT_UID:uid});
 };
}
