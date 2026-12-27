// Candidate only: no route, binding, scheduled job or automatic production
// migration. Existing roles remain the same entities. The independent
// operator must provide exact reviewed identity scope, approval, and a
// verified private durable backup owner.
import {newBlankPlayer} from './player-shape.mjs';
import {sceneCondition,sceneVitals,readWorld63LocationArmor} from './player-scene-condition.mjs';
import {writeState} from './storage.mjs';

export const formalRoleShapeUpgradeAuthority=Symbol('formal role shape independent operator');
const policy='world63-player-role-missing-fields-v1';
const maxBatch=32,healthDefault=100;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const nat=(x,l=0)=>Number.isSafeInteger(x)&&x>=l;
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:@-]{1,128}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const h=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const own=(p,k)=>Object.hasOwn(p,k);
const typed=(p,k)=>own(p,k)&&p[k]!==null&&p[k]!==undefined;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof s==='string'?s:JSON.stringify(s)))),x=>x.toString(16).padStart(2,'0')).join('');
const refusal=code=>({ok:false,code,writes:0});
const get=(db,sql,...p)=>db.prepare(sql).bind(...p).first();
const readBody=s=>{try{const a=JSON.parse(s);return plain(a)?a:null}catch{return null}};
const validHP=n=>nat(n)&&n<=100;
const activeMarker=p=>['incident','combatInjuredAt','combatRecoverAt','combatKnockdown','knockedOutUntil','downedAt','sceneHazard','waterRescue','lakeExposure','injuries','injury','formalClinicReceipts'].some(k=>typed(p,k)&&
  !(k==='injury'&&p[k]==='none')&&!(k==='knockedOutUntil'&&p[k]===0)&&!(Array.isArray(p[k])&&p[k].length===0));
const terminal=p=>p.deceased===true||p.deceased===1||p.incident?.stage==='dead'||typed(p,'lifeStatus')&&!['active','alive'].includes(p.lifeStatus);
const identity=(p,r)=>key(p?.cid)&&nat(p.generation,1)&&p.cid===r?.cid&&p.generation===r?.generation;
const validShape=p=>{
 if(typed(p,'vitals')&&!plain(p.vitals))return false;
 if(typed(p,'fitness')&&(!nat(p.fitness)||p.fitness>100))return false;
 if(sceneVitals(p).natural===null)return false;
 if(!['head','torso','legs'].every(slot=>readWorld63LocationArmor(p,slot).ok))return false;
 const riot=p.vitals?.riotShield;
 return riot==null||plain(riot)&&key(riot.key)&&nat(riot.max,1)&&riot.max<=100&&nat(riot.durability)&&riot.durability<=riot.max;
};
const outcome=(status,actor)=>({status,actor});

// Explicit default for genuinely newly created blank roles only. The existing
// registrar and empty-world preprovision guard are not silently altered.
export function newRoleHealthShape(){return {...newBlankPlayer(),health:healthDefault}}

// sceneVitals explicitly defines absent health as 100; do not change an own
// value (including invalid/null/0) or persist the dynamic natural shield.
export function normalizeExistingRoleHealth(actor,verifiedRole,worldMs){
 if(!plain(actor)||!identity(actor,verifiedRole)||!nat(worldMs))return outcome('identity-review',actor);
 if(own(actor,'health'))return outcome(validHP(actor.health)?'explicit-health-preserved':'malformed-health-review',actor);
 try{
  if(terminal(actor)||activeMarker(actor)||!validShape(actor))return outcome('injury-or-shape-review',actor);
  if(sceneVitals(actor).health!==healthDefault)return outcome('health-default-unverified',actor);
  const upgraded={...actor,health:healthDefault};
  if(!same(sceneCondition(actor,worldMs,true),sceneCondition(upgraded,worldMs,true)))return outcome('projection-review',actor);
  return outcome('health-default-added',upgraded);
 }catch{return outcome('injury-or-shape-review',actor)}
}

// Separate first-identity operation, not a new player or a replacement life.
// Reuses the actual registrar's UUIDv4/generation=1 rule exactly once.
function normalizeMissingRoleIdentity(actor,verifiedRole,cid){
 if(!plain(actor)||!uuid(cid)||verifiedRole?.cid!==null||verifiedRole.generation!==null)return outcome('identity-review',actor);
 if(own(actor,'cid')||own(actor,'generation'))return outcome('identity-present-or-partial-review',actor);
 if(terminal(actor)||activeMarker(actor)||!validShape(actor)||own(actor,'health')&&!validHP(actor.health)||actor.health===0)return outcome('injury-or-shape-review',actor);
 return outcome('first-cid-added',{...actor,cid,generation:1});
}

