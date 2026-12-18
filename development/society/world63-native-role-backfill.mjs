// Offline candidate for an operator-approved, one-role CID backfill. Not mounted
// as a Worker route; no request input can opt into this transaction.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[a-f0-9]{64}$/;
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const epochId='national-initial-world.formal.v2';
const commandType='world63NativeRoleBackfill.v1';
const text=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim();
const deny=reason=>({ok:false,reason});
const isObject=p=>!!p&&typeof p==='object'&&!Array.isArray(p);
const incompatible=['leasedHomeBuild','railJourney','metro2Journey','tram','ride','highwayJourney','busJourney','busRide','coastJourney','coastRide','assignment'];
async function sha(body){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
export const roleBodyProof=(uid,epochMs,generation,revision,body)=>sha(
 JSON.stringify([commandType,epochId,epochMs,uid,generation,revision,body]));
const sameEpoch=`r.actor='' AND r.request_id='national-initial-world.formal.v2'
 AND r.command='initial-national-world' AND r.delta=0 AND r.version=2`;
const snapshot=`SELECT w.version,json_extract(w.body,'$.now') AS processed,
 r.world_ms AS epochMs,e.revision,e.body,EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) AS privileged
 FROM society_world w JOIN society_receipts r ON ${sameEpoch}
 JOIN users u ON u.id=?1 JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 WHERE w.singleton=1 AND w.version>=2 AND json_extract(w.body,'$.format')=2
 AND json_type(w.body,'$.now')='integer'`;
const matched=`SELECT 1 FROM society_world w JOIN society_receipts r ON ${sameEpoch}
 JOIN users u ON u.id=?1 JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 WHERE w.singleton=1 AND w.version=?2 AND json_extract(w.body,'$.format')=2
 AND json_type(w.body,'$.now')='integer' AND json_extract(w.body,'$.now')=?3
 AND r.world_ms=?4 AND e.revision=?5 AND e.body=?6
 AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id)`;
const receiptSQL=`SELECT command,version,world_ms,delta FROM society_receipts WHERE actor=? AND request_id=?`;

export async function backfillOrdinaryRoleCid(env,approved){
 if(env?.WORLD63_ROLE_CID_BACKFILL!=='offline-precheck-v1'||!env.XILE_DB?.prepare||
    !text(env.XILE_OWNER_UID))return deny('offline-operator-config-required');
 if(approved?.epochId!==epochId||!valid(approved.epochMs)||!text(approved.uid)||
    !valid(approved.generation)||approved.generation===0||typeof approved.roleProof!=='string'||
    !hex.test(approved.roleProof))return deny('invalid-approval');
 const {uid,epochMs,generation,roleProof}=approved,db=env.XILE_DB;
 if(uid===env.XILE_OWNER_UID)return deny('privileged-role');
 const requestId='world63-native-role:'+await sha(JSON.stringify([epochId,epochMs,uid,generation]));
 const load=async()=>db.prepare(snapshot).bind(uid).first();
 const readReceipt=async()=>db.prepare(receiptSQL).bind(uid,requestId).first();
 let row,person,prior;
 try{
  row=await load();
  if(!row||row.epochMs!==epochMs||!valid(row.processed)||row.processed<epochMs||
     !valid(row.version)||!valid(row.revision)||row.revision>row.version)return deny('wrong-world-or-role');
  if(row.privileged!==0)return deny('privileged-role');
  person=JSON.parse(row.body);
  if(!isObject(person))return deny('wrong-world-or-role');
  const currentGeneration=Object.hasOwn(person,'generation')?person.generation:1;
  if(currentGeneration!==generation)return deny('generation-mismatch');
  prior=await readReceipt();
 }catch{return deny('authority-unavailable')}
 if(prior){
  try{
   const saved=JSON.parse(prior.command);
   if(saved?.type!==commandType||saved.epochId!==epochId||
      saved.epochMs!==epochMs||saved.generation!==generation||saved.roleProof!==roleProof||
      !uuid.test(saved.cid)||person.cid!==saved.cid||person.generation!==generation||
      prior.delta!==0||!valid(prior.version)||prior.version>row.version||
      !valid(prior.world_ms)||prior.world_ms<epochMs||prior.world_ms>row.processed)
    return deny('receipt-conflict');
   return {ok:true,status:'replayed',cid:saved.cid,generation};
  }catch{return deny('receipt-conflict')}
 }
 if(Object.hasOwn(person,'cid'))return deny('existing-cid');
 if(incompatible.some(k=>Object.hasOwn(person,k)&&person[k]!=null)||
    person.incident!=null||person.swimming?.active===true||person.deceased===true||person.lifeStatus==='deceased'||person.suspended===true)
  return deny('dependent-state');
 if(await roleBodyProof(uid,epochMs,generation,row.revision,row.body)!==roleProof)return deny('role-changed');

 const cid=crypto.randomUUID(),version=row.version+1;
 if(!valid(version))return deny('version-exhausted');
 const command=JSON.stringify({type:commandType,epochId,epochMs,generation,roleProof,cid});
 try{
  // The guard and mutations are one D1 batch. Only one exact body/revision +
  // epoch/head wins. Advancing the version invalidates stale gameplay writers.
  // Neither the world body/clock nor any wallet/bank/lease row is written.
  const result=await db.batch([
   db.prepare(`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
    SELECT ?1,?7,?8,0,?9,?3 WHERE EXISTS(${matched})`)
    .bind(uid,row.version,row.processed,epochMs,row.revision,row.body,requestId,command,version),
   db.prepare(`UPDATE society_entities SET body=json_set(body,'$.cid',?3,'$.generation',?4),revision=?5
    WHERE kind='people' AND entity_id=?1 AND revision=?7 AND body=?8 AND EXISTS(
     SELECT 1 FROM society_receipts WHERE actor=?1 AND request_id=?2 AND version=?5 AND command=?6)`)
    .bind(uid,requestId,cid,generation,version,command,row.revision,row.body),
   db.prepare(`UPDATE society_world SET version=?3 WHERE singleton=1 AND version=?5 AND EXISTS(
     SELECT 1 FROM society_receipts WHERE actor=?1 AND request_id=?2 AND version=?3 AND command=?4)`)
    .bind(uid,requestId,version,command,row.version)
  ]);
  if(!Array.isArray(result)||result.length!==3||
     !result.every(r=>r.success===true&&r.meta?.changes===1))return deny('compare-and-swap-conflict');
  const committed=await load(),proof=await readReceipt();
  if(!committed||committed.epochMs!==epochMs||committed.version<version||
     proof?.version!==version||proof?.delta!==0||proof?.command!==command)
   return deny('verification-unavailable');
  const current=JSON.parse(committed.body);
  if(current?.cid!==cid||current.generation!==generation)return deny('verification-unavailable');
  return {ok:true,status:'assigned',cid,generation};
 }catch(e){
  return deny(/society_conflict|UNIQUE constraint/.test(e?.message)?'compare-and-swap-conflict':'batch-unavailable')
 }
}
