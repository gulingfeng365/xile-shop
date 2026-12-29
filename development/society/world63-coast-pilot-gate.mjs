// Preserve the original free, local-view pilot's exact audience gate.
// These are not new identity, payment or general production permissions.
export async function hasCoastPilot(env,user,clock){
 if(env.WORLD63_COAST_PILOT!=='authorized-north-coast-v1')return false;
 const publicFree=env.WORLD63_COAST_PILOT_AUDIENCE==='public-free-pilot-v1';
 if(!publicFree&&!(typeof env.WORLD63_COAST_PILOT_UID==='string'&&env.WORLD63_COAST_PILOT_UID===user))return false;
 try{
  const actor=await env.XILE_DB.prepare(`SELECT 1 AS enrolled FROM society_entities e
    JOIN society_world w ON w.singleton=1 AND w.version>0
    WHERE e.kind='people' AND e.entity_id=? AND json_extract(w.body,'$.now')<=?`)
   .bind(user,clock.worldMs).first();
  return actor?.enrolled===1
 }catch{return false}
}