// Only actual registered account entities. This code never reads or writes the
// generated NPC state, economic principals, C38 population or account UID.
const epochSql="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND request_id='national-initial-world.formal.v2' AND command='initial-national-world' AND delta=0 AND version=2";
const snapshotSql=`WITH requested AS(SELECT json_extract(value,'$.uid') uid FROM json_each(?)),
 e AS(${epochSql}) SELECT q.uid,w.version worldVersion,w.body worldBody,e.request_id epochId,e.world_ms epochAt,u.id registeredUid,p.revision,p.body roleBody
 FROM requested q CROSS JOIN society_world w CROSS JOIN e LEFT JOIN users u ON u.id=q.uid
 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=q.uid WHERE w.singleton=1 ORDER BY q.uid`;
const scopeKeys=['epochId','epochAt','worldVersion','worldMs'];
const sameKeys=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const baseTables=['society_pop_members','society_pop_legacy_identity','world63_c38_alias_index','society_npc_economic_principals'];
const motionTables=['world63_formal_motion_heads','world63_formal_motion_receipts','world63_formal_encounter_receipts'];
const mapRoles=roles=>roles.map(({uid,cid,generation})=>({uid,cid,generation})).sort((a,b)=>a.uid<b.uid?-1:a.uid>b.uid?1:0);
function scopeOK(a,mode,batchId,now){
 if(!plain(a)||a.verified!==true||a.source!=='formal-role-shape-operator-review-v1'||a.policy!==policy||
  a.action!==mode||a.batchId!==batchId||!id(a.approvalId)||!id(batchId)||!['health','cid'].includes(a.kind)||
  a.epochId!=='national-initial-world.formal.v2'||!nat(a.epochAt,1)||!nat(a.worldVersion,2)||!nat(a.worldMs,a.epochAt)||
  !nat(a.expiresRealMs)||a.expiresRealMs<=now||!Array.isArray(a.roles)||a.roles.length===0||a.roles.length>maxBatch)return false;
 const r=a.roles;
 if(!r.every(x=>plain(x)&&key(x.uid)&&(a.kind==='health'?key(x.cid)&&nat(x.generation,1):x.cid===null&&x.generation===null))||
   new Set(r.map(x=>x.uid)).size!==r.length||a.kind==='health'&&new Set(r.map(x=>x.cid)).size!==r.length)return false;
 if(mode!=='inspect'&&!h(a.planHash))return false;
 // Explicitly separate missing-identity migration and rollback approvals.
 if(mode!=='inspect'&&a.kind==='cid'&&a.firstIdentityMigrationApproved!==true)return false;
 if(mode==='rollback'&&a.kind==='cid'&&a.noDependentStateVerified!==true)return false;
 return true;
}
async function snapshot(db,scope){
 const requested=mapRoles(scope.roles),q=await db.prepare(snapshotSql).bind(JSON.stringify(requested)).all(),rows=q?.results;
 if(!Array.isArray(rows)||rows.length!==requested.length)return null;
 const first=rows[0],head=readBody(first.worldBody);
 if(!head||head.format!==2||!sameKeys(first,scope,['epochId','epochAt','worldVersion'])||head.now!==scope.worldMs||
   !nat(head.now,scope.epochAt)||['people','firms','npcs','cases','projects'].some(k=>own(head,k))||
   JSON.stringify({...head,format:2})!==first.worldBody||
   rows.some((r,i)=>r.uid!==requested[i].uid||!sameKeys(r,first,['worldVersion','worldBody','epochId','epochAt'])))return null;
 return {head,worldBody:first.worldBody,epochId:first.epochId,epochAt:first.epochAt,version:first.worldVersion,worldMs:head.now,rows};
}
async function identityTables(db,rollback=false){
 const names=rollback?[...baseTables,...motionTables]:baseTables;
 const r=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+names.map(()=>'?').join(',')+")").bind(...names).all();
 return Array.isArray(r?.results)&&names.every(name=>r.results.some(x=>x.name===name));
}
// Collision with all currently implemented formal identity/typed registries.
// Numeric public UID and civic identity number are independently owned.
const collisionSql=(alias,exceptOwn=false)=>`EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=json_extract(${alias}.value,'$.newCid')${exceptOwn?" AND NOT(e.kind='people' AND e.entity_id=json_extract("+alias+".value,'$.uid'))":""})
 OR EXISTS(SELECT 1 FROM society_pop_members m WHERE m.cid=json_extract(${alias}.value,'$.newCid'))
 OR EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=json_extract(${alias}.value,'$.newCid'))
 OR EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE a.formal_cid=json_extract(${alias}.value,'$.newCid'))
 OR EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.cid=json_extract(${alias}.value,'$.newCid'))`;
