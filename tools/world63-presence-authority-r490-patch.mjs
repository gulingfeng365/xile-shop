// Read-only presence admission optimization, exact pinned official R490.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const r490Main='946368fef7a042d5a1d696395e6a72675d494c97f77c2b5dac862cfe93df07c0';
// Exactly the original readAuthority projection, plus adjoined validation of
// each canonical firm and the same-account role in this one SQLite snapshot.
export const presenceAuthorityQuery=`WITH RECURSIVE canonical_firm_slot(i) AS (
 VALUES(0) UNION ALL SELECT i+1 FROM canonical_firm_slot WHERE i<755
) SELECT u.id AS uid,b.deposit,b.frozen,w.version,
 json_extract(w.body,'$.now') AS processed_ms,COALESCE(json_extract(w.body,'$.lawRevision'),0) AS law_revision,
 json_extract(w.body,'$.format') AS presence_format,
 CASE WHEN json_extract(w.body,'$.format')=2 THEN NOT EXISTS(
 SELECT 1 FROM canonical_firm_slot n LEFT JOIN society_entities f
 ON f.kind='firms' AND f.entity_id=CAST(n.i AS TEXT)
 WHERE f.entity_id IS NULL OR json_extract(f.body,'$.city') IS NOT (n.i/12)
 OR json_extract(f.body,'$.sector') IS NOT (n.i%12)
 ) ELSE 0 END AS presence_national_valid,
 EXISTS(SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=u.id) AS presence_actor_exists
 FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id
 LEFT JOIN society_world w ON w.singleton=1 WHERE u.id=?`;
const once=(s,from,to)=>{if(s.split(from).length!==2)throw Error('patch anchor missing or ambiguous');return s.replace(from,()=>to)};
export function patchR490PresenceAuthority(s,expected=r490Main){
 if(sha(s)!==expected)throw Error('wrong active main');
 const marker='const _xileProtectedPopPilot=_xileCreatePopPilotGateway({authorize:A2});';
 if(s.split(marker).length!==2)throw Error('owner marker changed');
 const narrow=`async function _xileRequirePresenceInitialized(e,t){
  // Unmodified trusted authenticated user parameter; no client override.
  for(let attempt=0;attempt<2;attempt++){
   let c,r;try{c=await m2(e);r=await e.XILE_DB.prepare(${JSON.stringify(presenceAuthorityQuery)}).bind(t).first()}catch{return e9()}
   if(!r||r.uid!==t)return e9();
   if(r.version==null)return j0("全国世界尚未建立，未写入数据。",409);
   // Preserve the original authority's number/ledger guards exactly.
   if(!N7(r.version)||r.version===0||!N7(r.processed_ms)||!N7(r.law_revision)||r.deposit!=null&&(!N7(r.deposit)||![0,1].includes(r.frozen)))return e9();
   if(r.processed_ms>c.worldMs){if(attempt===0)continue;return e9()}
   if(c.paused)return j0("世界时钟已暂停。",409);
   // The legacy format is admitted ONLY by the original full reader.
   if(r.presence_format!==2)return lp(e,t);
   if(r.presence_national_valid!==1)return e9();
   if(r.presence_actor_exists!==1)return j0("新角色尚未建立，未写入数据。",409);
   return;
  }
  return e9();
 }`;
 let result=once(s,marker,narrow+marker);
 result=once(result,'let l=await lp(o,A);return l||(i.pathname=a?"/api/world/society/presence":"/api/world/society",dc.fetch',
  'let l=a?await _xileRequirePresenceInitialized(o,A):await lp(o,A);return l||(i.pathname=a?"/api/world/society/presence":"/api/world/society",dc.fetch');
 // Existing worker samples clock then the head. If a real commit advances
 // processed_ms between two independent reads, refresh the *same* clock
 // once, never invent time or ignore the original stale-clock check.
 const at='if(m&&(!Number.isSafeInteger(m.world_ms)||m.world_ms>c.now))throw new Error("clock behind persisted world");let p=await cc(';
 const replacement='if(m&&Number.isSafeInteger(m.world_ms)&&m.world_ms>c.now&&t[u2]){c=await wh(t);if(c.paused)return G0({nearby:[],paused:!0,...u})}if(m&&(!Number.isSafeInteger(m.world_ms)||m.world_ms>c.now))throw new Error("clock behind persisted world");let p=await cc(';
 result=once(result,at,replacement);
 const packed=txt=>new Map([...txt.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const a=packed(s),b=packed(result);
 if(a.size!==b.size||[...a].some(([k,v])=>b.get(k)!==v)||s.slice(s.indexOf('async function j7('),s.indexOf('var dc={async scheduled'))!==result.slice(result.indexOf('async function j7('),result.indexOf('var dc={async scheduled')))throw Error('unexpected asset or world-owner change');
 return result;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,out,expected]=process.argv.slice(2),s=readFileSync(input,'utf8'),result=patchR490PresenceAuthority(s,expected||r490Main);
 writeFileSync(out,result);console.log(JSON.stringify({base:sha(s),candidate:sha(result),assetsChanged:0,worldCASChanged:false}))
}
