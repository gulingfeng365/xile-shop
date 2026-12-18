// Internal helper for same-origin read-only responses. Never returns a cookie,
// user account ID, character ID, token_hash or a bearer credential.
const cookieName='__Host-xile_session';
const key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=128;
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
 b=>b.toString(16).padStart(2,'0')).join('');

export async function readBusSeatSessionBinding(request,db,scope,{nowIso=new Date().toISOString()}={}){
 if(request?.method!=='GET'||!db?.prepare||!key(scope?.uid)||!key(scope.cid)||
    !Number.isSafeInteger(scope.generation)||scope.generation<1||
    !key(scope.worldEpoch)||!Number.isFinite(Date.parse(nowIso)))return null;
 const origin=new URL(request.url).origin;
 const claimedOrigin=request.headers.get('origin');
 if(claimedOrigin!==null&&claimedOrigin!==origin)return null;
 const values=(request.headers.get('cookie')??'').split(';').map(v=>v.trim())
   .filter(v=>v.startsWith(cookieName+'='));
 if(values.length!==1)return null;
 const token=values[0].slice(cookieName.length+1);
 if(!key(token))return null;
 const hashed=await digest(token);
 const row=await db.prepare(`WITH active_epoch AS (
   SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END AS id
   FROM society_receipts WHERE actor='' AND delta=0 AND (
      (request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
   ORDER BY version DESC LIMIT 1
  )
  SELECT s.user_id AS uid,active_epoch.id AS epoch
  FROM sessions s
  JOIN users u ON u.id=s.user_id
  JOIN society_world w ON w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2
  JOIN society_entities actor ON actor.kind='people' AND actor.entity_id=u.id AND actor.revision<=w.version
  JOIN active_epoch ON active_epoch.id=?
  WHERE s.token_hash=? AND s.expires_at>? AND u.id=? AND
    json_type(actor.body,'$.cid')='text' AND json_extract(actor.body,'$.cid')=? AND
    json_type(actor.body,'$.generation')='integer' AND json_extract(actor.body,'$.generation')=?`)
   .bind(scope.worldEpoch,hashed,nowIso,scope.uid,scope.cid,scope.generation).first();
 if(row?.uid!==scope.uid||row.epoch!==scope.worldEpoch)return null;
 return digest(JSON.stringify(['xile:seat-session-binding:v1',origin,hashed,scope.cid,scope.generation,scope.worldEpoch]));
}
