import {pilotPanel} from './world63-pop-multi-service-panel.mjs';
import {byPath,visibleChoices,flagKey,uidKey,multiServiceMode,translate} from './world63-pop-multi-service-registry.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(status,body)=>Response.json(body,{status,headers});
const err=(status,code)=>reply(status,{ok:false,formal:false,code});
const hidden=()=>err(404,'not-available');
async function read(req){
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>768))throw 413;
 if(!req.body)throw 400;const r=req.body.getReader(),buf=new Uint8Array(768);let n=0;
 for(;;){const {done,value}=await r.read();if(done)break;if(value.length+n>buf.length){await r.cancel();throw 413}buf.set(value,n);n+=value.length}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)))}catch{throw 400}
}
// Dedicated owner functions receive only one private D1; they cannot initialize from HTTP.
// Physical D1 UUID isolation is separately verified against release metadata by the build gate.
export function multiServiceGateway({authorize,owners,panels}={}){
 return async(req,env)=>{
  const url=new URL(req.url),ui=url.pathname.endsWith('/ui'),m=byPath(ui?url.pathname.slice(0,-3):url.pathname);
  if(!m||!owners||!Object.hasOwn(owners,m.name)||typeof authorize!=='function'||env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env[flagKey(m)]!==multiServiceMode)return hidden();
  const db=env[m.db];if(!db?.batch||!db.prepare||!env.XILE_DB?.prepare||Object.entries(env).some(([k,v])=>k!==m.db&&v===db))return hidden();
  const accounts=m.roles.map(r=>env[uidKey(m,r)]);if(accounts.some(s=>typeof s!=='string'||!s.trim())||new Set(accounts).size!==accounts.length)return hidden();
  let uid;try{uid=await authorize(req,env)}catch{return hidden()}
  const role=m.roles[accounts.indexOf(uid)];if(!role)return hidden();
  if(ui){if(url.search||req.method!=='GET')return hidden();try{const v=await owners[m.name](db).get(role);return v?.ok===true&&v.formal===false?(panels?.[m.name]??pilotPanel)(m):hidden()}catch{return hidden()}}
  if(url.search||req.headers.get('X-Xile-Map-Mode')!=='national-63')return err(400,'invalid-context');
  if(req.method!=='GET'&&req.method!=='POST')return err(405,'unsupported-method');
  try{
   let intent=null;if(req.method==='POST'){
    if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json')return err(403,'same-origin-json-required');
    // The session alone selects the role. A panel may veto a stale action.
    const expected=req.headers.get('X-Xile-Expected-Role');
    if(expected!==null&&expected!==role)return err(409,'role-changed');
    let body;try{body=await read(req)}catch(n){return err(n===413?413:400,'bad-body')}
    intent=translate(m,role,body);if(!intent)return err(403,'action-not-admitted');
   }
   const owner=owners[m.name](db);
   const out=intent?await owner.action(intent,role):await owner.get(role);
   if(!out||out.formal!==false||out.ok!==true)return err(out?.ok===false?409:503,'pilot-action-unavailable');
   return reply(200,{ok:true,formal:false,synthetic:true,profession:m.name,role,actions:m.actions[role],choices:visibleChoices(m,role),view:out});
  }catch{return err(503,'pilot-unavailable')}
 };
}
