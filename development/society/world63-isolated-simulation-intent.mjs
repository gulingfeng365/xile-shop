// Default-off, private single-role command interface. Caller is the trusted
// server owner, never a browser body. No location, damage, currency or
// world-clock mutation. An old command can never authorize a later write.
const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const isText=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const scopeOk=s=>s&&[s.domain,s.uid,s.cid,s.epoch].every(isText)&&/^qa-isolated-/.test(s.domain)&&
 nat(s.generation)&&s.generation>0&&nat(s.revision)&&hex(s.session)&&id(s.run);
const commandOk=c=>c&&['steer','hold','help','disconnect'].includes(c.action)&&
 (c.action==='steer'?['north','south','east','west'].includes(c.direction):c.direction==='none')&&nat(c.footSeq);
const args=s=>[s.domain,s.uid,s.cid,s.generation,s.epoch,s.revision,s.session,s.run];
const key='domain=? AND uid=? AND cid=? AND generation=? AND epoch=? AND revision=? AND session_hash=? AND run_id=?';
const proof=`
 SELECT 1 FROM isolated_motion_identity i
 JOIN society_world w ON w.singleton=1 AND json_extract(w.body,'$.format')=2
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE i.singleton=1 AND i.domain=? AND i.uid=? AND i.cid=? AND i.generation=?
 AND EXISTS(SELECT 1 FROM isolated_login_grants g WHERE g.domain=i.domain AND g.uid=i.uid
  AND g.cid=i.cid AND g.generation=i.generation AND g.session_hash=s.token_hash
  AND g.consumed_ms IS NOT NULL AND g.revoked_ms IS NULL AND g.session_expires_ms>${wall})
 AND m.world_epoch=? AND m.revision=? AND m.lease IS NULL AND m.seq>=?
 AND m.world_epoch=(SELECT request_id||':'||world_ms FROM society_receipts
  WHERE actor='' AND delta=0 AND command='initial-national-world' AND
   ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1)
 AND json_extract(p.body,'$.cid')=i.cid AND COALESCE(json_extract(p.body,'$.generation'),1)=i.generation
 AND COALESCE(json_type(p.body,'$.deceased'),'null')<>'true'
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
 AND EXISTS(SELECT 1 FROM isolated_bootstrap_marker WHERE singleton=1 AND scope='simulation:'||i.domain)`;
const proofArgs=(s,foot)=>[s.session,s.domain,s.uid,s.cid,s.generation,s.epoch,s.revision,foot];
const exactFoot=proof.replace('m.seq>=?','m.seq=?');
const currentFoot=proof.replace('m.seq>=?','m.seq>=(SELECT foot_seq FROM isolated_simulation_intent WHERE singleton=1)');
const effectiveAction=`CASE WHEN action='steer' AND ${wall}-issued_ms>1000 THEN 'hold' ELSE action END`;
export function isolatedSimulationIntent(db,env){
 if(env?.WORLD63_ISOLATED_INTENT_ROLLOUT!=='private-command-v1'||env.XILE_DB||env.WORLD63_PRIVATE_SIM_DB!==db||!db?.prepare)return null;
 return Object.freeze({
  async open(s,c,lifetime=300000){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!commandOk(c)||c.action==='disconnect'||!nat(lifetime)||lifetime<1000||lifetime>300000)return null;
   try{return await db.prepare(`WITH n AS MATERIALIZED(SELECT ${wall} at)
     INSERT INTO isolated_simulation_intent(singleton,domain,uid,cid,generation,epoch,revision,session_hash,run_id,
      command_revision,action,direction,foot_seq,opened_ms,issued_ms,expires_ms)
     SELECT 1,?,?,?,?,?,?,?,?,1,?,?,?,n.at,n.at,n.at+? FROM n
     WHERE EXISTS(${exactFoot})
     ON CONFLICT(singleton) DO UPDATE SET domain=excluded.domain,uid=excluded.uid,cid=excluded.cid,generation=excluded.generation,
      epoch=excluded.epoch,revision=excluded.revision,session_hash=excluded.session_hash,run_id=excluded.run_id,
      command_revision=1,action=excluded.action,direction=excluded.direction,foot_seq=excluded.foot_seq,
      opened_ms=excluded.opened_ms,issued_ms=excluded.issued_ms,expires_ms=excluded.expires_ms
     WHERE isolated_simulation_intent.run_id<>excluded.run_id AND
      (isolated_simulation_intent.action='disconnect' OR isolated_simulation_intent.expires_ms<=excluded.opened_ms)
     RETURNING command_revision,issued_ms,expires_ms`).bind(...args(s),c.action,c.direction,c.footSeq,lifetime,...proofArgs(s,c.footSeq)).first()??null}
   catch{return null}
  },
  async update(s,c,expected){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!commandOk(c)||!nat(expected)||expected<1)return null;
   try{return await db.prepare(`UPDATE isolated_simulation_intent SET command_revision=command_revision+1,
     action=?,direction=?,foot_seq=?,issued_ms=${wall}
     WHERE singleton=1 AND ${key} AND command_revision=? AND action<>'disconnect'
     AND ${wall}<expires_ms AND ${wall}>=issued_ms AND EXISTS(${exactFoot})
     RETURNING command_revision,issued_ms,expires_ms`).bind(c.action,c.direction,c.footSeq,...args(s),expected,...proofArgs(s,c.footSeq)).first()??null}
   catch{return null}
  },
  async read(s){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN)return null;
   try{return await db.prepare(`SELECT command_revision,${effectiveAction} AS action,
     CASE WHEN action='steer' AND ${wall}-issued_ms>1000 THEN 'none' ELSE direction END direction,
     foot_seq,issued_ms,expires_ms FROM isolated_simulation_intent
     WHERE singleton=1 AND ${key} AND ${wall}<expires_ms AND ${wall}>=issued_ms
     AND EXISTS(${currentFoot})`).bind(...args(s),...proofArgs(s,0).slice(0,-1)).first()??null}
   catch{return null}
  },
  // Append this predicate to the same atomic physical receipt writer. A
  // command change/logout/expired lease makes the old computed frame fail.
  fence(s,commandRevision,action){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!nat(commandRevision)||commandRevision<1||!['steer','hold','help'].includes(action))return null;
   return {sql:` AND EXISTS(SELECT 1 FROM isolated_simulation_intent WHERE singleton=1 AND ${key}
    AND command_revision=? AND ${effectiveAction}=? AND action<>'disconnect' AND ${wall}<expires_ms AND ${wall}>=issued_ms)
    AND EXISTS(${currentFoot})`,args:[...args(s),commandRevision,action,...proofArgs(s,0).slice(0,-1)]}
  }
 })
}
