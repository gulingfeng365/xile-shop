// Use only with a verified session and canonical world-clock sample. Company
// ownership and the route/operator assignment are rechecked in the write.
const positive=v=>Number.isSafeInteger(v)&&v>0;
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const lineIdRE=/^[a-z][a-z0-9:-]{0,75}$/;
const output=(status,code,data={})=>({status,code,...data});
const id=v=>typeof v==='string'&&v.length>0;
const auth=(db,actor,serverNow)=>db.prepare(
 'SELECT 1 AS ok FROM sessions WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3'
).bind(actor.uid,actor.sessionHash,serverNow).first();
const common= (actor,world,serverNow)=>id(actor?.uid)&&id(actor?.sessionHash)&&
 positive(world?.worldMs)&&positive(world?.revision)&&typeof world.paused==='boolean'&&
 id(serverNow)&&Number.isFinite(Date.parse(serverNow));
const selectLine=`SELECT l.id,l.name,l.mode,
 CASE WHEN u.uid=?2 AND length(?2)>0 THEN 'superadmin' WHEN l.operator_firm_id IS NOT NULL AND
 EXISTS(SELECT 1 FROM society_entities f WHERE f.kind='firms' AND f.entity_id=l.operator_firm_id
 AND json_extract(f.body,'$.owner')=u.uid AND json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.closed'),0)=0)
 THEN 'company' ELSE NULL END AS permission
 FROM transit_fare_lines l CROSS JOIN (SELECT ?1 AS uid) u`;
const append=`INSERT INTO transit_fare_revisions
 (line_id,revision,fare_coins,effective_world_ms,changed_by,changed_as,recorded_at)
 SELECT l.id,?3+1,?4,?5,?1,l.permission,?6 FROM (${selectLine}) l
 WHERE l.id=?7 AND l.permission='superadmin'
 AND EXISTS(SELECT 1 FROM sessions WHERE user_id=?1 AND token_hash=?8 AND expires_at>?6)
 AND ?3=COALESCE((SELECT MAX(r.revision) FROM transit_fare_revisions r WHERE r.line_id=l.id),0)
 ON CONFLICT(line_id,revision) DO NOTHING RETURNING line_id,revision,fare_coins,effective_world_ms`;

export async function readLineTariffs(db,{actor,ownerUid,world,serverNow}){
 if(!common(actor,world,serverNow)||!await auth(db,actor,serverNow))return output(401,'signin-required');
 const lines=(await db.prepare(`${selectLine} WHERE permission IS NOT NULL ORDER BY l.id`).bind(actor.uid,ownerUid??'').all()).results;
 if(!lines.length&&actor.uid!==ownerUid)return output(403,'fare-permission-required');
 const versions=(await db.prepare(`SELECT t.line_id,t.revision,t.fare_coins,t.effective_world_ms,t.changed_by,t.changed_as,t.recorded_at
 FROM transit_fare_revisions t JOIN (${selectLine}) l ON l.id=t.line_id WHERE l.permission IS NOT NULL
 ORDER BY t.line_id,t.effective_world_ms DESC,t.revision DESC`).bind(actor.uid,ownerUid??'').all()).results;
 const projected=new Map(lines.map(l=>[l.id,{id:l.id,name:l.name,mode:l.mode,fareCoins:null,revision:0,editable:!world.paused,scheduled:[],history:[]}]));
 for(const row of versions){
  const p=projected.get(row.line_id);
  const item={revision:row.revision,fareCoins:row.fare_coins,effectiveWorldMs:row.effective_world_ms,
   changedBy:row.changed_by,changedAs:row.changed_as,recordedAt:row.recorded_at};
  p.revision=Math.max(p.revision,row.revision);
  if(row.effective_world_ms>world.worldMs)p.scheduled.push(item);
  else if(p.fareCoins===null)p.fareCoins=row.fare_coins;
  p.history.push(item);
 }
 return output(200,'ok',{lines:[...projected.values()],worldMs:world.worldMs});
}

export async function editLineTariff(db,{actor,ownerUid,world,serverNow,lineId,fareCoins,expectedRevision,effectiveWorldMs}){
 if(!common(actor,world,serverNow)||!await auth(db,actor,serverNow))return output(401,'signin-required');
 if(world.paused)return output(409,'world-paused');
 const when=effectiveWorldMs??world.worldMs;
 if(typeof lineId!=='string'||!lineIdRE.test(lineId)||!natural(fareCoins)||!natural(expectedRevision)||
    !positive(when)||when<world.worldMs)return output(400,'bad-line-fare');
 const line=await db.prepare(`${selectLine} WHERE l.id=?3`).bind(actor.uid,ownerUid??'',lineId).first();
 if(line?.permission!=='superadmin')return output(403,'direct-fare-admin-only');
 const row=await db.prepare(append).bind(actor.uid,ownerUid??'',expectedRevision,fareCoins,when,serverNow,lineId,actor.sessionHash).first();
 if(!row)return output(409,'stale-or-permission-changed');
 return output(200,'ok',{lineId:row.line_id,revision:row.revision,fareCoins:row.fare_coins,effectiveWorldMs:row.effective_world_ms});
}
