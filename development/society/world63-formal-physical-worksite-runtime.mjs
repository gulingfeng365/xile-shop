// Lazy independent national physical site feed. Shared map binding is injected
// from the one official public-services module; no additional map bundle.
import {readFormalPhysicalWorksites,physicalWorksiteReadAuthority} from './world63-formal-physical-worksite-read.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie'},deny=(reason,status)=>Response.json({ok:false,reason,writes:0},{status,headers});
let bindings=null;
const matches=(r,a)=>r?.ok===true&&r.worldVersion===a?.world?.version&&r.worldMs===a?.world?.processedMs;
// GET-only persisted-world authorization snapshot. The caller already resolved
// a current session through the original authorize function. Do not read the
// display clock or bank state for occupation/site catalog reads. No mutation
// owner receives this object; existing action authorization remains unchanged.
async function readCommittedOccupationReadAuthority(env,uid){
 if(typeof uid!=='string'||!uid||!env?.XILE_DB?.prepare)return null;
 try{
  const r=await env.XILE_DB.prepare(`SELECT u.id uid,w.version,json_extract(w.body,'$.now') processedMs
    FROM users u CROSS JOIN society_world w WHERE u.id=? AND w.singleton=1
    AND json_valid(w.body) AND json_extract(w.body,'$.format')=2
    AND json_type(w.body,'$.now')='integer'`).bind(uid).first();
  return r?.uid===uid&&Number.isSafeInteger(r.version)&&r.version>0&&Number.isSafeInteger(r.processedMs)&&r.processedMs>=0
   ?Object.freeze({ok:true,uid,world:Object.freeze({version:r.version,processedMs:r.processedMs})}):null;
 }catch{return null}
}
export async function fetchFormalPhysicalWorksites(request,env,{authorize,readAuthority,sharedMapBindings}={}){
 const u=new URL(request.url);
 if(u.pathname!=='/api/world/world63/society')return deny('route',404);
 if(request.method!=='GET')return deny('read-only',405);
 if(request.headers.get('X-Xile-Map-Mode')!=='national-63'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||!env.XILE_DB?.prepare)return deny('formal-scope',403);
 const q=u.searchParams,city=Number(q.get('city'));
 if(q.get('feed')!=='occupation-physical-worksites'||[...q.keys()].some(k=>!['feed','city'].includes(k)||q.getAll(k).length!==1)||!q.has('city')||!/^(0|[1-9][0-9]?)$/.test(q.get('city'))||city>62)return deny('query',400);
 try{const uid=await authorize?.(request,env);if(uid instanceof Response)return uid;if(typeof uid!=='string'||!uid)return deny('authentication',401);let auth=await readCommittedOccupationReadAuthority(env,uid);if(!auth?.ok||auth.uid!==uid)return deny('authority',409);
  if(!bindings)bindings=sharedMapBindings();if(!bindings)return deny('map-unavailable',503);
  let r=await readFormalPhysicalWorksites(env.XILE_DB,bindings,physicalWorksiteReadAuthority);
  if(!matches(r,auth)){if(!r?.ok||r.worldVersion<=auth.world.version)return deny('snapshot-unavailable',409);auth=await readCommittedOccupationReadAuthority(env,uid);if(auth?.uid!==uid||!matches(r,auth))return deny('head-changed',409)}
  return Response.json({ok:true,domain:'formal-physical-worksites-read-v1',worldVersion:r.worldVersion,worldMs:r.worldMs,all:r.all,sectors:r.sectors,cities:r.cities,selectedCity:r.cities[city],selectedCitySectors:r.citySectors[city],missingReasons:r.missingReasons,coverage:r.coverage,readOnly:true,snapshotTimeBasis:'committed-world-head',displayClockRequired:false,writes:0,authorizesPay:false,authorizesEmployment:false},{headers})
 }catch{return deny('read-unavailable',503)}
}
