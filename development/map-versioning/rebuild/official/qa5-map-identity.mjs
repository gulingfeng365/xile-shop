// QA map entrance only. The existing private manufacturing scope is used
// solely as the already registered identity tuple, never as map permission.
// The separately approved, bounded release option owns this one host grant.
export const QA5_MAP_ORIGIN='https://qa5.xn--fjqs1p.shop';
// This one-time grant cannot outlive the specifically authorized window.
export const QA5_MAP_MAX_UNTIL=1798618239000;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const validTuple=x=>exact(x,['uid','cid','generation'])&&id(x.uid)&&id(x.cid)&&Number.isSafeInteger(x.generation)&&x.generation>0;
function identity(env){
 if(!id(env?.XILE_OWNER_UID)||typeof env?.WORLD63_QA_MANUFACTURING_SCOPE!=='string')return null;
 try{
  const x=JSON.parse(env.WORLD63_QA_MANUFACTURING_SCOPE);
  if(!exact(x,['qa1','qa5','factory','crossCityBuyer','localBuyer'])||
     x.factory!==7||x.crossCityBuyer!==18||x.localBuyer!==null&&![6,756].includes(x.localBuyer)||
     !validTuple(x.qa1)||!validTuple(x.qa5)||x.qa1.uid===x.qa5.uid||x.qa1.cid===x.qa5.cid||
     x.qa1.uid===env.XILE_OWNER_UID||x.qa5.uid===env.XILE_OWNER_UID)return null;
  return x.qa5;
 }catch{return null}
}
// Query only the currently authenticated exact account, never other rows;
// keep the original active-world and ordinary-role protections.
const currentSql=`SELECT u.id AS uid,
 CASE WHEN EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) THEN 1 ELSE 0 END admin,
 json_extract(p.body,'$.cid') cid,COALESCE(json_extract(p.body,'$.generation'),1) generation,
 json_extract(p.body,'$.health') health,json_extract(p.body,'$.deceased') deceased,
 json_extract(p.body,'$.lifeStatus') lifeStatus,json_extract(p.body,'$.suspended') suspended,
 json_extract(p.body,'$.incident') incident
 FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id
 CROSS JOIN society_world w WHERE u.id=?1 AND w.singleton=1
 AND p.revision<=w.version AND json_extract(w.body,'$.format')=2
 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND coalesce(json_extract(p.body,'$.deceased'),0)=0
 AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead'`;
export function qa5MapAuthorize(authorize,until,{now=Date.now}={}){
 return async(request,env)=>{
  const url=new URL(request.url),origin=request.headers.get('Origin');
  // The bounded deployment option is not supplied by the browser. Do not
  // replace a missing/expired grant with any prior occupational permission.
  const live=()=>Number.isSafeInteger(until)&&until<=QA5_MAP_MAX_UNTIL&&until>now();
  if(url.origin!==QA5_MAP_ORIGIN||!live()||
     origin!==null&&origin!==QA5_MAP_ORIGIN||request.method==='POST'&&origin!==QA5_MAP_ORIGIN||
     typeof authorize!=='function'||!env?.XILE_DB?.prepare)return null;
  try{
   const want=identity(env);if(!want)return null;
   const user=await authorize(request,env);
   if(user!==want.uid||user===env.XILE_OWNER_UID||!live())return null;
   const p=await env.XILE_DB.prepare(currentSql).bind(user).first();
   if(!live()||p?.uid!==want.uid||p.cid!==want.cid||p.generation!==want.generation||
      p.admin!==0||!Number.isFinite(p.health)||p.health<=0||
      p.deceased!==null&&p.deceased!==0||p.lifeStatus==='deceased'||
      p.suspended!==null&&p.suspended!==0||p.incident!==null)return null;
   // The original session is never synthesized and no scope data escapes.
   return user;
  }catch{return null}
 }
}
