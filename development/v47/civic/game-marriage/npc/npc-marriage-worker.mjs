import {profile,publicProfiles,decideNpcResponse} from './npc-romance-profiles.mjs';
const origin='https://xn--fjqs1p.shop', path='/api/world/npc-marriage-certificate';
const HOURS=60*60*1000, DAY=24*HOURS, now="CAST(unixepoch('subsec')*1000 AS INTEGER)", isoNow="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const dec=new TextDecoder('utf-8',{fatal:true}),enc=new TextEncoder();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ok=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin','X-Content-Type-Options':'nosniff'}});
const bad=(code,error,status)=>ok({ok:false,code,error},status);
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const primary=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const toISO=x=>Number.isSafeInteger(x)?new Date(x).toISOString():null;
const owner=async(req,db)=>{
 const c=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(c.length!==1||!/^__Host-xile_session=[a-zA-Z0-9_-]{43}$/.test(c[0]))return null;
 const digest=await hash(c[0].slice('__Host-xile_session='.length));
 const r=await db.prepare(`SELECT s.user_id id,p.public_uid+100000 ownUid FROM sessions s JOIN player_uids p ON p.user_id=s.user_id
 WHERE s.token_hash=? AND s.expires_at>${isoNow}`).bind(digest).first();
 return r?{...r,digest}:null;
};
async function parse(req){
 const reader=req.body?.getReader();if(!reader)return null;const b=new Uint8Array(750);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.byteLength>b.length){reader.cancel().catch(()=>{});return null;}b.set(value,n);n+=value.byteLength;}
 const x=JSON.parse(dec.decode(b.slice(0,n)));if(!x||typeof x.requestId!=='string'||!uuid.test(x.requestId)||!['apply','check','confirm','withdraw'].includes(x.action))return null;
 if(x.action==='apply')return Object.keys(x).sort().join(',')==='action,npcId,requestId'&&/^NPC-[0-9]{3}$/.test(x.npcId??'')?x:null;
 return Object.keys(x).sort().join(',')==='action,applicationId,requestId'&&typeof x.applicationId==='string'&&uuid.test(x.applicationId)?x:null;
 }catch{return null;}finally{reader.releaseLock();}
}
const activeSql="SELECT id,npc_id,issued_utc,source FROM xile_npc_marriage_certificate_v1 WHERE user_id=?";
const listSql="SELECT id,npc_id,stage,response,response_utc,consent_until FROM xile_npc_marriage_app_v1 WHERE user_id=? ORDER BY created_utc DESC,id DESC LIMIT 60";
async function view(db,a){
 const [r,v,busy]=await db.batch([db.prepare(activeSql).bind(a.id),db.prepare(listSql).bind(a.id),
 db.prepare("SELECT npc_id,COUNT(*) n FROM (SELECT npc_id FROM xile_npc_marriage_certificate_v1 UNION SELECT npc_id FROM xile_npc_marriage_app_v1 WHERE stage='consented' AND consent_until>CAST(unixepoch('subsec')*1000 AS INTEGER)) GROUP BY npc_id")]);
 if(![r,v,busy].every(x=>x.success))throw Error('registry-view');
 const active=r.results[0],p=x=>profile(x.npc_id)?.name??x.npc_id,held=new Set(busy.results.map(x=>x.npc_id));
 const applications=v.results.map(x=>({id:x.id,npcId:x.npc_id,name:p(x),stage:x.stage==='consented'&&x.consent_until<=Date.now()?'expired':x.stage,responseAt:toISO(x.response_utc),response:x.response,consentUntil:toISO(x.consent_until)}));
 return {ok:true,ownUid:a.ownUid,eligibleNpcs:publicProfiles().map(n=>({...n,availability:held.has(n.npcId)?'暂不接受新申请':n.availability})),applications,
  activeCertificate:active?{id:active.id,npcId:active.npc_id,name:p(active),issuedAt:toISO(active.issued_utc),stage:'issued',source:active.source}:null};
}
// Evidence comes from existing server conversation records. No transcript,
// player name, personal info, supplied affection score or chat text is used.
const evidenceSql=`SELECT count(DISTINCT CASE WHEN intent IN ('interest','reading','task','schedule','followup','recall') AND topic IS NOT NULL THEN substr(datetime(server_ms/1000,'unixepoch','+8 hours'),1,10)||':'||topic END) met,
 COUNT(DISTINCT CASE WHEN intent IN ('interest','reading','task','schedule','followup','recall') AND topic IS NOT NULL THEN substr(datetime(server_ms/1000,'unixepoch','+8 hours'),1,10) END) days,
 COUNT(DISTINCT CASE WHEN intent IN ('interest','reading','task','schedule','followup','recall') THEN topic END) topics,
 COALESCE(MAX(CASE WHEN topic=?3 AND intent IN ('interest','reading','task','schedule','followup','recall') THEN 1 ELSE 0 END),0) plan,
 COALESCE(SUM(CASE WHEN server_ms>=?5 AND intent IN ('boundary','privacy','pause') THEN 1 ELSE 0 END),0) boundary,
 (SELECT affinity FROM xile_conversation_turns WHERE actor_key=?1 AND npc_uid=?2 ORDER BY turn DESC LIMIT 1) affinity
 FROM xile_conversation_turns WHERE actor_key=?1 AND npc_uid=?2 AND server_ms>=?4`;
