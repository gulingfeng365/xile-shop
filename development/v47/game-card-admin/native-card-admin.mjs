const DEST='/api/admin/game-financial-cards';
const HOST='xn--fjqs1p.shop';
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const out=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const receipt=`SELECT operator_uid,target_uid,action,kind,reason,'yuandan' AS bank_id FROM xile_game_card_admin_v1 WHERE request_id=?1
 UNION ALL SELECT operator_uid,target_uid,action,kind,reason,bank_id FROM xile_partner_game_card_admin_v1 WHERE request_id=?1`;
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.hostname!==HOST||url.pathname!==DEST)return out({error:'页面不存在。'},404);
 if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST',...headers}});
 if(req.headers.get('origin')!==url.origin)return out({error:'请求来源无效。'},403);
 const db=env.ACCOUNTS, owner=env.XILE_OWNER_UID;
 if(!db||!owner)return out({error:'站长银行卡管理尚未启用。'},503);
 const token=(req.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
 if(!token||token.length>512)return out({error:'请先登录。'},401);
 const now=new Date().toISOString(), digest=await hash(token);
 try{
   const me=await db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').bind(digest,now).first();
   if(!me)return out({error:'请先登录。'},401);
   if(me.user_id!==owner)return out({error:'只有超级管理员可以管理游戏银行卡和信用卡。'},403);
   if(Number(req.headers.get('content-length'))>4096)return out({error:'请求过大。'},413);
   let text;
   try{text=await req.text()}catch{return out({error:'请求内容无效。'},400)}
   if(text.length>4096)return out({error:'请求过大。'},413);
   let p;try{p=JSON.parse(text)}catch{return out({error:'请求内容无效。'},400)}
   const bank=p?.bankId;
   if(!['yuandan','wangxian','xueyang'].includes(bank))return out({error:'请选择原耽银行、忘羡银行或薛洋银行。'},400);
   const partner=bank!=='yuandan';
   const id=typeof p?.uid==='string'&&/^[1-9][0-9]{5,15}$/.test(p.uid)?Number(p.uid):0;
   const reason=typeof p?.reason==='string'?p.reason.trim():'';
   if(!['issue','revoke'].includes(p?.action)||!['bank','credit'].includes(p?.kind)||
    !Number.isSafeInteger(id)||id<=100000||!UUID.test(typeof p?.requestId==='string'?p.requestId:'')||
    !reason||[...reason].length>240||/[\p{Cc}\p{Cf}]/u.test(reason))return out({error:'请检查玩家 UID、卡种、操作与理由。'},400);
   const target=await db.prepare('SELECT p.user_id FROM player_uids p JOIN users u ON u.id=p.user_id WHERE p.public_uid=?').bind(id-100000).first();
   if(!target)return out({error:'找不到该游戏玩家。'},404);
   const requestId=p.requestId.toLowerCase();
   const prior=await db.prepare(receipt).bind(requestId).first();
   if(partner&&!prior&&!(await db.prepare('SELECT 1 AS found FROM xile_partner_game_bank_opening_v1 WHERE user_id=? AND bank_id=?').bind(target.user_id,bank).first()))
    return out({error:'玩家尚未开通该银行的账户。',code:'bank_not_open'},409);
   const last4=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0');
   const result=prior?null:partner?await db.prepare(`INSERT INTO xile_partner_game_card_admin_v1(request_id,operator_uid,target_uid,kind,action,reason,created_at,bank_id)
    SELECT ?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'),? FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(requestId,owner,target.user_id,p.kind,p.action,reason,bank,digest,owner).run():await db.prepare(`INSERT INTO xile_game_card_admin_v1(request_id,operator_uid,target_uid,kind,action,reason,created_at,last4)
    SELECT ?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'),? FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(requestId,owner,target.user_id,p.kind,p.action,reason,last4,digest,owner).run();
   const saved=prior??await db.prepare(receipt).bind(requestId).first();
   if(!saved)return out({error:'登录已失效，未改动游戏卡。'},401);
   if(saved.operator_uid!==owner||saved.target_uid!==target.user_id||saved.bank_id!==bank||saved.kind!==p.kind||saved.action!==p.action||saved.reason!==reason)
    return out({error:'请求编号已用于另一项操作。'},409);
   const current=partner?await db.prepare('SELECT action FROM xile_partner_game_card_admin_v1 WHERE target_uid=? AND bank_id=? AND kind=? ORDER BY seq DESC LIMIT 1').bind(target.user_id,bank,p.kind).first():await db.prepare('SELECT action FROM xile_game_card_admin_v1 WHERE target_uid=? AND kind=? ORDER BY seq DESC LIMIT 1').bind(target.user_id,p.kind).first();
   const replayed=!result?.meta?.changes;
   return out({ok:true,state:current?.action==='issue'?'issued':'revoked',kind:p.kind,uid:p.uid,bankId:bank,replayed,...(partner?{credentialOnly:true,spendingAvailable:false}:{})},replayed?200:201);
 }catch{return out({error:'游戏卡操作未确认，请以同一请求编号重试。'},503);}
}};
