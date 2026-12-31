// Source-only static-map motion revision transition. No HTTP, DB binding,
// rollout or activation. The caller must be the existing formal motion owner,
// with the exact released static geometry and a separately approved transition.
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
export const staticMotionReanchorAuthority=Symbol('static motion reanchor candidate only');
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x;
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const hash=x=>sha(JSON.stringify(stable(x)));
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export async function formalMotionTopologyV2({staticMapRevision,epochId,epochAt,works={},development={},fronts=[]}={}){
 if(!H(staticMapRevision)||!S(epochId)||!N(epochAt)||!epochAt||!(plain(works)||Array.isArray(works))||!plain(development)||
   !Array.isArray(fronts)||fronts.length>1200||fronts.some(x=>!plain(x)||!N(x.firm))||new Set(fronts.map(x=>x.firm)).size!==fronts.length)return null;
 try{
  const tail=[epochId,epochAt,works,development,[...fronts].sort((a,b)=>a.firm-b.firm)];
  if(JSON.stringify(tail).length>800000)return null;
  const legacyTopologyHash=await hash(['formal-motion-topology-v1',...tail]);
  const topologyHash=await hash(['formal-motion-topology-v2',staticMapRevision,...tail]);
  return Object.freeze({staticMapRevision,epochId,epochAt,legacyTopologyHash,topologyHash,topologyRevision:parseInt(topologyHash.slice(0,12),16)});
 }catch{return null}
}
const activeTable='world63_formal_motion_static_revision_v1',intentTable='world63_formal_motion_static_reanchor_intent_v1';
const marker='static-reanchor-v2:';
const frontsSQL="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
const geometrySQL="SELECT version,json_extract(body,'$.now') processed,json_extract(body,'$.works') works,json_extract(body,'$.development') development,"+frontsSQL+" fronts FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2";
const actorSQL=`SELECT u.id uid,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND COALESCE(json_extract(e.body,'$.tram'),0)=0 AND COALESCE(json_extract(e.body,'$.railJourney'),0)=0`;
const activeAt=(alias='a')=>`${alias}.revision=(SELECT MAX(z.revision) FROM ${activeTable} z WHERE z.epoch_id=${alias}.epoch_id AND z.epoch_at=${alias}.epoch_at)`;
const currentGeometry=(alias='a')=>`EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.works') IS ${alias}.works AND json_extract(w.body,'$.development') IS ${alias}.development AND ${frontsSQL} IS ${alias}.fronts)`;
const knownPrior=(a,h)=>`EXISTS(SELECT 1 FROM ${activeTable} z WHERE z.epoch_id=${a}.epoch_id AND z.epoch_at=${a}.epoch_at AND z.revision<=${a}.revision AND (z.prior_topology_hash=${h}.topology_hash OR z.topology_hash=${h}.topology_hash))`;
const strictActorAtCommit=actorSQL.replace('SELECT u.id uid,json_extract(e.body,\'$.cid\') cid,json_extract(e.body,\'$.generation\') generation','SELECT 1').replace('u.id=?','u.id=NEW.subject_key AND json_extract(e.body,\'$.cid\')=NEW.cid AND json_extract(e.body,\'$.generation\')=NEW.generation');
const reanchorConditions=`NEW.subject_kind='player' AND NEW.kind='hold' AND NEW.expected_seq>=0 AND (NEW.x0,NEW.y0)=(NEW.x,NEW.y) AND h.topology_hash<>NEW.topology_hash AND NEW.source_receipt='${marker}'||NEW.request_id AND EXISTS(SELECT 1 FROM ${intentTable} k JOIN ${activeTable} a ON (a.epoch_id,a.epoch_at,a.revision)=(k.epoch_id,k.epoch_at,k.revision) JOIN world63_formal_motion_receipts o ON (o.epoch_id,o.epoch_at,o.subject_kind,o.subject_key,o.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)
 WHERE (k.request_id,k.epoch_id,k.epoch_at,k.uid,k.cid,k.generation,k.old_seq,k.old_request,k.old_topology_hash,k.new_topology_hash,k.x,k.y,k.world_version,k.world_ms,k.payload_hash)=(NEW.request_id,NEW.epoch_id,NEW.epoch_at,NEW.subject_key,NEW.cid,NEW.generation,h.seq,h.last_request,h.topology_hash,NEW.topology_hash,h.x,h.y,NEW.world_version,NEW.world_ms,NEW.payload_hash)
 AND (k.x,k.y)=(NEW.x,NEW.y)
 AND (o.cid,o.generation,o.expected_seq+1,o.topology_hash,o.x,o.y,o.real_ms,o.world_ms,o.world_version,o.payload_hash)=(h.cid,h.generation,h.seq,h.topology_hash,h.x,h.y,h.real_ms,h.world_ms,h.world_version,k.old_payload_hash)
 AND ${knownPrior('a','h')} AND a.topology_hash=NEW.topology_hash AND ${activeAt()} AND ${currentGeometry()})
 AND NEW.real_ms BETWEEN CAST(unixepoch('subsec')*1000 AS INTEGER)-2000 AND CAST(unixepoch('subsec')*1000 AS INTEGER)+1000 AND EXISTS(${strictActorAtCommit})`;
