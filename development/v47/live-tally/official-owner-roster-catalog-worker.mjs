const ORIGIN='https://xn--fjqs1p.shop',PATH='/api/admin/governance/formal-rosters',HASH=/^[0-9a-f]{64}$/;const h={'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'};
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
async function sha(s){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));}
const strict=(a,b)=>{if(!HASH.test(a)||!HASH.test(b))return false;let n=0;for(let i=0;i<64;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return !n;};
export default {async fetch(req,env){const u=new URL(req.url);
if(u.origin!==ORIGIN||u.pathname!==PATH||u.search)return new Response(null,{status:404,headers:h});
if(req.method!=='GET')return new Response(null,{status:405,headers:{...h,Allow:'GET'}});
if(['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site')))return new Response(null,{status:403,headers:h});
try {const matches=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
if(matches.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(matches[0]))return new Response(null,{status:403,headers:h});
const raw=matches[0].split('=')[1],tokenHash=await sha(raw);
const a=await env.ACCOUNTS.prepare("SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.user_id=? AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(env.OWNER_UID,tokenHash).first();
if(a?.id!==env.OWNER_UID||!strict(req.headers.get('X-Xile-Civic-Session')||'',await sha(JSON.stringify(['civic-session-v1',env.OWNER_UID,tokenHash]))))return new Response(null,{status:403,headers:h});
const results=await env.ELECTIONS.prepare(`SELECT e.id,e.title,e.opens_at opensAt,e.closes_at closesAt,d.registered players,
(CASE WHEN p.election_id IS NULL THEN NULL ELSE (SELECT sum(r.registered) FROM xile_ref_national_roll_parts r WHERE r.election_id=e.id) END) npc,
CASE WHEN (e.opens_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')) THEN 'elapsed' WHEN p.election_id IS NULL THEN 'preparing' ELSE 'prepared' END phase
FROM xile_ref_national_drafts d JOIN civic_elections e ON e.id=d.election_id LEFT JOIN xile_ref_national_packages p ON p.election_id=e.id 
WHERE e.kind='referendum' AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)
AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
ORDER BY CASE WHEN e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') THEN 0 ELSE 1 END, e.opens_at DESC, e.id LIMIT 30`).all();
if(!results.success)return new Response(null,{status:503,headers:h});return Response.json({rosters:results.results},{headers:h});
}catch{return new Response(null,{status:503,headers:h});}}};