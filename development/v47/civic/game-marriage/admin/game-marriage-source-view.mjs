// Game-only civil record. No legal claim, off-site messages, account or balance changes.
const ORIGIN='https://xn--fjqs1p.shop', PATH='/api/world/marriage-certificate';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const now="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const decode=new TextDecoder('utf-8',{fatal:true}),encode=new TextEncoder();
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin','X-Content-Type-Options':'nosniff'}});
const deny=(error,status)=>reply({ok:false,error},status);
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const db0=d=>typeof d.withSession==='function'?d.withSession('first-primary'):d;
const validUid=x=>Number.isSafeInteger(x)&&x>=100001&&x<=9_999_999_999_999;
function target(x){return typeof x==='string'&&/^[1-9][0-9]{0,15}$/.test(x.trim())?Number(x.trim()):x;}
async function identity(req,db){
 const values=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(values.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(values[0]))return null;
 const digest=await hash(values[0].slice('__Host-xile_session='.length));
 const u=await db.prepare(`SELECT u.id, p.public_uid+100000 AS ownUid FROM sessions s JOIN users u ON u.id=s.user_id JOIN player_uids p ON p.user_id=u.id WHERE s.token_hash=? AND s.expires_at>${now}`).bind(digest).first();
 return typeof u?.id==='string'&&validUid(u.ownUid)?{...u,digest}:null;
}
async function read(req){
 const r=req.body?.getReader();if(!r)return null;
 const bytes=new Uint8Array(1024);let n=0;
 try{for(;;){const {done,value}=await r.read();if(done)break;if(n+value.byteLength>bytes.length){r.cancel().catch(()=>{});return null;}bytes.set(value,n);n+=value.byteLength;}
 const x=JSON.parse(decode.decode(bytes.slice(0,n)));
 if(!x||typeof x!=='object'||Array.isArray(x)||!['request','accept','decline','cancel'].includes(x.action)||typeof x.requestId!=='string'||!uuid.test(x.requestId))return null;
 const allowed=x.action==='request'?'action,requestId,targetUid':'action,applicationId,requestId';
 if(Object.keys(x).sort().join(',')!==allowed)return null;
 if(x.action==='request'){const uid=target(x.targetUid);if(!validUid(uid))return null;return {action:x.action,requestId:x.requestId.toLowerCase(),targetUid:uid};}
 if(typeof x.applicationId!=='string'||!uuid.test(x.applicationId))return null;
 return {action:x.action,requestId:x.requestId.toLowerCase(),applicationId:x.applicationId.toLowerCase()};
 }catch{return null;}finally{r.releaseLock();}
}
const certificate=`SELECT c.id, u.public_uid+100000 AS peerUid,c.issued_at AS issuedAt,c.source FROM xile_marriage_member_v1 m
 JOIN xile_marriage_certificate_v1 c ON c.id=m.certificate_id
 JOIN xile_marriage_member_v1 peer ON peer.certificate_id=c.id AND peer.user_id<>m.user_id
 JOIN player_uids u ON u.user_id=peer.user_id WHERE m.user_id=?1`;
const requests=`SELECT a.id,u.public_uid+100000 AS peerUid,a.state AS stage,a.created_at AS createdAt,a.updated_at AS updatedAt,
 CASE WHEN a.recipient=?1 THEN 'incoming' ELSE 'outgoing' END AS direction
 FROM xile_marriage_app_v1 a JOIN player_uids u ON u.user_id=CASE WHEN a.recipient=?1 THEN a.proposer ELSE a.recipient END
 WHERE a.state='pending' AND (a.recipient=?1 OR a.proposer=?1)
 ORDER BY a.created_at DESC,a.id LIMIT 128`;
async function view(db,actor){
 const [c,q]=await db.batch([db.prepare(certificate).bind(actor.id),db.prepare(requests).bind(actor.id)]);
 if(!c.success||!q.success)throw Error('registry-read');
 const rows=q.results??[], lane=d=>rows.filter(x=>x.direction===d).map(({direction,...x})=>x);
 return {ok:true,ownUid:actor.ownUid,activeCertificate:c.results?.[0]?{...c.results[0],stage:'issued'}:null,incoming:lane('incoming'),outgoing:lane('outgoing')};
}
const save=`INSERT INTO xile_marriage_command_v1 (actor,request_id,fingerprint,action,target,application_id,created_at)
 SELECT s.user_id,?2,?3,?4,(SELECT u.user_id FROM player_uids u WHERE u.public_uid=?5-100000),?6,${now}
 FROM sessions s WHERE s.token_hash=?1 AND s.user_id=?7 AND s.expires_at>${now}
 AND NOT EXISTS(SELECT 1 FROM xile_marriage_command_v1 x WHERE x.actor=s.user_id AND x.request_id=?2)`;
async function apply(db,actor,x){
 const key=x.action==='request'?x.targetUid:x.applicationId;
 const fp=await hash(JSON.stringify(['game-civil-marriage/1',x.action,key]));
 const id=x.action==='request'?crypto.randomUUID():x.applicationId;
 let changed;try{
  const out=await db.prepare(save).bind(actor.digest,x.requestId,fp,x.action,x.targetUid??null,id,actor.id).run();changed=out.meta?.changes===1;
 }catch(e){
  const msg=String(e?.message??'');
  if(msg.includes('xile-marriage-application-unavailable'))return deny('该申请目前不可操作。',404);
  if(msg.includes('xile-marriage-party-unavailable')||msg.includes('xile-marriage-pair-unavailable'))return deny('此申请不可发起或签发；请核对 UID 和现有申请。',409);
  throw e;
 }
 const row=await db.prepare('SELECT fingerprint,application_id FROM xile_marriage_command_v1 WHERE actor=? AND request_id=?').bind(actor.id,x.requestId).first();
 if(!row)return deny('请重新登录后继续。',401);
 if(row.fingerprint!==fp)return deny('此操作编号已用于另一项申请。',409);
 return reply({...await view(db,actor),applicationId:row.application_id,replayed:!changed},changed?201:200);
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.origin!==ORIGIN||u.pathname!==PATH||u.search||!['GET','POST'].includes(req.method))return deny('找不到此服务。',404);
 const origin=req.headers.get('Origin'),site=req.headers.get('Sec-Fetch-Site');
 if((origin&&origin!==ORIGIN)||['same-site','cross-site'].includes(site)||(req.method==='POST'&&(origin!==ORIGIN||!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')??''))))return deny('请求来源无效。',403);
 try{
  if(!env.ACCOUNTS?.prepare)throw Error('registry-not-configured');
  const db=db0(env.ACCOUNTS),actor=await identity(req,db);
  if(!actor)return deny('请登录游戏并取得玩家 UID 后继续。',401);
  if(req.method==='GET')return reply(await view(db,actor));
  const x=await read(req);
  if(!x)return deny('申请格式不正确。',400);
  return await apply(db,actor,x);
 }catch{return deny('游戏婚姻登记暂时不可用。',503);}
}};
