import {readBusSeatSessionBinding} from './world63-bus-seat-session-binding.mjs';

const routes=new Set(['/api/world/world63/society','/api/world/world63/society/apricot6-active-seat']);
const headers={'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'};
const fail=()=>Response.json({ok:false,code:'seat-session-unavailable'},{status:503,headers});

// Internal decorator for the already authenticated handlers, never a route
// registration. `scope` must be the same trusted role used to compute
// the response, never a newer role sampled after computing it. A handler may opt in only with its current server identity;
// if the binding cannot match, the original data is not released.
export async function withVerifiedBusSeatSession(request,response,db,scope,options){
 const path=new URL(request.url).pathname;
 if(request.method!=='GET'||new URL(request.url).search||!routes.has(path)||
    request.headers.get('X-Xile-Map-Mode')!=='national-63'||response?.status!==200)return response;
 const tag=await readBusSeatSessionBinding(request,db,scope,options).catch(()=>null);
 if(!tag)return fail();
 let body;
 try{body=await response.json()}catch{return fail()}
 if(!body||typeof body!=='object'||Array.isArray(body))return fail();
 if(path.endsWith('/society')){
  if(body.readOnly!==true||body.preview!==false||body.me?.cid!==scope.cid||body.me?.generation!==scope.generation)return fail();
 }else if(body.ok!==true||!['none','seated','riding','awaiting-exit','exit-blocked'].includes(body.state))return fail();
 const keep=new Headers(response.headers);
 for(const [name,value] of Object.entries(headers))keep.set(name,value);
 return Response.json({...body,seatSessionBinding:tag},{status:200,headers:keep});
}
