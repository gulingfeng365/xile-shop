// A normal authenticated presence heartbeat needs one current SQLite snapshot,
// not a serialized copy of the national state. No request coordinates or authority
// are accepted here; the existing presence writer still validates its own input,
// actor, clock, restrictions, vehicle and legal rules.
const natural=x=>Number.isSafeInteger(x)&&x>=0;
export const presenceAuthoritySQL=`WITH RECURSIVE canonical_firm_slot(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM canonical_firm_slot WHERE i<755)
 SELECT u.id AS uid,b.deposit,b.frozen,w.version,json_extract(w.body,'$.now') AS processed_ms,
 COALESCE(json_extract(w.body,'$.lawRevision'),0) AS law_revision,json_extract(w.body,'$.format') AS format,
 NOT EXISTS(SELECT 1 FROM canonical_firm_slot n LEFT JOIN society_entities f
 ON f.kind='firms' AND f.entity_id=CAST(n.i AS TEXT)
 WHERE f.entity_id IS NULL OR json_type(f.body,'$.city') NOT IN ('integer','real') OR json_type(f.body,'$.sector') NOT IN ('integer','real') OR json_extract(f.body,'$.city') IS NOT n.i/12 OR json_extract(f.body,'$.sector') IS NOT n.i%12) AS valid_nation,
 p.entity_id AS actor_id FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id
 LEFT JOIN society_world w ON w.singleton=1 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id
 WHERE u.id=?`;
export async function readPresenceAuthority(env,uid,readClock){
 if(typeof uid!=='string'||!uid||typeof readClock!=='function')return 'unavailable';
 for(let attempt=0;attempt<2;attempt++){
  let c,r;try{c=await readClock(env);r=await env.XILE_DB.prepare(presenceAuthoritySQL).bind(uid).first()}catch{return 'unavailable'}
  if(!r||r.uid!==uid)return 'unavailable';
  if(r.version==null)return 'world-not-initialized';
  if(!natural(r.version)||r.version===0||!natural(r.processed_ms)||!natural(r.law_revision)||r.deposit!=null&&(!natural(r.deposit)||![0,1].includes(r.frozen)))return 'unavailable';
  if(r.processed_ms>c.worldMs){if(!attempt)continue;return 'unavailable'}
  if(c.paused)return 'clock-paused';
  // A non-normalized historical state keeps the original full-state gate.
  if(r.format!==2)return 'legacy';
  if(r.valid_nation!==1)return 'unavailable';
  if(r.actor_id!==uid)return 'actor-not-initialized';
  return 'ready';
 }
 return 'unavailable';
}