async function evidence(world,a,p){
 const actorKey=await hash(JSON.stringify(['xile:npc:actor:1',a.id])),clock=Date.now();
 const row=await world.prepare(evidenceSql).bind(actorKey,p.npcId,p.preferredTopic,clock-45*DAY,clock-3*DAY).first();
 if(!row||![row.met,row.days,row.topics,row.plan,row.boundary].every(Number.isSafeInteger))throw Error('familiarity-unavailable');
 return {eligible:true,actorKey,met:row.met,days:row.days,topics:row.topics,affinity:row.affinity??0,boundary:row.boundary,commonPlan:row.plan===1};
}
const save=`INSERT INTO xile_npc_marriage_op_v1(user_id,request_id,fingerprint,action,app_id,npc_id,eligible_at,outcome,answer,at)
 SELECT s.user_id,?3,?4,?5,?6,?7,?8,?9,?10,${now} FROM sessions s WHERE s.token_hash=?1 AND s.user_id=?2 AND s.expires_at>${isoNow}
 AND NOT EXISTS (SELECT 1 FROM xile_npc_marriage_op_v1 x WHERE x.user_id=s.user_id AND x.request_id=?3)`;
async function apply(db,world,a,x){
 const requestId=x.requestId.toLowerCase(),id=x.applicationId?.toLowerCase(),npc=x.npcId??null;
 const fp=await hash(JSON.stringify(['xile-npc-marriage/1',x.action,id??npc]));
 const prior=()=>db.prepare("SELECT fingerprint,app_id FROM xile_npc_marriage_op_v1 WHERE user_id=? AND request_id=?").bind(a.id,requestId).first();
 const finish=async(r,replayed)=>r.fingerprint===fp?ok({...await view(db,a),applicationId:r.app_id,replayed},replayed?200:201):bad('REQUEST_CONFLICT','此操作编号已用于另一项申请。',409);
 const p=await prior();if(p)return finish(p,true);
 let eligibleAt=null,outcome=null,answer=null;
 if(x.action==='apply'){
  const v=profile(npc);if(v?.adult!==true)return bad('NPC_NOT_ELIGIBLE','目前没有可受理的成年角色记录。',409);
  eligibleAt=Date.now()+v.reflectionMinutes*60000;
 }else{
  const row=await db.prepare("SELECT id,npc_id,stage,response_utc FROM xile_npc_marriage_app_v1 WHERE id=? AND user_id=?").bind(id,a.id).first();
  if(!row)return bad('APPLICATION_UNAVAILABLE','没有可操作的申请。',404);
  if(x.action==='check'){
   if(row.stage!=='pending')return ok({...await view(db,a),applicationId:id,replayed:true});
   if(row.response_utc>Date.now())return bad('NPC_STILL_CONSIDERING','对方还在考虑，尚未作答。',409);
   const candidate=profile(row.npc_id);
   if(candidate?.adult!==true)return bad('NPC_NOT_ELIGIBLE','目前没有可受理的成年角色记录。',409);
   const response=decideNpcResponse(candidate,await evidence(world,a,candidate));
   outcome=response.state;answer=response.response;
  }
 }
 let changed;try{
  const r=await db.prepare(save).bind(a.digest,a.id,requestId,fp,x.action,id??crypto.randomUUID(),npc,eligibleAt,outcome,answer).run();
  changed=r.meta?.changes===1;
 }catch(e){const m=String(e?.message??'');
  if(m.includes('xile-npc-marriage-unavailable'))return bad('APPLICATION_UNAVAILABLE','目前无法继续。请查看是否已有有效证书、待处理申请或仍在冷静期。',409);
  if(m.includes('xile-npc-marriage-state-changed'))return bad('STATE_CHANGED','申请状态已变化，请刷新查看。',409);
  throw e;
 }
 const r=await prior();return r?finish(r,!changed):bad('LOGIN_REQUIRED','请重新登录。',401);
}
export default {async fetch(req,env){
 const u=new URL(req.url);if(u.origin!==origin||u.pathname!==path||u.search||!['GET','POST'].includes(req.method))return bad('NOT_FOUND','找不到此游戏服务。',404);
 const from=req.headers.get('Origin'),site=req.headers.get('Sec-Fetch-Site');
 if((from&&from!==origin)||['cross-site','same-site'].includes(site)||(req.method==='POST'&&(from!==origin||!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')??''))))return bad('ORIGIN_DENIED','请求来源无效。',403);
 try{
  if(!env.ACCOUNTS?.prepare||!env.WORLD?.prepare)throw Error('registry-unavailable');
  const db=primary(env.ACCOUNTS),world=primary(env.WORLD),a=await owner(req,db);
  if(!a)return bad('LOGIN_REQUIRED','请先登录游戏。',401);
  if(req.method==='GET')return ok(await view(db,a));
  const x=await parse(req);if(!x)return bad('INVALID_ACTION','提交格式无效。',400);
  return await apply(db,world,a,x);
 }catch{return bad('REGISTRY_UNAVAILABLE','游戏登记暂时不可用，未确认任何新证书。',503);}
}};