const dependentMotionSql=alias=>`EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.cid=json_extract(${alias}.value,'$.newCid'))
 OR EXISTS(SELECT 1 FROM world63_formal_motion_receipts r WHERE r.cid=json_extract(${alias}.value,'$.newCid'))
 OR EXISTS(SELECT 1 FROM world63_formal_encounter_receipts r WHERE r.actor_cid=json_extract(${alias}.value,'$.newCid') OR r.npc_cid=json_extract(${alias}.value,'$.newCid'))`;
async function hasCollision(db,rows){
 const r=await get(db,`SELECT EXISTS(SELECT 1 FROM json_each(?) j WHERE ${collisionSql('j')}) blocked`,JSON.stringify(rows.map(({uid,newCid})=>({uid,newCid}))));
 return !r||r.blocked!==0;
}
const receiptId=(batchId,action)=>'role-shape:'+batchId+':'+action;
function receiptCommand(document,planHash,action,approvalId,upgradeVersion){
 return JSON.stringify({policy,batchId:document.batchId,kind:document.kind,action,planHash,approvalId,
  ...(action==='rollback'?{upgradeVersion}:{}),roleCount:document.rows.length});
}
const findReceipt=(db,batchId,action)=>get(db,'SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?','',receiptId(batchId,action));
function sameReceipt(r,command){return r?.command===command&&r.delta===0&&nat(r.version,3)}
function resultReceipt(r,replay){return {ok:true,receiptRecorded:true,replayed:replay,version:r.version,writes:replay?0:1,currentRoleStateNotClaimed:replay}}
function canRead(env){return env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.XILE_DB?.prepare&&env.XILE_DB?.batch}
function privateDocument(d){return plain(d)&&d.policy===policy&&id(d.batchId)&&id(d.inspectApprovalId)&&['health','cid'].includes(d.kind)&&Array.isArray(d.rows)&&d.rows.length>0&&d.rows.length<=maxBatch&&Array.isArray(d.roles)&&
  h(d.worldHeadDigest)&&d.rows.every(x=>plain(x)&&key(x.uid)&&typeof x.beforeBody==='string'&&typeof x.afterBody==='string'&&nat(x.beforeRevision))}
const receiptGuardBase=`EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND body=?)
 AND EXISTS(${epochSql} AND request_id=? AND world_ms=?)
 AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE NOT EXISTS(
 SELECT 1 FROM society_entities p JOIN users u ON u.id=p.entity_id WHERE p.kind='people' AND p.entity_id=json_extract(j.value,'$.uid')
 AND p.revision=json_extract(j.value,'$.revision') AND p.body=json_extract(j.value,'$.body')))`;

