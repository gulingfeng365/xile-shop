const ORIGIN='https://xn--fjqs1p.shop',PATH='/api/elections/referendum',COHORT='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
const HEX=/^[0-9a-f]{64}$/,UID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const enc=new TextEncoder(),headers={'Cache-Control':'private,no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const civil=(j,status=200)=>Response.json(j,{status,headers}),err=(s,status)=>civil({error:s},status);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>{if(!HEX.test(a||'')||!HEX.test(b||''))return false;let n=0;for(let i=0;i<64;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;};
const validDate=x=>typeof x==='string'&&ISO.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const safe=(s,n)=>typeof s==='string'&&s.trim()&&[...s.trim()].length<=n&&!/[\x00-\x1f\x7f]/.test(s);
async function body(r){if(!r.body||Number(r.headers.get('content-length'))>8192)return null;const b=new Uint8Array(8192), reader=r.body.getReader();let n=0;try{for(;;){const x=await reader.read();if(x.done)break;if(n+x.value.length>b.length){reader.cancel().catch(()=>{});return null;}b.set(x.value,n);n+=x.value.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));}catch{return null;}finally{reader.releaseLock();}}
export default {async fetch(req,env){const u=new URL(req.url);
if(u.origin!==ORIGIN||u.pathname!==PATH||u.search)return err('找不到发布接口。',404);
if(req.method!=='POST')return new Response(null,{status:405,headers:{...headers,Allow:'POST'}});
if(req.headers.get('Origin')!==ORIGIN||['same-site','cross-site'].includes(req.headers.get('Sec-Fetch-Site')))return err('请求来源无效。',403);
try{
 const cook=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cook.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cook[0]))return err('请先登录。',401);
 const tok=await sha(cook[0].split('=')[1]);
 const row=await env.ACCOUNTS.prepare("SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tok).first();
 if(!row)return err('请先登录。',401);
 if(row.id!==env.OWNER_UID)return err('只有超级管理员可以发布公投。',403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return err('请核对标题、选项和起止时间。',400);
 const x=await body(req);
 if(!x||Object.keys(x).sort().join(',')!=='closesAt,opensAt,options,requestId,sessionTag,title'||!UID.test(x.requestId||'')||
    !safe(x.title,150)||!Array.isArray(x.options)||x.options.length<2||x.options.length>20||
    !x.options.every(v=>safe(v,100))||new Set(x.options.map(v=>v.trim())).size!==x.options.length||
    !validDate(x.opensAt)||!validDate(x.closesAt)||x.opensAt>=x.closesAt)return err('请核对标题、选项和起止时间。',400);
 if(!eq(x.sessionTag,await sha(JSON.stringify(['civic-session-v1',row.id,tok]))))return err('登录状态已改变，请刷新。',409);
 const db=env.ELECTIONS,id='ref-'+x.requestId.toLowerCase(),title=x.title.trim(),options=x.options.map(v=>v.trim());
 const q=(sql,...xs)=>db.prepare(sql).bind(...xs);
 const intent=await sha(JSON.stringify(['legacy-owner-referendum/1',id,title,options,x.opensAt,x.closesAt,COHORT]));
 async function prior(){const a=await q("SELECT r.intent_digest,e.opens_at,e.closes_at FROM xile_legacy_publish_provenance r JOIN civic_publications p ON p.election_id=r.id JOIN civic_elections e ON e.id=r.id WHERE r.id=?",id).first();return a?{...a,match:a.intent_digest===intent}:null;}
 const replay=await prior();if(replay)return replay.match?civil({ok:true,id,replayed:true,opensAt:replay.opens_at,closesAt:replay.closes_at}):err('该发布编号已被另一份草案使用。',409);
 const start=Math.max(Date.parse(x.opensAt),Date.now()+3500),close=Date.parse(x.closesAt);if(close<=start)return err('截止时间已经过了，请填未来的截止时间。',409);
 const p=await q("SELECT COUNT(*) n FROM civic_roll WHERE election_id=?",COHORT).first();
 if(!Number.isInteger(p?.n)||p.n<1||p.n>1000)return err('已上传玩家名册暂不可读取。',503);
 const opens=new Date(start).toISOString(),closes=x.closesAt;
 const still=await env.ACCOUNTS.prepare("SELECT 1 AS ok FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tok,row.id).first();
 if(still?.ok!==1)return err('登录已过期。',401);
 const plan=[q("INSERT INTO civic_elections VALUES(?,?,'referendum',?,?)",id,title,opens,closes),
 ...options.map((v,i)=>q("INSERT INTO civic_options VALUES(?,?,?,?)",id,'option-'+(i+1),v,i+1)),
 q("INSERT INTO civic_roll SELECT ?,user_id FROM civic_roll WHERE election_id=?",id,COHORT),
 q("INSERT INTO civic_publications(election_id) VALUES(?)",id),
 q("INSERT INTO xile_legacy_publish_provenance VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",id,COHORT,intent)];
 try{const res=await db.batch(plan);if(!res.every(z=>z.success))throw Error('write');}
 catch{const old=await prior();if(!old?.match)return err('本次未确认发布，输入已保留，请重试。',503);}
 const saved=await prior();if(!saved?.match)return err('本次未确认发布，输入已保留。',503);
 return civil({ok:true,id,replayed:false,opensAt:saved.opens_at,closesAt:saved.closes_at,rosterSource:'existing-uploaded-player-roster',npcIncluded:false},201);
}catch{return err('后台未确认发布，原表单数据不会被清空。',503);}
}};