// Dedicated scope: six separately bound synthetic stores, no formal DB access.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {createCampusLive,liveSchoolScopes} from './world63-academic-campus-live.mjs';
export const campusServicePath='/api/world/world63/pop-campus-team';
const hidden=()=>Response.json({error:'独立学校试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'}});
const bound=(env,index)=>{
 if(!Number.isInteger(index)||index<0||index>5)return null;
 const db=env?.['POP_CAMPUS_TEAM_'+index+'_DB'],uid=env?.WORLD63_POP_CAMPUS_TEAM_UID,key='POP_CAMPUS_TEAM_'+index+'_DB';
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.XILE_DB?.prepare&&env.WORLD_CLOCK?.fetch&&
  db?.prepare&&db.batch&&!Object.keys(env).some(k=>k!==key&&env[k]===db)&&
  env.WORLD63_POP_CAMPUS_TEAM_ACTIVE==='isolated-nonplayer-v1'&&typeof uid==='string'&&uid.trim()?db:null;
};
export function campusPageEnabled(url,env,uid){
 const q=url?.searchParams;
 return url?.pathname==='/open-world'&&q.getAll('pop-campus-team').length===1&&q.get('pop-campus-team')==='1'&&
 ![...q.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-campus-team')&&liveSchoolScopes.some((_,i)=>bound(env,i))&&env.WORLD63_POP_CAMPUS_TEAM_UID===uid;
}
const actionsList=['teacher-start','teacher-step','teacher-wait','teacher-checkin','learner-route','hold-shift','advance-work','settle-wage','begin','lesson','attend','answer','mark','practice','graduate'];
export function protectedCampusService({enabled=false,authorize}={}){
 if(enabled!==true||typeof authorize!=='function')return async()=>hidden();
 return async(request,env)=>{
  const url=new URL(request.url);if(url.pathname!==campusServicePath||url.searchParams.getAll('campus').length!==1||[...url.searchParams.keys()].some(k=>k!=='campus')||!/^[0-5]$/.test(url.searchParams.get('campus')))return hidden();
  const index=Number(url.searchParams.get('campus')),scope=liveSchoolScopes[index],db=bound(env,index);
  if(!db)return hidden();
  const readView=d=>createCampusLive(d,scope).view();
  const actions=Object.fromEntries(actionsList.map(action=>[action,(d,_scope,input)=>createCampusLive(d,scope).act(action==="answer"?{action,...input}:{action,requestId:input.requestId})]));
  const gateway=occupationPilotGateway({authorize:()=>authorize(request,env),readView,actions});
  url.pathname=occupationPilotPath;url.search='';
  return gateway(new Request(url,request),{POP_PILOT_DB:db,WORLD63_POP_PILOT_ID:scope.pilotId,WORLD63_POP_PILOT_EPOCH:scope.epoch,
   WORLD63_POP_PILOT_ACTIVE:scope.mode,WORLD63_POP_PILOT_UID:env.WORLD63_POP_CAMPUS_TEAM_UID});
 };
}

