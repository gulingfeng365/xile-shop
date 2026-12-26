// Optional, default-deny, two-account manufacturing acceptance gate.
// This module is not an authorization to change WAF or production settings.
// Call at the existing official world gateway before ANY QA-domain mutation;
// production main-domain requests remain on the original route and checks.
const QA_SUFFIX='.xn--fjqs1p.shop';
const HOST1='qa1'+QA_SUFFIX,HOST5='qa5'+QA_SUFFIX;
const qaHosts=new Set(Array.from({length:6},(_,i)=>'qa'+(i+1)+QA_SUFFIX));
const bodyPath='/api/world/world63/society',presencePath=bodyPath+'/presence';
const FLAG='owner-approved-qa-manufacturing-v1';
const ordinary=(x)=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fields=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k));
const exact=(x,keys)=>fields(x,keys)&&Object.keys(x).length===keys.length;
const deny=(status=403)=>Response.json({error:'该独立验收入口未获准此项写入',code:'qa-manufacturing-scope-required'},{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}});
const permit=()=>({handled:true,allowed:true});
const restricted=response=>({handled:true,allowed:false,response});
function scoped(env){
 if(env?.WORLD63_QA_MANUFACTURING_ACTIVE!==FLAG||typeof env?.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return null;
 try{
  const x=JSON.parse(env.WORLD63_QA_MANUFACTURING_SCOPE);
  if(!exact(x,['qa1','qa5','factory','crossCityBuyer','localBuyer'])||x.factory!==7||x.crossCityBuyer!==18||
    x.localBuyer!==null&&![6,756].includes(x.localBuyer))return null;
  for(const k of ['qa1','qa5'])if(!exact(x[k],['uid','cid','generation'])||!ordinary(x[k].uid)||!ordinary(x[k].cid)||!nat(x[k].generation)||x[k].generation<1||x[k].uid===env.XILE_OWNER_UID)return null;
  if(x.qa1.uid===x.qa5.uid||x.qa1.cid===x.qa5.cid)return null;
  return x;
 }catch{return null}
}
function currentIdentityValid(p,want,role){
 if(p?.uid!==want.uid||p.cid!==want.cid||p.generation!==want.generation||
  p.admin!==0||(p.deceased!==null&&p.deceased!==0)||p.lifeStatus==='deceased'||p.health===0||(p.suspended!==null&&p.suspended!==0)||p.incident!==null)return false;
 return (p.firm===null&&p.role===null)||(p.firm===7&&p.role===role)
}
function validQuery(url){
 const entries=[...url.searchParams.keys()];if(url.pathname===presencePath)return entries.length===0;
 if(!entries.length)return true;
 if(entries.length!==1||entries[0]!=='crew')return false;
 const v=url.searchParams.get('crew');
 return /^0,(0|[1-9][0-9]?)$/.test(v)&&Number(v.split(',')[1])<=62
}
function presenceAllowed(b){
 if(exact(b,['leave']))return b.leave===true;
 if(!fields(b,['room','x','y','vehicle','driving','directing','parkingDriving','emote','item','playing']))return false;
 return ordinary(b.room)&&nat(b.x)&&nat(b.y)&&b.vehicle===false&&b.driving===false&&b.directing===false&&
  (b.parkingDriving===undefined||b.parkingDriving===false)&&
  (b.item===undefined||b.item==='')&&(b.playing===undefined||b.playing===false)&&
  (b.emote===undefined||b.emote===null||typeof b.emote==='string'&&b.emote.length<=64)
}
function operationAllowed(b,p,role,scope){
 if(!obj(b)||!uuid(b.request)||!ordinary(b.type))return false;
 const basic=['type','request'],assigned=p.firm===7&&p.role===role,empty=p.firm===null&&p.role===null;
 const lot=x=>ordinary(x)&&x.startsWith('lot:7:');
 if(b.type==='pulse')return exact(b,basic);
 if(b.type==='stride')return exact(b,[...basic,'run'])&&typeof b.run==='boolean';
 if(b.type==='exam'){
  if(!empty)return false;
  if(b.firm!==7)return false;
  if(b.op==='begin')return exact(b,[...basic,'op','firm','role'])&&b.role===role;
  if(b.op==='answer')return exact(b,[...basic,'op','firm','role','answer','ticket'])&&b.role===role&&nat(b.answer)&&b.answer<=8&&nat(b.ticket)&&b.ticket>0;
  if(b.op==='cancel')return exact(b,[...basic,'op','firm'])&&(p.examFirm===null||p.examFirm===7&&p.examRole===role);
  return false
 }
 if(b.type==='apply')return (empty||assigned)&&exact(b,[...basic,'firm','role'])&&b.firm===7&&b.role===role;
 if(!assigned)return false;
 if(['start','pay','quit'].includes(b.type))return exact(b,basic);
 if(b.type==='duty'){
  if(role===0)return b.op==='manufacturing-batch'&&exact(b,[...basic,'op']);
  if(role!==2||!lot(b.lotId))return false;
  if(b.op==='manufacturing-inspect'||b.op==='manufacturing-freight-cancel')return exact(b,[...basic,'op','lotId']);
  return b.op==='manufacturing-freight-offer'&&exact(b,[...basic,'op','lotId','buyerFirm'])&&b.buyerFirm===scope.crossCityBuyer
 }
 if(b.type==='deliver')return role===0&&scope.localBuyer!==null&&b.op==='manufacturing-ship'&&lot(b.lotId)&&b.firm===scope.localBuyer&&exact(b,[...basic,'op','lotId','firm']);
 return false
}
export async function gateQaManufacturingWrite(req,env,authorize){
 const url=new URL(req.url);
 if(!qaHosts.has(url.hostname)||['GET','HEAD'].includes(req.method))return {handled:false};
 // No other write paths or QA hosts, even if edge protection is accidentally broadened.
 if(req.method!=='POST'||url.protocol!=='https:'||url.port||![HOST1,HOST5].includes(url.hostname)||![bodyPath,presencePath].includes(url.pathname)||!validQuery(url))return restricted(deny());
 if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json'||req.headers.get('X-Xile-Map-Mode')!=='national-63')return restricted(deny());
 const scope=scoped(env),key=url.hostname===HOST1?'qa1':'qa5',role=key==='qa1'?0:2,want=scope?.[key];
 if(!scope||!want||typeof authorize!=='function'||!env.XILE_DB?.prepare)return restricted(deny());
 try{
  const uid=await authorize(req,env);
  if(uid instanceof Response)return restricted(uid);
  if(uid!==want.uid||uid===env.XILE_OWNER_UID)return restricted(deny());
  const p=await env.XILE_DB.prepare(`SELECT u.id uid,u.username,CASE WHEN EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) THEN 1 ELSE 0 END admin,
   json_extract(p.body,'$.cid') cid,COALESCE(json_extract(p.body,'$.generation'),1) generation,
   json_extract(p.body,'$.firm') firm,json_extract(p.body,'$.role') role,json_extract(p.body,'$.health') health,
   json_extract(p.body,'$.deceased') deceased,json_extract(p.body,'$.lifeStatus') lifeStatus,json_extract(p.body,'$.suspended') suspended,
   json_extract(p.body,'$.incident') incident,json_extract(p.body,'$.exam.firm') examFirm,json_extract(p.body,'$.exam.role') examRole
   FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=?`).bind(uid).first();
  if(p?.username!==(key==='qa1'?'xile_qa_01':'xile_qa_05')||!currentIdentityValid(p,want,role))return restricted(deny());
  const text=await req.clone().text();
  if(text.length>8192)return restricted(deny(413));
  let b;try{b=JSON.parse(text)}catch{return restricted(deny(400))}
  if(!(url.pathname===presencePath?presenceAllowed(b):operationAllowed(b,p,role,scope)))return restricted(deny());
  return permit()
 }catch{return restricted(deny(503))}
}
