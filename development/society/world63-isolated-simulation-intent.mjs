// Default-off, private single-role command interface. Caller is the trusted
// server owner, never a browser body. No location, damage, currency or
// world-clock mutation. An old command can never authorize a later write.
const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const isText=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const baseScopeOk=s=>s&&[s.domain,s.uid,s.cid,s.epoch].every(isText)&&/^qa-isolated-/.test(s.domain)&&
 nat(s.generation)&&s.generation>0&&nat(s.revision)&&hex(s.session);
const scopeOk=s=>baseScopeOk(s)&&id(s.run);
const commandOk=c=>c&&['steer','hold','help','disconnect'].includes(c.action)&&
 (c.action==='steer'?['north','south','east','west'].includes(c.direction):c.direction==='none')&&nat(c.footSeq);
const args=s=>[s.domain,s.uid,s.cid,s.generation,s.epoch,s.revision,s.session,s.run];
const key='domain=? AND uid=? AND cid=? AND generation=? AND epoch=? AND revision=? AND session_hash=? AND run_id=?';
// Admission and cross-mode exclusion must agree even while an old foot still exists.
const currentEpoch=`m.world_epoch=(SELECT request_id||':'||world_ms FROM society_receipts
  WHERE actor='' AND delta=0 AND command='initial-national-world' AND
   ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
  ORDER BY version DESC LIMIT 1)`;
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
 AND ${currentEpoch}
 AND json_extract(p.body,'$.cid')=i.cid AND COALESCE(json_extract(p.body,'$.generation'),1)=i.generation
 AND COALESCE(json_type(p.body,'$.deceased'),'null')<>'true'
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
 AND EXISTS(SELECT 1 FROM isolated_bootstrap_marker WHERE singleton=1 AND scope='simulation:'||i.domain)`;
const proofArgs=(s,foot)=>[s.session,s.domain,s.uid,s.cid,s.generation,s.epoch,s.revision,foot];
const exactFoot=proof.replace('m.seq>=?','m.seq=?');
const currentFoot=proof.replace('m.seq>=?','m.seq>=(SELECT foot_seq FROM isolated_simulation_intent WHERE singleton=1)');
// A foreign motion consumer cannot acquire or write the same isolated
// physical cursor while a durable command owns it, even after the DO that
// started it has restarted. Match the actual current role, active managed
// session, epoch and expiry. Revoked/expired/disconnected intents cease
// blocking, and their old writer's own exact fence independently fails.
const activeIntentSQL=`
 SELECT 1 FROM isolated_simulation_intent c
 JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=c.domain AND i.uid=c.uid AND i.cid=c.cid AND i.generation=c.generation
 JOIN sessions s ON s.token_hash=c.session_hash AND s.user_id=c.uid AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 JOIN isolated_login_grants g ON g.domain=c.domain AND g.uid=c.uid AND g.cid=c.cid AND g.generation=c.generation AND g.session_hash=s.token_hash
 JOIN world63_bus_motion m ON m.uid=c.uid AND m.cid=c.cid AND m.generation=c.generation AND m.world_epoch=c.epoch AND m.revision=c.revision
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid
 JOIN society_world w ON w.singleton=1 AND p.revision<=w.version AND json_extract(w.body,'$.format')=2
 WHERE c.singleton=1 AND c.domain=? AND c.action<>'disconnect' AND c.expires_ms>${wall}
 AND g.consumed_ms IS NOT NULL AND g.revoked_ms IS NULL AND g.session_expires_ms>${wall}
 AND m.lease IS NULL AND m.seq>=c.foot_seq
 AND ${currentEpoch}
 AND json_extract(p.body,'$.cid')=c.cid AND COALESCE(json_extract(p.body,'$.generation'),1)=c.generation
 AND EXISTS(SELECT 1 FROM isolated_bootstrap_marker WHERE singleton=1 AND scope='simulation:'||i.domain)`;
export function otherMotionIntentFence(env){
 if(!simulationIntentEnabled(env))return {sql:'',args:[]};
 const domain=env.WORLD63_ISOLATED_SCENE_DOMAIN;
 if(typeof domain!=='string'||!/^qa-isolated-/.test(domain))return null;
 return {sql:' AND NOT EXISTS('+activeIntentSQL+')',args:[domain]}
}
export async function blocksOtherSimulationMotion(env){
 const gate=otherMotionIntentFence(env);
 if(!gate)return true;
 if(!gate.sql)return false;
 try{
  const row=await env.WORLD63_PRIVATE_SIM_DB.prepare('SELECT 1 AS allowed WHERE 1'+gate.sql).bind(...gate.args).first();
  return row?.allowed!==1
 }catch{return true}
}
const effectiveAction=`CASE WHEN action='steer' AND ${wall}-issued_ms>1000 THEN 'hold' ELSE action END`;
export const simulationIntentEnabled=env=>env?.WORLD63_ISOLATED_INTENT_ROLLOUT==='private-command-v1'&&
 !env.XILE_DB&&!!env.WORLD63_PRIVATE_SIM_DB?.prepare;
export const simulationIntentScope=(q,session,run)=>({domain:q.a.domain,uid:q.a.uid,cid:q.a.cid,
 generation:q.a.generation,epoch:q.from.epoch,revision:q.from.revision,session,run});
export const simulationIntentCommand=(intent,footSeq)=>({
 action:intent.op==='steer'&&intent.direction==='hold'?'hold':intent.op,
 direction:intent.op==='steer'&&intent.direction!=='hold'?intent.direction:'none',footSeq
});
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
      opened_ms=excluded.opened_ms,issued_ms=excluded.issued_ms,expires_ms=excluded.expires_ms,writer_id=NULL,writer_until_ms=NULL
     WHERE isolated_simulation_intent.run_id<>excluded.run_id AND
      (isolated_simulation_intent.action='disconnect' OR isolated_simulation_intent.expires_ms<=excluded.opened_ms
       -- New request passed the exact, current identity/epoch/foot proof above.
       -- An old intent scoped to a superseded role, epoch or revision cannot
       -- authorize a writer, and must not hold the new current cursor hostage.
       OR isolated_simulation_intent.domain<>excluded.domain OR isolated_simulation_intent.uid<>excluded.uid
       OR isolated_simulation_intent.cid<>excluded.cid OR isolated_simulation_intent.generation<>excluded.generation
       OR isolated_simulation_intent.epoch<>excluded.epoch OR isolated_simulation_intent.revision<>excluded.revision
       OR NOT EXISTS(SELECT 1 FROM sessions prior JOIN isolated_login_grants g ON g.session_hash=prior.token_hash
        WHERE prior.token_hash=isolated_simulation_intent.session_hash AND prior.user_id=isolated_simulation_intent.uid
        AND prior.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND g.revoked_ms IS NULL
        AND g.domain=isolated_simulation_intent.domain AND g.uid=isolated_simulation_intent.uid
        AND g.cid=isolated_simulation_intent.cid AND g.generation=isolated_simulation_intent.generation
        AND g.consumed_ms IS NOT NULL AND g.session_expires_ms>excluded.opened_ms))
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
  // Non-positional stop only: the owner authenticates the same live run
  // and an exact footprint it actually returned. The SQL itself selects
  // the CURRENT foot under the same identity/session/epoch proof. A newer
  // physical frame may commit before this stop, never after it. No stale
  // steering, help, coordinate or time input can use this admission.
  async stopAtCurrent(s,observed,expected){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!nat(observed)||!nat(expected)||expected<1)return null;
   try{return await db.prepare(`UPDATE isolated_simulation_intent SET command_revision=command_revision+1,
     action='disconnect',direction='none',issued_ms=${wall},foot_seq=(SELECT seq FROM world63_bus_motion
      WHERE uid=? AND cid=? AND generation=? AND world_epoch=? AND revision=? AND lease IS NULL)
     WHERE singleton=1 AND ${key} AND command_revision=? AND action<>'disconnect'
     AND ${wall}<expires_ms AND ${wall}>=issued_ms AND EXISTS(${proof})
     RETURNING command_revision,issued_ms,expires_ms,foot_seq`)
    .bind(s.uid,s.cid,s.generation,s.epoch,s.revision,...args(s),expected,...proofArgs(s,observed)).first()??null}
   catch{return null}
  },
  // Owner restart/lost acknowledgment: only the same current session
  // may recover a durable run, and only when no writer lease is live.
  async recover(s){
   if(!baseScopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN)return null;
   try{return await db.prepare(`SELECT run_id,command_revision,expires_ms FROM isolated_simulation_intent
     WHERE singleton=1 AND domain=? AND uid=? AND cid=? AND generation=? AND epoch=? AND revision=? AND session_hash=?
     AND action<>'disconnect' AND ${wall}<expires_ms AND (writer_id IS NULL OR writer_until_ms<=${wall})
     AND EXISTS(${currentFoot})`).bind(s.domain,s.uid,s.cid,s.generation,s.epoch,s.revision,s.session,...proofArgs(s,0).slice(0,-1)).first()??null}
   catch{return null}
  },
  async claimWriter(s,writer,ttl=30000,expectedFoot=null){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!id(writer)||!nat(ttl)||ttl<1000||ttl>30000||expectedFoot!==null&&!nat(expectedFoot))return null;
   try{return await db.prepare(`UPDATE isolated_simulation_intent SET writer_id=?,writer_until_ms=MIN(expires_ms,${wall}+?)
     WHERE singleton=1 AND ${key} AND action<>'disconnect' AND ${wall}<expires_ms
     AND (writer_id IS NULL OR writer_until_ms<=${wall})
     AND EXISTS(${expectedFoot===null?currentFoot:exactFoot}) RETURNING writer_until_ms`).bind(writer,ttl,...args(s),...(expectedFoot===null?proofArgs(s,0).slice(0,-1):proofArgs(s,expectedFoot))).first()??null}
   catch{return null}
  },
  async renewWriter(s,writer,ttl=30000){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!id(writer)||!nat(ttl)||ttl<1000||ttl>30000)return null;
   try{return await db.prepare(`UPDATE isolated_simulation_intent SET writer_until_ms=MIN(expires_ms,${wall}+?)
     WHERE singleton=1 AND ${key} AND writer_id=? AND writer_until_ms>${wall}
     AND action<>'disconnect' AND ${wall}<expires_ms
     AND EXISTS(${currentFoot}) RETURNING writer_until_ms`).bind(ttl,...args(s),writer,...proofArgs(s,0).slice(0,-1)).first()??null}
   catch{return null}
  },
  async releaseWriter(s,writer){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!id(writer))return null;
   try{return await db.prepare(`UPDATE isolated_simulation_intent SET writer_id=NULL,writer_until_ms=NULL
     WHERE singleton=1 AND ${key} AND writer_id=? RETURNING command_revision`).bind(...args(s),writer).first()??null}
   catch{return null}
  },
  async finish(s,expected){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!nat(expected)||expected<1)return null;
   try{return await db.prepare(`UPDATE isolated_simulation_intent SET command_revision=command_revision+1,
     action='disconnect',direction='none',issued_ms=${wall}
     WHERE singleton=1 AND ${key} AND command_revision=? AND action<>'disconnect'
     AND ${wall}<expires_ms AND ${wall}>=issued_ms AND EXISTS(${currentFoot}) RETURNING command_revision`)
     .bind(...args(s),expected,...proofArgs(s,0).slice(0,-1)).first()??null}
   catch{return null}
  },
  async read(s,writer=null){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||writer!==null&&!id(writer))return null;
   try{return await db.prepare(`SELECT command_revision,${effectiveAction} AS action,
     CASE WHEN action='steer' AND ${wall}-issued_ms>1000 THEN 'none' ELSE direction END direction,
     foot_seq,issued_ms,expires_ms FROM isolated_simulation_intent
     WHERE singleton=1 AND ${key} AND ${wall}<expires_ms AND ${wall}>=issued_ms
     AND EXISTS(${currentFoot})${writer!==null?` AND writer_id=? AND writer_until_ms>${wall}`:''}`).bind(...args(s),...proofArgs(s,0).slice(0,-1),...(writer!==null?[writer]:[])).first()??null}
   catch{return null}
  },
  // Append this predicate to the same atomic physical receipt writer. A
  // command change/logout/expired lease makes the old computed frame fail.
  fence(s,commandRevision,action,writer){
   if(!scopeOk(s)||s.domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN||!nat(commandRevision)||commandRevision<1||!['steer','hold','help'].includes(action)||!id(writer))return null;
   return {sql:` AND EXISTS(SELECT 1 FROM isolated_simulation_intent WHERE singleton=1 AND ${key}
    AND command_revision=? AND ${effectiveAction}=? AND writer_id=? AND writer_until_ms>${wall}
    AND action<>'disconnect' AND ${wall}<expires_ms AND ${wall}>=issued_ms)
    AND EXISTS(${currentFoot})`,args:[...args(s),commandRevision,action,writer,...proofArgs(s,0).slice(0,-1)]}
  }
 })
}
