const valid=n=>Number.isSafeInteger(n)&&n>=0;

// Public local-storage scope, not a credential or a position grant. Bind to
// the latest formal initialization epoch, authenticated UID and player life.
export async function world63VisualReturnScope(db,uid,player){
 if(typeof uid!=='string'||!uid||player!==null&&(!player||typeof player!=='object'))return null;
 // Null is the authorized account's pre-character view. Its separate key
 // must not follow the account into a newly created or inherited character.
 const generation=player===null?0:player.generation??1;
 if(!valid(generation)||player!==null&&generation===0)return null;
 try{
  const epoch=await db.prepare(`SELECT request_id,command,world_ms FROM society_receipts
    WHERE actor='' AND delta=0 AND (
      (request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
    ORDER BY version DESC LIMIT 1`).first();
  if(epoch?.command!=='initial-national-world'||!valid(epoch.world_ms))return null;
  const input=JSON.stringify(['xile-world63-visual-return:v1',epoch.request_id,epoch.world_ms,uid,generation]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
 }catch{return null}
}
