// Explicit per-life admission for a new zero-fare express ticket.
// Existing tickets neither need nor inherit this binding to finish.
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&!/\s/.test(v);
export function railPilotScope(env){
 if(env.XL32_RAIL!=='timetable-v1'||typeof env.XL32_RAIL_PILOT_SCOPE!=='string'||env.XL32_RAIL_PILOT_SCOPE.length>512)return null;
 try{
  const q=JSON.parse(env.XL32_RAIL_PILOT_SCOPE);
  if(!q||Object.keys(q).length!==3||!validId(q.uid)||!validId(q.cid)||
    !Number.isSafeInteger(q.generation)||q.generation<1)return null;
  return q;
 }catch{return null}
}
export function railPilotAllows(env,user,player){
 const scope=railPilotScope(env);
 return !!scope&&user===scope.uid&&player?.cid===scope.cid&&player.generation===scope.generation&&
  player.deceased!==true&&player.deceased!==1&&player.lifeStatus!=='deceased'&&player.incident?.stage!=='dead';
}
// Authenticate user upstream. Read only the bound UID and current epoch in
// one query; require the same GET response identity scope, never expose CID.
export async function railPilotReadAllows(env,user,projection){
 const scope=railPilotScope(env);
 if(!scope||user!==scope.uid||typeof projection?.visualReturnScope!=='string')return false;
 try{
  const row=await env.XILE_DB.prepare(`WITH head AS (
    SELECT version,body FROM society_world WHERE singleton=1 AND version>0
   ), current_player(body) AS (
    SELECT CASE WHEN json_extract(head.body,'$.format')=2 THEN
      (SELECT e.body FROM society_entities e WHERE e.kind='people' AND e.entity_id=?1 AND e.revision<=head.version)
     ELSE (SELECT value FROM json_each(head.body,'$.people') WHERE key=?1) END FROM head
   ), epoch AS (
    SELECT request_id,command,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND
    ((request_id='national-initial-world.formal.v1' AND version=1) OR
     (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
   )
   SELECT json_extract(p.body,'$.cid') AS cid,json_extract(p.body,'$.generation') AS generation,
    json_extract(p.body,'$.deceased') AS deceased,json_extract(p.body,'$.lifeStatus') AS lifeStatus,
    json_extract(p.body,'$.incident.stage') AS incident,epoch.request_id,epoch.command,epoch.world_ms
   FROM current_player p CROSS JOIN epoch`).bind(user).first();
  if(!row||row.cid!==scope.cid||row.generation!==scope.generation||row.deceased===1||
    row.lifeStatus==='deceased'||row.incident==='dead'||row.command!=='initial-national-world'||
    !Number.isSafeInteger(row.world_ms)||row.world_ms<0)return false;
  const input=JSON.stringify(['xile-world63-visual-return:v1',row.request_id,row.world_ms,user,scope.generation]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  const proof=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  return projection.visualReturnScope===proof;
 }catch{return false}
}
