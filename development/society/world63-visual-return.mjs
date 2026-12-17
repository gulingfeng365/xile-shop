const valid=n=>Number.isSafeInteger(n)&&n>=0;

// The immutable initialization receipt anchors derived appearance time and
// the visual reentry scope. The adjustable calendar/date is display-only.
export async function readWorld63Epoch(db){
 try{
  const epoch=await db.prepare(`SELECT request_id,command,world_ms FROM society_receipts
    WHERE actor='' AND delta=0 AND (
      (request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
    ORDER BY version DESC LIMIT 1`).first();
  return epoch?.command==='initial-national-world'&&valid(epoch.world_ms)?epoch:null;
 }catch{return null}
}

// Public local-storage scope, not a credential or a position grant. Bind to
// the latest formal initialization epoch, authenticated UID and player life.
export async function world63VisualReturnScope(db,uid,player,epoch){
 if(typeof uid!=='string'||!uid||player!==null&&(!player||typeof player!=='object'))return null;
 // Null is the authorized account's pre-character view. Its separate key
 // must not follow the account into a newly created or inherited character.
 const generation=player===null?0:player.generation??1;
 if(!valid(generation)||player!==null&&generation===0)return null;
 try{
  if(epoch===undefined)epoch=await readWorld63Epoch(db);
  if(!epoch)return null;
  const input=JSON.stringify(['xile-world63-visual-return:v1',epoch.request_id,epoch.world_ms,uid,generation]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
 }catch{return null}
}

// Exact-SKU gear checks need the same account, reset epoch and life as the
// map. Read only the verified actor's generation; never create a profile.
export async function readWorld63EquipmentScope(db,uid){
 if(typeof uid!=='string'||!uid)return null;
 const row=await db.prepare(`WITH player(body) AS (
   SELECT CASE WHEN json_extract(w.body,'$.format')=2 THEN
    (SELECT e.body FROM society_entities e WHERE e.kind='people' AND e.entity_id=?1)
   ELSE (SELECT value FROM json_each(w.body,'$.people') WHERE key=?1) END
   FROM society_world w WHERE w.singleton=1 AND w.version>0
  )
  SELECT json_type(body) AS kind,json_type(body,'$.generation') AS generation_type,
   json_extract(body,'$.generation') AS generation FROM player`).bind(uid).first();
 if(row?.kind!=='object'||![null,'null','integer'].includes(row.generation_type))return null;
 return world63VisualReturnScope(db,uid,{generation:row.generation});
}