// Same existing writeState and society_guard CAS; one additional receipt
// predicate binds every authorized before-image in the same D1 transaction.
// Do not mutate the head/clock, other actor rows or any finance record.
async function applyBatch(db,snap,doc,hash,scope,action,priorReceipt=null){
 const rollback=action==='rollback',base=snap.version,version=base+1;
 if(!nat(version,3)||base===Number.MAX_SAFE_INTEGER)return refusal('world-version-overflow');
 const rows=doc.rows.map(r=>({uid:r.uid,revision:rollback?priorReceipt.version:r.beforeRevision,body:rollback?r.afterBody:r.beforeBody,newCid:r.newCid}));
 const changes=Object.create(null),previous=new Map();
 for(const r of doc.rows){
  const found=snap.rows.find(x=>x.uid===r.uid),expected=rows.find(x=>x.uid===r.uid);
  const actor=readBody(rollback?r.beforeBody:r.afterBody);
  if(!found||found.registeredUid!==r.uid||found.roleBody!==expected.body||found.revision!==expected.revision||!actor||
    JSON.stringify(actor)!==(rollback?r.beforeBody:r.afterBody))return refusal('exact-role-preimage-changed');
  changes[r.uid]=actor;previous.set('people/'+r.uid,expected.body);
 }
 let guard=receiptGuardBase,bind=[base,snap.worldBody,snap.epochId,snap.epochAt,JSON.stringify(rows)];
 if(doc.kind==='cid'){
  if(!await identityTables(db,rollback))return refusal('identity-registry-unverified');
  // First issuance cannot collide; rollback removes no identity if any
  // downstream canonical or movement already cites it.
  guard+=` AND NOT EXISTS(SELECT 1 FROM json_each(?) j WHERE (${collisionSql('j',rollback)}${rollback?' OR '+dependentMotionSql('j'):''}))`;bind.push(JSON.stringify(rows));
  if(rollback&&base!==priorReceipt.version)return refusal('identity-rollback-after-world-change');
 }
 const command=receiptCommand(doc,hash,action,scope.approvalId,priorReceipt?.version);
 const marker=db.prepare(`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('',?,?,0,?,CASE WHEN (${guard}) THEN ? ELSE NULL END)`)
  .bind(receiptId(doc.batchId,action),command,version,...bind,snap.worldMs);
 const staged={...snap.head,people:changes};
 let receipt,acknowledged=false,failed='';
 try{await db.batch([marker,...writeState(db,staged,version,previous)]);acknowledged=true}catch(e){failed=String(e?.message??'')}
 // Known D1/SQLite conflicts are atomic failures. An arbitrary lost reply is
 // not proof that either this attempt or another writer committed the receipt.
 try{receipt=await findReceipt(db,doc.batchId,action)}catch{return {ok:false,code:'write-outcome-unconfirmed',writes:null}}
 const exact=sameReceipt(receipt,command)&&receipt.version===version&&receipt.world_ms===snap.worldMs;
 if(exact){
  if(acknowledged)return {...resultReceipt(receipt,false),rolesChanged:doc.rows.length};
  if(/UNIQUE constraint/i.test(failed))return resultReceipt(receipt,true);
  return {...resultReceipt(receipt,false),recovered:true,writes:null};
 }
 if(receipt)return refusal('request-conflict');
 return /society_conflict|NOT NULL constraint|UNIQUE constraint/i.test(failed)?refusal('world-or-role-CAS-conflict'):
  {ok:false,code:'write-outcome-unconfirmed',writes:null};
}

/**
 * readApproval is the trusted operator, never a request/browser. backup.put/get
 * must select an authorized PRIVATE durable immutable backup outside the
 * game world; it stores exact pre/postimages, no credentials. Only a digest
 * and counts reach the existing zero-delta audit receipt or result.
 */
