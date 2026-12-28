import {nationalPilot,epoch,ownerPermit,openNationalD1} from './world63-pop-national-d1.mjs';
import {nationalPilotHTML,nationalPilotJS} from './world63-pop-national-panel.mjs';
export const nationalPath='/occupation-national-pilot';
const paths=[nationalPath,nationalPath+'/api',nationalPath+'/panel.js'];
export const nationalPathMatches=p=>paths.includes(p);
const noCache={'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const response=(body,status=200,headers={})=>new Response(body,{status,headers:{...noCache,...headers}});
const json=(data,status=200)=>response(JSON.stringify(data),status,{'Content-Type':'application/json; charset=utf-8'});
const hidden=()=>json({ok:false,error:'独立全国人口试点暂未开放。'},404);
async function command(req){
 try{
  if(!req.body)return null;const r=req.body.getReader();let arr=[],size=0;
  while(true){const q=await r.read();if(q.done)break;size+=q.value.length;if(size>512){await r.cancel();return null}arr.push(q.value)}
  const b=new Uint8Array(size);let i=0;for(const a of arr){b.set(a,i);i+=a.length}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
 }catch{return null}
}
export async function fetchNationalPopulationPilot(req,env,authorize){
 const u=new URL(req.url),uid=env?.WORLD63_POP_NATIONAL_UID,db=env?.POP_NATIONAL_DB;
 if(!paths.includes(u.pathname)||u.search||typeof uid!=='string'||!uid||uid.length>160||uid.trim()!==uid||env.WORLD63_POP_NATIONAL_ACTIVE!=='isolated-national-pop-v1'||
  env.WORLD63_POP_NATIONAL_ID!==nationalPilot||env.WORLD63_POP_NATIONAL_EPOCH!==epoch||!env.XILE_DB?.prepare||!db?.prepare||!db?.batch||
  Object.entries(env).some(([k,v])=>k!=='POP_NATIONAL_DB'&&v===db)||typeof authorize!=='function')return hidden();
 let user;try{user=await authorize(req,env)}catch{return hidden()}if(user!==uid)return hidden();
 if(u.pathname!==nationalPath+'/api'){
  if(req.method!=='GET')return json({ok:false},405);
  return u.pathname===nationalPath?response(nationalPilotHTML,200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}):
   response(nationalPilotJS,200,{'Content-Type':'application/javascript; charset=utf-8'});
 }
 const o=openNationalD1(db,{enabled:env.WORLD63_POP_NATIONAL_ACTIVE,pilot:nationalPilot,epoch},ownerPermit);
 if(!o)return hidden();
 let result;
 if(req.method==='GET')result=await o.read(ownerPermit);
 else if(req.method==='POST'){
  if(req.headers.get('origin')!==u.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')return json({ok:false,error:'请从本站页面操作。'},403);
  const c=await command(req);if(!c)return json({ok:false,error:'无效请求。'},400);result=await o.apply(c,ownerPermit);
 }else return json({ok:false},405);
 return json(result,result.ok?200:409);
}
