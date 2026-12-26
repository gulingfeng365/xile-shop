// Optional exact path for an independently activated host. No shared Worker
// changes here. The host injects its EXISTING authenticated server principal
// lookup and scene/attendance/identity readers, never browser request JSON.
import {openMediaDesk,MEDIA_SCOPE} from './world63-pop-media-desk.mjs';
export const mediaPath='/api/world/world63/pop-media-pilot';
const res=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
export function mediaGateway({authorize,owner}={}){
 return async(request,env)=>{
  const u=new URL(request.url);
  const error=(n,code)=>res(n,{ok:false,code,formal:false});
  if(u.pathname!==mediaPath||u.search||env?.WORLD63_POP_MEDIA_ACTIVE!==MEDIA_SCOPE.mode||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||typeof owner!=='function'||typeof authorize!=='function')return error(404,'unavailable');
  const db=env.POP_MEDIA_PILOT_DB;
  if(!db?.prepare||!env.XILE_DB?.prepare||Object.entries(env).some(([name,v])=>name!=='POP_MEDIA_PILOT_DB'&&v===db))return error(404,'unavailable');
  const accounts=[env.WORLD63_POP_MEDIA_REPORTER_UID,env.WORLD63_POP_MEDIA_EDITOR_UID,env.WORLD63_POP_MEDIA_READER_UID];
  if(!accounts.every(v=>typeof v==='string'&&v.length>0)||new Set(accounts).size!==3)return error(404,'unavailable');
  try{
   const uid=await authorize(request,env),role=accounts.indexOf(uid);if(role<0)return error(404,'unavailable');
   if(!['GET','POST'].includes(request.method))return error(405,'method');
   if(request.method==='POST'&&(request.headers.get('origin')!==u.origin||request.headers.get('content-type')?.split(';')[0]!=='application/json'))return error(403,'origin-or-type');
   const desk=openMediaDesk({...await owner(db,MEDIA_SCOPE),db,scope:MEDIA_SCOPE});
   if(request.method==='GET')return res(200,{ok:true,formal:false,published:await desk.latest()});
   const declared=request.headers.get('content-length');
   if(declared!==null&&(!/^\d{1,3}$/.test(declared)||Number(declared)>256))return error(413,'body');
   if(!request.body)return error(400,'body');
   const buf=new Uint8Array(256),reader=request.body.getReader();let used=0;
   for(;;){const {done,value}=await reader.read();if(done)break;if(used+value.length>buf.length){await reader.cancel();return error(413,'body')}buf.set(value,used);used+=value.length}
   let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,used)))}catch{return error(400,'body')}
   if(!body||Array.isArray(body)||typeof body!=='object')return error(400,'body');
   let out;if(role===0&&body.action==='listen'&&Object.keys(body).length===1)out=await desk.source();
   else if(role===0&&body.action==='file'&&Object.keys(body).length===2&&Object.hasOwn(body,'category')&&typeof body.category==='string')out=await desk.file(body.category);
   else if(role===1&&body.action==='review'&&Object.keys(body).length===1)out=await desk.review();
   else return error(403,'not-admitted');
   return res(out.ok?200:409,out);
  }catch{return error(503,'pilot-unavailable')}
 };
}
