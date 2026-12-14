// Exact-route nickname maintenance. This worker never writes users or sessions.
const ORIGIN='https://xn--fjqs1p.shop', PATH='/api/admin/player-nickname', COOKIE='__Host-xile_session';
const UID=/^[1-9][0-9]{5,15}$/u, UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MAX=8192;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','vary':'Cookie','x-content-type-options':'nosniff'};
const out=(o,s=200,more={})=>new Response(JSON.stringify(o),{status:s,headers:{...headers,...more}});
const fail=(error,s,extra)=>out({ok:false,error},s,extra);
const publicUID=v=>typeof v==='string'&&UID.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)>100000;
const same=(request,url)=>(!request.headers.has('Origin')||request.headers.get('Origin')===url.origin)&&!['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site'));
const getToken=(request)=>{
 const h=request.headers.get('Cookie')||'';if(h.length>8192)return null;
 const values=h.split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));
 if(values.length!==1)return null;
 const t=values[0].slice(COOKIE.length+1);
 return /^[A-Za-z0-9_-]{43}$/.test(t)?t:null;
};
async function sha256(s){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function readData(request){
 if((request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||Number(request.headers.get('Content-Length'))>MAX||!request.body)return null;
 const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});let len=0,txt='';
 try{for(;;){const r=await reader.read();if(r.done)break;len+=r.value.length;if(len>MAX){await reader.cancel();return null;}txt+=decoder.decode(r.value,{stream:true});}return JSON.parse(txt+decoder.decode());}catch{return null;}
}
export function parseInput(x){
 if(!x||Array.isArray(x)||Object.keys(x).sort().join(',')!=='nickname,reason,requestId,uid'||!publicUID(x.uid)||typeof x.nickname!=='string'||typeof x.reason!=='string'||typeof x.requestId!=='string'||!UUID.test(x.requestId))return null;
 const nickname=x.nickname.trim().toLowerCase(),reason=x.reason.trim().normalize('NFC');
 if(!/^[a-z0-9_]{3,20}$/u.test(nickname)||!reason||[...reason].length>200||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(reason))return null;
 return {uid:x.uid,nickname,reason,requestId:x.requestId};
}
const identity='SELECT i.public_uid AS uid, i.display_nickname AS nickname FROM xile_player_display_identity i';
const priorSQL='SELECT operator_id,target_public_uid,new_nickname,reason FROM xile_player_display_name_audit WHERE request_id=?';
const AUTH='SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime(\'%Y-%m-%dT%H:%M:%fZ\',\'now\')';
export const CHANGE=`INSERT INTO xile_player_display_name_audit
(request_id,operator_id,target_id,target_public_uid,old_nickname,new_nickname,reason,changed_at)
SELECT ?1,s.user_id,i.user_id,i.public_uid,i.display_nickname,?2,?3,strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM sessions s JOIN users owner ON owner.id=s.user_id JOIN player_uids p ON p.public_uid=CAST(?4 AS INTEGER)-100000 JOIN xile_player_display_identity i ON i.user_id=p.user_id
WHERE s.token_hash=?5 AND s.user_id=?6 AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND i.user_id<>s.user_id
  AND NOT EXISTS(SELECT 1 FROM xile_player_display_name_audit a WHERE a.request_id=?1)
RETURNING new_nickname AS nickname`;
function priorResult(row,x,owner){
 if(!row)return null;
 if(row.operator_id!==owner||row.target_public_uid!==x.uid||row.new_nickname!==x.nickname||row.reason!==x.reason)return fail('此操作编号已用于另一项请求。',409);
 return out({ok:true,nickname:row.new_nickname});
}
export async function route(request,env){
 const u=new URL(request.url);
 if(u.pathname!==PATH||u.origin!==ORIGIN)return fail('未找到接口。',404);
 if(!['GET','POST'].includes(request.method))return fail('不支持此请求方式。',405,{allow:'GET, POST'});
 if(!same(request,u)||(request.method==='POST'&&(request.headers.get('Origin')!==ORIGIN||u.search)))return fail('请求来源无效。',403);
 const token=getToken(request);if(!token)return fail('请先登录。',401);
 if(!env.XILE_DB||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return fail('昵称服务未就绪。',503);
 const db=typeof env.XILE_DB.withSession==='function'?env.XILE_DB.withSession('first-primary'):env.XILE_DB;
 try{
  const hash=await sha256(token),auth=()=>db.prepare(AUTH).bind(hash).first();
  const caller=await auth();if(!caller)return fail('请先登录。',401);
  const owner=env.XILE_OWNER_UID, isOwner=caller.id===owner;
  if(request.method==='GET'){
   const qs=[...u.searchParams],requested=qs[0]?.[1];
   if(qs.length>1||qs.length===1&&(qs[0][0]!=='uid'||!publicUID(requested)))return fail('玩家 UID 无效。',400);
   if(requested&&!isOwner)return fail('仅站长可以按 UID 核对他人昵称。',403);
   const profile=requested?await db.prepare(identity+' WHERE i.user_id=(SELECT user_id FROM player_uids WHERE public_uid=CAST(? AS INTEGER)-100000)').bind(requested).first():await db.prepare(identity+' WHERE i.user_id=?').bind(caller.id).first();
   return profile?out({ok:true,uid:profile.uid,nickname:profile.nickname}):fail('找不到该玩家。',404);
  }
  if(!isOwner)return fail('只有超级管理员可以修改其他玩家的昵称。',403);
  const x=parseInput(await readData(request));
  if(!x)return fail('请输入有效玩家 UID、3–20 位字母／数字／下划线昵称，以及 200 字以内的原因。',400);
  const previous=()=>db.prepare(priorSQL).bind(x.requestId).first();
  const seen=priorResult(await previous(),x,owner);if(seen)return seen;
  let changed;
  try{changed=await db.prepare(CHANGE).bind(x.requestId,x.nickname,x.reason,x.uid,hash,owner).first();}
  catch(e){
   if(String(e?.message??e).includes('nickname_name_unavailable'))return fail('该昵称不可用。',409);
   if(String(e?.message??e).includes('nickname_target_changed'))return fail('玩家资料已变化，请刷新后重试。',409);
   const raced=priorResult(await previous(),x,owner);if(raced)return raced;
   return fail('未能保存昵称，请稍后重试。',503);
  }
  if(changed)return out({ok:true,nickname:changed.nickname});
  const raced=priorResult(await previous(),x,owner);if(raced)return raced;
  if(!(await auth()))return fail('登录状态已失效。',401);
  const match=await db.prepare('SELECT user_id FROM player_uids WHERE public_uid=CAST(? AS INTEGER)-100000').bind(x.uid).first();
  if(match?.user_id===caller.id)return fail('这里不能修改自己的昵称。',409);
  return fail('找不到该玩家。',404);
 }catch{return fail('昵称服务暂时不可用。',503);}
}
export default {fetch:route};
