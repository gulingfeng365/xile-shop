// Default-off, thin server-only gateway. The caller binds an authentic
// account authorizer; no credentials, player mutation, client clock, proof,
// or lifecycle intent is accepted. This is not the ordinary world endpoint.
import {populationLifecycleD1PilotId as pilotId,populationLifecycleD1Epoch as epoch} from './world63-occupation-lifecycle-d1.mjs';
import {populationLifecycleClockMode as mode,populationLifecycleClockScope,approvedPopulationLifecycleClockOwner,
 openPopulationLifecycleClock} from './world63-occupation-lifecycle-clock.mjs';
export const populationLifecycleClockPath='/api/world63/occupation-lifecycle-pilot';
export const populationLifecycleOperatorRole='synthetic-population-clock-operator';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const response=(status,body,extra={})=>Response.json(body,{status,headers:{...headers,...extra}});
const hidden=()=>response(404,{ok:false,error:'独立人口生命周期试点未开放。'});
const validUid=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const requestId=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,72}$/.test(x);
async function readBounded(request){
 try{
  const len=request.headers.get('content-length');
  if(len!==null&&(!/^\d+$/.test(len)||Number(len)>512))return null;
  if(!request.body)return null;
  const reader=request.body.getReader();let length=0,parts=[];
  while(true){const r=await reader.read();if(r.done)break;length+=r.value.byteLength;
   if(length>512){await reader.cancel();return null}parts.push(r.value)}
  const bytes=new Uint8Array(length);let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
  const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===3&&body.op==='advance'&&
    requestId(body.requestId)&&Number.isSafeInteger(body.expectedRevision)&&body.expectedRevision>=0&&body.expectedRevision<=3?body:null;
 }catch{return null}
}
export function createPopulationLifecycleClockGateway({authorize}={}){
 if(typeof authorize!=='function')throw Error('trusted account authorizer required');
 return async function handle(request,env){
  const url=new URL(request.url),db=env?.POP_LIFECYCLE_DB,uid=env?.WORLD63_POP_LIFECYCLE_UID;
  if(url.pathname!==populationLifecycleClockPath||env?.WORLD63_POP_LIFECYCLE_ACTIVE!==mode||
    env?.WORLD63_POP_LIFECYCLE_ID!==pilotId||env?.WORLD63_POP_LIFECYCLE_EPOCH!==epoch||!validUid(uid)||
    !db?.prepare||!db?.batch||db===env.XILE_DB||db===env.POP_PILOT_DB||db===env.POP_CLINIC_PILOT_DB||db===env.POP_CLEANING_PILOT_DB||db===env.POP_MARKET_PILOT_DB)return hidden();
  if(url.search)return response(400,{ok:false,error:'不接受查询参数。'});
  if(!['GET','POST'].includes(request.method))return response(405,{ok:false,error:'请求方法不支持。'},{Allow:'GET, POST'});
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return response(403,{ok:false,error:'地图运行模式不匹配。'});
  if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||
    request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json'))return response(403,{ok:false,error:'请在本站操作。'});
  let principal;try{principal=await authorize(request,env)}catch{return hidden()}
  if(principal?.uid!==uid||principal.role!==populationLifecycleOperatorRole||principal.authenticated!==true)return hidden();
  let body;if(request.method==='POST'){body=await readBounded(request);if(!body)return response(400,{ok:false,error:'仅接受推进请求编号及当前版本。'});}
  const owner=await openPopulationLifecycleClock(db,{enabled:mode,pilotId,epoch},approvedPopulationLifecycleClockOwner);
  if(!owner)return hidden();
  const p=approvedPopulationLifecycleClockOwner;
  const result=request.method==='GET'?await owner.read(p):await owner.advance(body.requestId,body.expectedRevision,p);
  // Only operator DTOs; no raw member identities, account session or source
  // proof objects escape. Failures stay visibly pending or explicitly blocked.
  if(!result?.ok)return response(result?.reason==='clock-unavailable'?503:409,{ok:false,synthetic:true,formal:false,reason:result?.reason??'pilot-unavailable',pending:result?.pending===true});
  if(result.scope!==populationLifecycleClockScope||result.formal!==false||result.synthetic!==true)return hidden();
  return response(200,result);
 };
}

