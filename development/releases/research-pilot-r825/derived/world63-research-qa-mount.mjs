// Dedicated QA-only synthetic research pilot mount. Real session identity is
// supplied by the existing host; this never authorizes a production role.
import {researchGateway,researchPath} from './world63-pop-research-gateway.mjs';
const roles=Object.freeze({'qa1.xn--fjqs1p.shop':'researcher','qa5.xn--fjqs1p.shop':'reviewer'});
const mode='isolated-nonplayer-v1';
export const researchQaPath=researchPath;
export function researchQaRequestPath(request){const u=new URL(request.url);return [researchPath,researchPath+'/ui'].includes(u.pathname)&&u.search===''&&u.protocol==='https:'&&!u.port&&Object.hasOwn(roles,u.hostname)}
function binding(env,role){
 const a=env?.POP_RESEARCH_DB,formal=env?.XILE_DB,uid1=env?.WORLD63_POP_RESEARCH_RESEARCHER_UID,uid2=env?.WORLD63_POP_RESEARCH_REVIEWER_UID;
 if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_POP_RESEARCH_ACTIVE!==mode||
 !a?.prepare||!a?.batch||!formal?.prepare||a===formal||Object.entries(env).some(([k,v])=>k!=='POP_RESEARCH_DB'&&v===a)||
 typeof uid1!=='string'||!uid1.trim()||typeof uid2!=='string'||!uid2.trim()||uid1===uid2||uid1===env.XILE_OWNER_UID||uid2===env.XILE_OWNER_UID)return null;
 return role==='researcher'?uid1:uid2;
}
export async function runResearchQaPilot(request,env,authorize){
 if(!researchQaRequestPath(request)||typeof authorize!=='function')return null;
 const u=new URL(request.url),role=roles[u.hostname],expected=binding(env,role);
 if(!expected)return null;
 if(u.pathname.endsWith('/ui')&&request.method!=='GET')return null;
 if(!['GET','POST'].includes(request.method))return null;
 if(request.method==='POST'&&(request.headers.get('origin')!==u.origin||request.headers.get('content-type')!=='application/json'||request.headers.get('X-Xile-Map-Mode')!=='national-63'||request.headers.get('X-Xile-Research-Role')!==role))return null;
 try{
  const uid=await authorize(request,env);if(typeof uid!=='string'||uid!==expected)return null;
  const r=await env.XILE_DB.prepare('SELECT EXISTS(SELECT 1 FROM users WHERE id=?) AS present, EXISTS(SELECT 1 FROM shop_admins WHERE uid=?) AS admin').bind(uid,uid).first();
  if(r?.present!==1||r.admin!==0)return null;
  return await researchGateway({authorize:()=>uid})(request,env);
 }catch{return null}
}
