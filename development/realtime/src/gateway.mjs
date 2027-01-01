import {PATH} from './protocol.mjs';
import {regionKey,validGrant} from './access.mjs';

export const refuse=status=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});
// This is an adapter for the existing origin router. Never derive a trusted
// origin from Host, accept a query token, or forward cookies to a region.
export function realtimeRoute({authorize,dispatch,bounds,origin,enabled=()=>false,wall=Date.now}){
 return async function upgrade(request,env){
  const u=new URL(request.url);
  if(u.pathname!==PATH)return null;
  if(enabled(env)!==true)return refuse(404);
  if(request.method!=='GET'||u.search||u.hash||u.protocol!=='https:'||!origin||
    u.origin!==origin||request.headers.get('Origin')!==origin)return refuse(403);
  if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return refuse(426);
  try{
   const grant=await authorize(request,env);
   if([401,403,503].includes(grant))return refuse(grant);
   if(!validGrant(grant,bounds,wall()))return refuse(403);
   const {world,epoch,owner,alias,life,handle,expires,version,x,y,room,active,allowed,vehicle,canRide}=grant;
   return await dispatch(env,regionKey(grant,bounds),
    {world,epoch,owner,alias,life,handle,expires,version,x,y,room,active,allowed,vehicle,canRide});
  }catch{return refuse(503)}
 };
}
