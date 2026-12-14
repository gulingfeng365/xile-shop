const ORIGIN='https://xn--fjqs1p.shop',PATH='/api/admin/game-marriage-certificates',NOW="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const UID=/^[1-9][0-9]{5,12}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,HEX=/^[0-9a-f]{64}$/;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const hex=z=>Array.from(new Uint8Array(z),b=>b.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const out=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin','X-Content-Type-Options':'nosniff'}});
const fail=(code,error,status)=>out({ok:false,code,error},status);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys;
const uid=x=>['string','number'].includes(typeof x)&&UID.test(String(x))&&Number(x)>100000?Number(x):null;
const validRef=x=>typeof x==='string'&&UUID.test(x);
const actor=async(req,db,owner)=>{
 const values=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(values.length!==1||!/^__Host-xile_session=[a-zA-Z0-9_-]{43}$/.test(values[0]))return null;
 const digest=await hash(values[0].slice('__Host-xile_session='.length));
 const r=await db.prepare(`SELECT s.user_id id FROM sessions s JOIN users u ON u.id=s.user_id
 WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>${NOW}`).bind(digest,owner).first();
 return r?.id===owner?{id:r.id,digest}:null;
};
async function body(req){
 const r=req.body?.getReader();if(!r)return null;const buf=new Uint8Array(2400);let n=0;
 try{for(;;){const {done,value}=await r.read();if(done)break;if(n+value.byteLength>buf.length){r.cancel().catch(()=>{});return null;}buf.set(value,n);n+=value.byteLength;}return JSON.parse(dec.decode(buf.slice(0,n)));}catch{return null;}finally{r.releaseLock();}
}
const identitySQL=`SELECT p.public_uid+100000 AS uid, coalesce(d.nickname,'玩家 '||(p.public_uid+100000)) AS nickname, m.certificate_id AS activeCertificateId
 FROM player_uids p JOIN users u ON u.id=p.user_id LEFT JOIN xile_player_display_names d ON d.user_id=p.user_id
 LEFT JOIN xile_marriage_member_v1 m ON m.user_id=p.user_id
 WHERE (p.public_uid=?1-100000 OR d.nickname=?2 COLLATE NOCASE OR u.username=?2 COLLATE NOCASE) LIMIT 2`;