const motionActiveFence=`EXISTS(SELECT 1 FROM ${activeTable} a WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND ${activeAt()} AND a.topology_hash=NEW.topology_hash AND ${currentGeometry()})`;
const hasActivation=`EXISTS(SELECT 1 FROM ${activeTable} a WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at)`;
function once(source,anchor,replacement){
 if(typeof source!=='string'||source.split(anchor).length!==2)throw Error('exact unique motion trigger anchor required');
 return source.replace(anchor,()=>replacement);
}
export async function proposeStaticMotionReanchorMigration(guard,apply,{verifiedGuardSHA256,verifiedApplySHA256}={}){
 if(!H(verifiedGuardSHA256)||!H(verifiedApplySHA256)||await sha(guard)!==verifiedGuardSHA256||await sha(apply)!==verifiedApplySHA256)throw Error('exact existing triggers required');
 const nextGuard=once(guard,"h.topology_hash=NEW.topology_hash","(h.topology_hash=NEW.topology_hash OR (NEW.kind=\'hold\' AND NEW.source_receipt=\'"+marker+"\'||NEW.request_id))");
 const nextApply=once(apply,"real_ms=excluded.real_ms,x=excluded.x","real_ms=excluded.real_ms,topology_hash=excluded.topology_hash,x=excluded.x");
 const tables=[
 `CREATE TABLE ${activeTable}(epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,revision INTEGER NOT NULL CHECK(revision>0),static_map_revision TEXT NOT NULL CHECK(length(static_map_revision)=64),topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),prior_topology_hash TEXT NOT NULL CHECK(length(prior_topology_hash)=64 AND (revision>1 OR prior_topology_hash<>topology_hash)),release_proof TEXT NOT NULL CHECK(length(release_proof)=64),works TEXT,development TEXT,fronts TEXT NOT NULL,PRIMARY KEY(epoch_id,epoch_at,revision),UNIQUE(release_proof))`,
 `CREATE TABLE ${intentTable}(request_id TEXT PRIMARY KEY,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,revision INTEGER NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,old_seq INTEGER NOT NULL,old_request TEXT NOT NULL,old_payload_hash TEXT NOT NULL,old_topology_hash TEXT NOT NULL,new_topology_hash TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,payload_hash TEXT NOT NULL)`
 ];
 const immutable=[activeTable,intentTable].flatMap(table=>['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_no_${op.toLowerCase()} BEFORE ${op} ON ${table} BEGIN SELECT RAISE(ABORT,'immutable static motion evidence'); END`));
 const extra=[
 `CREATE TRIGGER world63_formal_motion_static_activation_chain_v1 BEFORE INSERT ON ${activeTable} BEGIN
 SELECT RAISE(ABORT,'invalid static revision chain') WHERE NEW.revision<>COALESCE((SELECT MAX(z.revision)+1 FROM ${activeTable} z WHERE z.epoch_id=NEW.epoch_id AND z.epoch_at=NEW.epoch_at),1)
 OR (NEW.revision>1 AND NOT EXISTS(SELECT 1 FROM ${activeTable} z WHERE z.epoch_id=NEW.epoch_id AND z.epoch_at=NEW.epoch_at AND z.revision=NEW.revision-1 AND z.topology_hash=NEW.prior_topology_hash))
 OR NEW.static_map_revision GLOB '*[^0-9a-f]*' OR NEW.topology_hash GLOB '*[^0-9a-f]*' OR NEW.prior_topology_hash GLOB '*[^0-9a-f]*' OR NEW.release_proof GLOB '*[^0-9a-f]*' OR NOT ${currentGeometry('NEW')};
 END`,
 `CREATE TRIGGER world63_formal_motion_static_fence_v1 BEFORE INSERT ON world63_formal_motion_receipts BEGIN
  SELECT RAISE(ABORT,'static motion topology stale') WHERE ${hasActivation} AND NOT ${motionActiveFence};
  SELECT RAISE(ABORT,'unverified static reanchor') WHERE instr(NEW.source_receipt,'${marker}')=1 AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=NEW.epoch_id AND h.epoch_at=NEW.epoch_at AND h.subject_kind=NEW.subject_kind AND h.subject_key=NEW.subject_key AND h.cid=NEW.cid AND h.generation=NEW.generation AND h.seq=NEW.expected_seq AND ${reanchorConditions});
 END`,
 `CREATE TRIGGER world63_formal_encounter_static_fence_v1 BEFORE INSERT ON world63_formal_encounter_receipts WHEN ${hasActivation} BEGIN
  SELECT RAISE(ABORT,'static encounter topology stale') WHERE NOT EXISTS(SELECT 1 FROM ${activeTable} a JOIN world63_formal_motion_heads p ON p.epoch_id=a.epoch_id AND p.epoch_at=a.epoch_at AND p.subject_kind='player' AND p.subject_key=NEW.actor_uid JOIN world63_formal_motion_heads n ON n.epoch_id=a.epoch_id AND n.epoch_at=a.epoch_at AND n.subject_kind='generated-npc' AND n.subject_key=CAST(NEW.ordinal AS TEXT)
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND ${activeAt()} AND p.topology_hash=a.topology_hash AND n.topology_hash=a.topology_hash AND ${currentGeometry()});
 END`
 ];
 return Object.freeze({candidateOnly:true,defaultOff:true,requiresProductionSchemaApproval:true,requiresSeparateActivationApproval:true,
  statements:[...tables,...immutable,...extra,'DROP TRIGGER world63_formal_motion_guard',nextGuard,'DROP TRIGGER world63_formal_motion_apply',nextApply],
  // Only safe before any activation row. After activation, an exact release
  // rollback is another individually authorized revision, never deletion.
  rollbackBeforeActivationOnly:['DROP TRIGGER world63_formal_motion_guard',guard,'DROP TRIGGER world63_formal_motion_apply',apply,'DROP TRIGGER world63_formal_motion_static_fence_v1','DROP TRIGGER world63_formal_encounter_static_fence_v1','DROP TRIGGER world63_formal_motion_static_activation_chain_v1',`DROP TABLE ${intentTable}`,`DROP TABLE ${activeTable}`],preservesReceipts:true});
}
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const current=(db,q)=>get(db,`SELECT * FROM ${activeTable} WHERE epoch_id=? AND epoch_at=? ORDER BY revision DESC LIMIT 1`,q.epochId,q.epochAt);
const head=(db,q,uid)=>get(db,"SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=?",q.epochId,q.epochAt,uid);
const receipt=(db,q,uid,id)=>get(db,"SELECT * FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=? AND request_id=?",q.epochId,q.epochAt,uid,id);
const no=code=>({ok:false,code,writes:0,authorizesCollision:false,actualPositionChanged:false});
const actor=(db,uid)=>get(db,actorSQL,uid);
function contextOK(q,uid,revision){
 return q?.source==='formal-motion-context-v2'&&q.uid===uid&&S(q.actorCid)&&N(q.actorGeneration)&&q.actorGeneration>0&&S(q.epochId)&&N(q.epochAt)&&q.epochAt>0&&N(q.worldVersion)&&q.worldVersion>0&&N(q.processedMs)&&N(q.worldMs)&&q.worldMs>=q.processedMs&&q.processedMs>=q.epochAt&&N(q.nowMs)&&q.clockRunning===true&&q.staticMapRevision===revision&&H(q.topologyHash)&&typeof q.map?.at==='function';
}
const sameContext=(a,b)=>['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','staticMapRevision','topologyHash'].every(k=>a[k]===b[k])&&b.worldMs>=a.worldMs&&a.map===b.map;
const sameActor=(q,p)=>p?.uid===q.uid&&p.cid===q.actorCid&&p.generation===q.actorGeneration;
const sameHead=(x,y)=>!!x&&!!y&&['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','seq','last_request','topology_hash','x','y','real_ms','world_ms','world_version'].every(k=>x[k]===y[k]);
const matchedReceipt=(h,r)=>r?.cid===h.cid&&r.generation===h.generation&&r.expected_seq+1===h.seq&&r.request_id===h.last_request&&r.topology_hash===h.topology_hash&&r.x===h.x&&r.y===h.y&&r.real_ms===h.real_ms&&r.world_ms===h.world_ms&&r.world_version===h.world_version&&H(r.payload_hash);
export function legalStaticMotionPoint(map,point){
 if(!xy(point))return false;
 try{const t=map.at(...point);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...point,map,true)&&pedestrianRoadPlace(t,...point)!=='road'}catch{return false}
}
export function classifyStaticMotionHead(q,h,activation,verifiedHistory=false){
 if(!h||!activation||h.epoch_id!==q.epochId||h.epoch_at!==q.epochAt||activation.static_map_revision!==q.staticMapRevision||activation.topology_hash!==q.topologyHash)return 'unverified';
 if(h.topology_hash===q.topologyHash)return 'current';
 if(h.topology_hash===activation.prior_topology_hash||verifiedHistory===true)return 'historical-reanchor-required';
 return 'unknown-historical-topology';
}
const readGeo=async(db,q)=>{
 const g=await get(db,geometrySQL);
 if(!g||g.version!==q.worldVersion||g.processed!==q.processedMs)return null;
 try{const tuple=await formalMotionTopologyV2({...q,works:g.works?JSON.parse(g.works):{},development:g.development?JSON.parse(g.development):{},fronts:JSON.parse(g.fronts)});
 return tuple?.topologyHash===q.topologyHash?{...g,...tuple}:null}catch{return null}
};
const matchGeo=(a,g)=>a.works===g?.works&&a.development===g?.development&&a.fronts===g?.fronts;
// Generates a source-only proposal. A separate approved release owner must
// verify the static closure manifest, previous geometry and release proof;
// this function never writes or pretends to issue a production activation.
export async function describeStaticMotionActivation(env,q,{revision,priorTopologyHash,verifiedReleaseProof},authority){
 if(authority!==staticMotionReanchorAuthority||!contextOK(q,q?.uid,q?.staticMapRevision)||!H(q.staticMapRevision)||!N(revision)||revision<1||!H(priorTopologyHash)||!H(verifiedReleaseProof)||revision===1&&priorTopologyHash===q.topologyHash)return null;
 const db=env?.XILE_DB;if(!db?.prepare)return null;
 const g=await readGeo(db,q),previous=await current(db,q);if(!g||revision!==(previous?.revision??0)+1||priorTopologyHash!==(previous?.topology_hash??g.legacyTopologyHash))return null;
 return {candidateOnly:true,requiresSeparateActivationApproval:true,epochId:q.epochId,epochAt:q.epochAt,revision,
  staticMapRevision:q.staticMapRevision,topologyHash:q.topologyHash,priorTopologyHash,releaseProof:verifiedReleaseProof,
  sql:`INSERT INTO ${activeTable} VALUES(?,?,?,?,?,?,?,?,?,?)`,
  bind:[q.epochId,q.epochAt,revision,q.staticMapRevision,q.topologyHash,priorTopologyHash,verifiedReleaseProof,g.works,g.development,g.fronts],writes:0};
}
export function createStaticMotionReanchorOwner({enabled=false,staticMapRevision,readCurrentContext,now=Date.now}={}){
 return Object.freeze({async reanchor(env,uid,request,authority){
  if(enabled!==true||authority!==staticMotionReanchorAuthority||!H(staticMapRevision)||typeof readCurrentContext!=='function'||!S(uid)||!request||!plain(request)||Object.keys(request).some(k=>!['expectedSeq','requestId'].includes(k))||!N(request.expectedSeq)||!S(request.requestId))return no('reanchor-owner-disabled');
  const db=env?.XILE_DB;if(!db?.batch)return no('reanchor-owner-disabled');
  try{
   const q=await readCurrentContext(env,uid);if(!contextOK(q,uid,staticMapRevision)||now()-q.nowMs>2000||q.nowMs>now())return no('current-geometry-unverified');
   const a=await current(db,q),p=await actor(db,uid),h=await head(db,q,uid),g=await readGeo(db,q);
   if(!sameActor(q,p)||!h||h.cid!==q.actorCid||h.generation!==q.actorGeneration||!a||!g||!matchGeo(a,g)||a.static_map_revision!==staticMapRevision||a.topology_hash!==q.topologyHash)return no('reanchor-identity-or-scope');
   const id='static:'+await hash([q.epochId,q.epochAt,uid,q.actorCid,q.actorGeneration,request.expectedSeq,request.requestId,a.revision,q.topologyHash]);
   const old=await receipt(db,q,uid,h.last_request);
   if(!matchedReceipt(h,old)||!legalStaticMotionPoint(q.map,[h.x,h.y]))return no('current-station-not-legal');
   const priorKnown=await get(db,`SELECT 1 ok FROM ${activeTable} z WHERE z.epoch_id=? AND z.epoch_at=? AND z.revision<=? AND (z.prior_topology_hash=? OR z.topology_hash=?) LIMIT 1`,q.epochId,q.epochAt,a.revision,h.topology_hash,h.topology_hash);
   const classification=classifyStaticMotionHead(q,h,a,priorKnown?.ok===1);
   if(classification==='current'){
    const saved=await receipt(db,q,uid,id);
    return saved&&saved.kind==='hold'&&saved.source_receipt===marker+id&&saved.expected_seq===request.expectedSeq&&saved.request_id===h.last_request&&matchedReceipt(h,saved)?
     {ok:true,replayed:true,receiptId:id,seq:h.seq,actualPositionChanged:false,writes:0,authorizesCollision:false}:no('current-head-no-transition-required');
   }
   if(classification!=='historical-reanchor-required'||h.seq!==request.expectedSeq||q.nowMs<=h.real_ms||q.worldMs<h.world_ms||q.worldVersion<h.world_version)return no('historical-head-not-reanchorable');
   const fresh=await readCurrentContext(env,uid),p2=await actor(db,uid),h2=await head(db,q,uid),a2=await current(db,q);
   if(!contextOK(fresh,uid,staticMapRevision)||!sameContext(q,fresh)||!sameActor(q,p2)||!sameHead(h,h2)||a2?.revision!==a.revision||a2?.topology_hash!==a.topology_hash||!legalStaticMotionPoint(fresh.map,[h.x,h.y])||now()-fresh.nowMs>2000||fresh.nowMs>now())return no('reanchor-context-changed');
   const fingerprint=await hash(['formal-static-reanchor-v2',id,a.release_proof,a.revision,old.payload_hash,h.topology_hash,q.topologyHash,h.cid,h.generation,h.seq,h.x,h.y,fresh.worldVersion,fresh.worldMs]);
   const intent=`INSERT INTO ${intentTable} VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
   const motion="INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
   const r=await db.batch([db.prepare(intent).bind(id,q.epochId,q.epochAt,a.revision,uid,h.cid,h.generation,h.seq,h.last_request,old.payload_hash,h.topology_hash,q.topologyHash,h.x,h.y,fresh.worldVersion,fresh.worldMs,fingerprint),
    db.prepare(motion).bind(q.epochId,q.epochAt,'player',uid,h.cid,h.generation,id,h.seq,'hold',fresh.worldVersion,fresh.worldMs,fresh.nowMs,q.topologyHash,h.x,h.y,h.x,h.y,marker+id,fingerprint)]);
   if(r.some(x=>x.success===false))return no('reanchor-cas-rejected');
   const final=await head(db,q,uid),saved=await receipt(db,q,uid,id);
   if(final?.last_request!==id||final.topology_hash!==q.topologyHash||final.x!==h.x||final.y!==h.y||final.seq!==h.seq+1||saved?.payload_hash!==fingerprint||!matchedReceipt(final,saved))return {...no('reanchor-receipt-unconfirmed'),recoverable:true};
   return {ok:true,replayed:false,receiptId:id,seq:final.seq,actualPositionChanged:false,writes:2,authorizesCollision:false};
  }catch{return {...no('reanchor-cas-or-proof-rejected'),recoverable:true}}
 }});
}
// Historical own receipt display only. Never substitute it for current head,
// parking foot proof, arrival motion, collision or route authorization.
export async function readOwnHistoricalMotionReceipt(env,uid,q,requestId,authority){
 if(authority!==staticMotionReanchorAuthority||!S(uid)||!S(requestId)||q?.uid!==uid||!S(q.actorCid)||!N(q.actorGeneration)||q.actorGeneration<1||!S(q.epochId)||!N(q.epochAt)||!['formal-motion-context-v2','formal-motion-history-v1'].includes(q.source))return null;
 try{const db=env.XILE_DB,p=await get(db,"SELECT u.id uid,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) ep WHERE u.id=? AND ep.request_id=? AND ep.world_ms=?",uid,q.epochId,q.epochAt),r=await receipt(db,q,uid,requestId);
 if(!sameActor(q,p)||r?.cid!==p.cid||r.generation!==p.generation)return null;
 return {receiptId:r.request_id,kind:r.kind,recordedWorldMs:r.world_ms,historicalOnly:true,authorizesCollision:false,authorizesPosition:false,writes:0};
 }catch{return null}
}

// Current authoritative own/player read for adapters only. A legacy head,
// historical receipt, stale activation or unsafe point is never emitted as a
// current proof. Generated-NPC sources need their existing admission owner.
export async function readCurrentStaticMotionPosition(env,uid,q,authority){
 if(authority!==staticMotionReanchorAuthority||!S(uid)||!H(q?.staticMapRevision)||!contextOK(q,uid,q.staticMapRevision))return null;
 try{const db=env.XILE_DB,a=await current(db,q),p=await actor(db,uid),g=await readGeo(db,q),h=await head(db,q,uid);
 if(!sameActor(q,p)||h?.cid!==q.actorCid||h.generation!==q.actorGeneration||!g||!a||!matchGeo(a,g)||classifyStaticMotionHead(q,h,a)!=='current'||q.nowMs<h.real_ms||q.nowMs-h.real_ms>2000||!legalStaticMotionPoint(q.map,[h.x,h.y]))return null;
 const r=await receipt(db,q,uid,h.last_request);
 if(!matchedReceipt(h,r))return null;
 return {source:'authoritative-scene-read',formalPresence:true,position:[h.x,h.y],seq:h.seq,lastRequest:h.last_request,topologyHash:h.topology_hash,cid:h.cid,generation:h.generation,positionAuthority:'formal-motion-owner'};
 }catch{return null}
}

// Prepare exact pre-activation rollback only. Execution must be separately
// authorized in the same exclusive migration/release window. Once any
// activation/intent has been recorded, rollback is a new revision, not DDL
// removal that might let an old worker authorize stale collision proofs.
export async function prepareStaticMotionRollback(env,migration,authority){
 if(authority!==staticMotionReanchorAuthority||migration?.candidateOnly!==true||!Array.isArray(migration.rollbackBeforeActivationOnly))return null;
 try{const db=env.XILE_DB,a=await get(db,`SELECT count(*) n FROM ${activeTable}`),k=await get(db,`SELECT count(*) n FROM ${intentTable}`);
 return a?.n===0&&k?.n===0?{candidateOnly:true,requiresExclusiveMigrationWindow:true,statements:migration.rollbackBeforeActivationOnly,writes:0}:null;
 }catch{return null}
}