export function createFormalRoleShapeUpgrade({readApproval,backup,now=()=>Date.now(),newCid=()=>crypto.randomUUID()}={}){
 if(typeof readApproval!=='function'||typeof backup?.put!=='function'||typeof backup?.get!=='function'||typeof now!=='function'||typeof newCid!=='function')
  throw new TypeError('operator approval and private durable backup owners required');
 const issued=new WeakMap();
 const permit=async(env,action,batchId,planHash=null)=>{
  if(!canRead(env)||!id(batchId))return null;
  const a=await readApproval(env,{action,batchId,planHash});
  return scopeOK(a,action,batchId,now())&&(action==='inspect'||a.planHash===planHash)?a:null;
 };
 const matchScope=(s,d)=>s.kind===d.kind&&s.epochId===d.epochId&&s.epochAt===d.epochAt&&same(mapRoles(s.roles),d.roles);
 const backupKey=(batchId,hash)=>policy+':'+batchId+':'+hash;
 const recoverBackup=async(env,batchId,hash)=>{
  const saved=await backup.get(env,backupKey(batchId,hash));
  if(saved?.private!==true||saved.immutable!==true||saved.durable!==true||!privateDocument(saved.document)||
    saved.document.batchId!==batchId||await sha(saved.document)!==hash)return null;
  return saved.document;
 };
 return Object.freeze({
  async inspect(env,{batchId}={},authority){
   if(authority!==formalRoleShapeUpgradeAuthority)return refusal('operator-required');
   try{
    const a=await permit(env,'inspect',batchId);if(!a)return refusal('approved-scope-required');
    const db=env.XILE_DB,s=await snapshot(db,a);if(!s)return refusal('current-formal-world-unverified');
    if(a.kind==='cid'&&!await identityTables(db))return refusal('identity-registry-unverified');
    const roles=mapRoles(a.roles),counts=Object.create(null),changed=[],seen=new Set();
    for(const r of roles){
     const row=s.rows.find(x=>x.uid===r.uid),p=readBody(row?.roleBody);
     let plan;
     if(!row||row.registeredUid!==r.uid||!nat(row.revision)||row.revision>s.version||!p||
        JSON.stringify(p)!==row.roleBody)plan=outcome('role-before-image-review',p);
     else if(a.kind==='health')plan=normalizeExistingRoleHealth(p,r,s.worldMs);
     else {
      // Generate a new UUID only for a completely missing first identity;
      // never change an existing CID/generation or a partial historical record.
      plan=own(p,'cid')||own(p,'generation')?outcome('identity-present-or-partial-review',p):
       normalizeMissingRoleIdentity(p,r,newCid());
     }
     counts[plan.status]=(counts[plan.status]??0)+1;
     if(plan.status==='health-default-added'||plan.status==='first-cid-added'){
      if(a.kind==='cid'&&(seen.has(plan.actor.cid)||plan.actor.cid===r.uid))return refusal('proposed-cid-collision');
      if(a.kind==='cid')seen.add(plan.actor.cid);
      changed.push({uid:r.uid,beforeRevision:row.revision,beforeBody:row.roleBody,afterBody:JSON.stringify(plan.actor),...(a.kind==='cid'?{newCid:plan.actor.cid}:{})});
     }
    }
    if(a.kind==='cid'&&changed.length&&await hasCollision(db,changed))return refusal('proposed-cid-collision');
    if(!changed.length)return {ok:true,kind:a.kind,counts,eligible:0,writes:0};
    const document={policy,batchId,kind:a.kind,inspectApprovalId:a.approvalId,epochId:s.epochId,epochAt:s.epochAt,baseVersion:s.version,baseWorldMs:s.worldMs,
     worldHeadDigest:await sha(s.worldBody),roles,rows:changed};
    const planHash=await sha(document),result=Object.freeze({ok:true,kind:a.kind,counts:Object.freeze({...counts}),eligible:changed.length,planHash,writes:0});
    issued.set(result,document);return result;
   }catch{return refusal('read-unavailable')}
  },
  async commit(env,plan,authority){
   if(authority!==formalRoleShapeUpgradeAuthority||!issued.has(plan))return refusal('operator-and-reviewed-plan-required');
   const d=issued.get(plan),hash=plan.planHash;
   try{
    const a=await permit(env,'commit',d.batchId,hash);if(!a||!matchScope(a,d)||a.worldVersion!==d.baseVersion||a.worldMs!==d.baseWorldMs)return refusal('batch-approval-mismatch');
    const db=env.XILE_DB,command=receiptCommand(d,hash,'commit',a.approvalId);
    const old=await findReceipt(db,d.batchId,'commit');
    if(old)return sameReceipt(old,command)?resultReceipt(old,true):refusal('request-conflict');
    const s=await snapshot(db,a);if(!s||await sha(s.worldBody)!==d.worldHeadDigest)return refusal('world-preimage-changed');
    let saved=await recoverBackup(env,d.batchId,hash);
    if(!saved){await backup.put(env,backupKey(d.batchId,hash),d);saved=await recoverBackup(env,d.batchId,hash);}
    if(!saved||!same(saved,d))return refusal('private-durable-backup-unverified');
    // Exact approval, identity scope and current world are reread after backup.
    const fresh=await permit(env,'commit',d.batchId,hash);
    if(!fresh||!matchScope(fresh,d)||fresh.approvalId!==a.approvalId||!sameKeys(fresh,a,scopeKeys))return refusal('batch-approval-changed');
    return await applyBatch(db,s,d,hash,a,'commit');
   }catch{return refusal('commit-unavailable')}
  },
  async rollback(env,{batchId,planHash}={},authority){
   if(authority!==formalRoleShapeUpgradeAuthority||!id(batchId)||!h(planHash))return refusal('operator-required');
   try{
    const a=await permit(env,'rollback',batchId,planHash);if(!a)return refusal('rollback-approval-required');
    const d=await recoverBackup(env,batchId,planHash);if(!d||!matchScope(a,d))return refusal('private-backup-or-scope-unverified');
    const db=env.XILE_DB,prior=await findReceipt(db,batchId,'commit');
    let original;try{original=JSON.parse(prior?.command)}catch{return refusal('original-receipt-unverified')}
    if(!original||!sameReceipt(prior,receiptCommand(d,planHash,'commit',original.approvalId))||prior.version!==d.baseVersion+1||prior.world_ms!==d.baseWorldMs)return refusal('original-receipt-unverified');
    const command=receiptCommand(d,planHash,'rollback',a.approvalId,prior.version),old=await findReceipt(db,batchId,'rollback');
    if(old)return sameReceipt(old,command)?resultReceipt(old,true):refusal('request-conflict');
    const s=await snapshot(db,a);if(!s)return refusal('rollback-world-unverified');
    return await applyBatch(db,s,d,planHash,a,'rollback',prior);
   }catch{return refusal('rollback-unavailable')}
  }
 });
}