const wire=(first,second,pair,seen)=>enc.encode(JSON.stringify(['xile-game-marriage-admin-lookup/1',first,second,pair,seen]));
const key=actor=>crypto.subtle.importKey('raw',bytes(actor.digest),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const name=x=>typeof x==='string'&&x.trim().length>=1&&x.trim().length<=32&&!/[\p{Cc}\p{Cf}]/u.test(x)?x.trim():null;
async function lookup(db,owner,x){
 const a=name(x.first),b=name(x.second);
 if(!a||!b)return fail('LOOKUP_FORMAT','请填写两位玩家的游戏名称或 UID。',400);
 const read=s=>db.prepare(identitySQL).bind(uid(s),s);
 const got=await db.batch([read(a),read(b)]);
 if(!got.every(x=>x.success))throw Error('lookup-unavailable');
 if(got.some(r=>r.results.length>1))return fail('AMBIGUOUS_PARTICIPANT','有名称对应多位玩家，请改用玩家 UID。',409);
 const [first,second]=got.map(y=>y.results[0]);
 if(!first)return fail('FIRST_UNRESOLVED','没有找到第一位玩家。',404);
 if(!second)return fail('SECOND_UNRESOLVED','没有找到第二位玩家。',404);
 if(first.uid===second.uid)return fail('SAME_PARTICIPANT','证书必须涉及两位不同玩家。',400);
 const pairCertificateId=first.activeCertificateId&&first.activeCertificateId===second.activeCertificateId?first.activeCertificateId:null;
 const seenAt=Date.now(),mac=hex(await crypto.subtle.sign('HMAC',await key(owner),wire(first.uid,second.uid,pairCertificateId,seenAt)));
 return out({ok:true,first,second,pairCertificateId,lookupProof:{seenAt,mac,pairCertificateId}});
}
const insert=`INSERT INTO xile_marriage_admin_action_v1(actor,request_id,fingerprint,action,certificate_id,first_user,second_user,effective_at,reason)
 SELECT s.user_id,?3,?4,?5,?6,a.user_id,b.user_id,${NOW},?9
 FROM sessions s JOIN player_uids a ON a.public_uid=?7-100000 JOIN player_uids b ON b.public_uid=?8-100000
 WHERE s.token_hash=?1 AND s.user_id=?2 AND s.expires_at>${NOW}
 AND NOT EXISTS (SELECT 1 FROM xile_marriage_admin_action_v1 x WHERE x.actor=s.user_id AND x.request_id=?3)`;
async function change(db,owner,x){
 const issue=x.action==='issue', first=uid(x.firstUid),second=uid(x.secondUid),reason=typeof x.reason==='string'?x.reason.trim():null;
 const proof=x.lookupProof,ref=issue?null:validRef(x.certificateId)?x.certificateId.toLowerCase():null;
 if(!first||!second||first===second||!validRef(x.requestId)||!reason||reason.length>200||/[\p{Cc}\p{Cf}]/u.test(reason)||(!issue&&!ref))return fail('INVALID_OPERATION','证书操作格式不正确。',400);
 if(!exact(proof,'mac,pairCertificateId,seenAt')||!Number.isSafeInteger(proof.seenAt)||!HEX.test(proof.mac??'')||
    (proof.pairCertificateId!==null&&!validRef(proof.pairCertificateId))||(!issue&&proof.pairCertificateId!==ref))
  return fail('LOOKUP_REQUIRED','请重新核对两位玩家和有效证书。',409);
 const id=x.requestId.toLowerCase(), certificateId=issue?crypto.randomUUID():ref;
 const fp=await hash(JSON.stringify(['xile-game-marriage-admin-operation/1',x.action,first,second,ref,reason]));
 const past=()=>db.prepare('SELECT fingerprint,certificate_id AS certificateId,action,effective_at AS effectiveAt FROM xile_marriage_admin_action_v1 WHERE actor=? AND request_id=?').bind(owner.id,id).first();
 const respond=(p,replayed)=>p.fingerprint===fp?out({ok:true,certificateId:p.certificateId,action:p.action,source:'admin',effectiveAt:p.effectiveAt,replayed},replayed?200:201):fail('REQUEST_CONFLICT','此操作编号已用于另一项登记。',409);
 const prior=await past();if(prior)return respond(prior,true);
 if(proof.seenAt>Date.now()+2000||Date.now()-proof.seenAt>300000||!await crypto.subtle.verify('HMAC',await key(owner),bytes(proof.mac),wire(first,second,proof.pairCertificateId,proof.seenAt)))return fail('LOOKUP_REQUIRED','核对记录已失效，请再次核对两位玩家。',409);
 let changed;try{const q=await db.prepare(insert).bind(owner.digest,owner.id,id,fp,x.action,certificateId,first,second,reason).run();changed=q.meta?.changes===1;}
 catch(e){const msg=String(e?.message??'');
  if(msg.includes('xile-marriage-spouse-conflict'))return fail('SPOUSE_CONFLICT','至少一位玩家已有有效证书。未撤销或替换原关系。',409);
  if(msg.includes('xile-marriage-certificate-changed'))return fail('CERTIFICATE_CHANGED','两位玩家当前没有这份有效证书，请重新核对。',409);
  if(msg.includes('xile-marriage-identity-unavailable'))return fail('IDENTITY_UNAVAILABLE','玩家身份已变化，请重新核对。',409);
  throw e;
 }
 const p=await past();return p?respond(p,!changed):fail('IDENTITY_UNAVAILABLE','登录或两位玩家的身份已变化，请重新核对。',409);
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.origin!==ORIGIN||u.pathname!==PATH||u.search||req.method!=='POST')return fail('NOT_FOUND','找不到此服务。',404);
 if(req.headers.get('Origin')!==ORIGIN||['same-site','cross-site'].includes(req.headers.get('Sec-Fetch-Site'))||!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')??''))return fail('ORIGIN_DENIED','请求来源无效。',403);
 try{
  if(!env.ACCOUNTS?.prepare||typeof env.OWNER_UID!=='string'||!env.OWNER_UID)throw Error('registry-not-configured');
  const db=typeof env.ACCOUNTS.withSession==='function'?env.ACCOUNTS.withSession('first-primary'):env.ACCOUNTS;
  const own=await actor(req,db,env.OWNER_UID);if(!own)return fail('OWNER_ONLY','仅超级管理员可以操作。',403);
  const x=await body(req);
  if(x?.action==='lookup'&&exact(x,'action,first,second'))return await lookup(db,own,x);
  if(x?.action==='issue'&&exact(x,'action,firstUid,lookupProof,reason,requestId,secondUid'))return await change(db,own,x);
  if(x?.action==='revoke'&&exact(x,'action,certificateId,firstUid,lookupProof,reason,requestId,secondUid'))return await change(db,own,x);
  return fail('INVALID_OPERATION','证书操作格式不正确。',400);
 }catch{return fail('SERVICE_UNAVAILABLE','游戏婚姻登记暂时不可用。',503);}
}};
