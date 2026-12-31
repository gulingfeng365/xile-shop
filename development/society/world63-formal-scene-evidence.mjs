// Internal read-only adapter; never an HTTP response or scene lease.
const S=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const N=v=>Number.isSafeInteger(v)&&v>=0;
const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const XY=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isSafeInteger);
const equalXY=(a,b)=>XY(a)&&XY(b)&&a.every((x,i)=>x===b[i]);
const scopeFields=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','source','staticMapRevision'];
const sameContext=(a,b)=>a&&b&&scopeFields.every(k=>a[k]===b[k])&&JSON.stringify(a.staticMotionFence??null)===JSON.stringify(b.staticMotionFence??null)&&b.clockRunning===true&&b.worldMs>=a.worldMs;
const activeScope=env=>{try{const a=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);return env.WORLD63_FORMAL_ENCOUNTER_ACTIVE==='owner-approved-formal-encounter-v1'&&S(a.uid)&&S(a.cid)&&N(a.generation)&&a.generation>0&&S(a.epochId)&&N(a.epochAt)&&H(a.topologyHash)&&S(a.approvalId)&&XY(a.anchorPosition)&&N(a.targetOrdinal)&&a.targetOrdinal>0&&a.targetOrdinal<=25000000?a:null}catch{return null}};
const approved=(a,q,uid)=>a&&q&&uid===a.uid&&q.uid===uid&&a.cid===q.actorCid&&a.generation===q.actorGeneration&&a.epochId===q.epochId&&a.epochAt===q.epochAt&&a.topologyHash===q.topologyHash&&q.clockRunning===true&&N(q.nowMs)&&N(q.worldMs)&&N(q.processedMs)&&N(q.worldVersion)&&q.processedMs<=q.worldMs;
// Same transaction snapshot of private role, current world, existing motion head,
// exact receipt and original approved anchor. No presence or visual NPC tables.
const sql=`SELECT h.*,r.kind receipt_kind,r.source_receipt,r.payload_hash,r.expected_seq,
 a.kind anchor_kind,a.source_receipt anchor_source,a.x anchor_x,a.y anchor_y,a.cid anchor_cid,a.generation anchor_generation,
 e.body role_body
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 JOIN world63_formal_motion_receipts a ON a.epoch_id=h.epoch_id AND a.epoch_at=h.epoch_at AND a.subject_kind=h.subject_kind AND a.subject_key=h.subject_key AND a.expected_seq=-1
 JOIN users u ON u.id=h.subject_key JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 JOIN society_world w ON w.singleton=1
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.seq=? AND h.last_request=? AND h.topology_hash=?
 AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash
 AND a.cid=h.cid AND a.generation=h.generation AND json_extract(e.body,'$.cid')=h.cid AND json_extract(e.body,'$.generation')=h.generation
 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) ep WHERE ep.request_id=h.epoch_id AND ep.world_ms=h.epoch_at)`;
const roleReady=b=>{try{const p=JSON.parse(b);return p&&!p.deceased&&!p.suspended&&p.lifeStatus!=='deceased'&&!['dead','driving','intercept'].includes(p.incident?.stage)&&!['custody','criminalHold','sentence'].includes(p.armory?.case?.stage)&&!['busRide','ride','railJourney','metro2Journey','tram','coastRide','serverDrive','flight'].some(k=>p[k])}catch{return false}};
export function createFormalSceneEvidenceReader({motionRuntime,readMotionContext,authorize}){
 if(typeof motionRuntime?.readVerifiedFormalObserver!=='function'||typeof motionRuntime.formalMotionEncounterAuthority!=='symbol'||typeof readMotionContext!=='function'||typeof authorize!=='function')throw Error('existing server scene and session owner required');
 const issued=new WeakMap();
 const read=async(request,env)=>{
  try{
   const a=activeScope(env);if(!a||!env.XILE_DB?.prepare)return null;
   const uid=await authorize(request,env);if(!S(uid)||uid!==a.uid)return null;
   const q=await readMotionContext(env,uid);if(!approved(a,q,uid))return null;
   const r=await motionRuntime.readVerifiedFormalObserver(env.XILE_DB,uid,q,motionRuntime.formalMotionEncounterAuthority,false);
   if(!r||r.source!=='server-owned-motion-receipt'||r.room!=='street'||r.uid!==uid||r.actorCid!==a.cid||r.actorGeneration!==a.generation||r.epochId!==q.epochId||r.epochAt!==q.epochAt||r.worldVersion!==q.worldVersion||r.topologyHash!==q.topologyHash||!XY(r.position)||!N(r.receiptRevision)||!S(r.receiptId))return null;
   const row=await env.XILE_DB.prepare(sql).bind(q.epochId,q.epochAt,uid,a.cid,a.generation,r.receiptRevision,r.receiptId,q.topologyHash,q.worldVersion,q.processedMs).first();
   if(!row||!roleReady(row.role_body)||row.anchor_kind!=='approved-test-anchor'||row.anchor_source!==a.approvalId||!equalXY([row.anchor_x,row.anchor_y],a.anchorPosition)||!equalXY([row.x,row.y],r.position)||!H(row.payload_hash)||!N(row.real_ms)||row.world_ms>q.worldMs||row.world_version>q.worldVersion||row.real_ms>q.nowMs||q.nowMs-row.real_ms>2000)return null;
   // An anchor is placement; hold is stationary observation; neither alone
   // is evidence of traversal or occupational arrival. Keep these distinct.
   if(!['approved-test-anchor','walk','hold'].includes(row.receipt_kind))return null;
   const again=await readMotionContext(env,uid),approval=activeScope(env);
   if(!sameContext(q,again)||!approved(approval,again,uid)||approval.approvalId!==a.approvalId||!equalXY(approval.anchorPosition,a.anchorPosition)||approval.targetOrdinal!==a.targetOrdinal||await authorize(request,env)!==uid)return null;
   const latest=await motionRuntime.readVerifiedFormalObserver(env.XILE_DB,uid,again,motionRuntime.formalMotionEncounterAuthority,false);
   const finalRow=await env.XILE_DB.prepare(sql).bind(q.epochId,q.epochAt,uid,a.cid,a.generation,r.receiptRevision,r.receiptId,q.topologyHash,q.worldVersion,q.processedMs).first();
   if(!finalRow||!roleReady(finalRow.role_body)||finalRow.payload_hash!==row.payload_hash||finalRow.anchor_source!==a.approvalId||!equalXY([finalRow.anchor_x,finalRow.anchor_y],a.anchorPosition))return null;
   if(!latest||latest.receiptId!==r.receiptId||latest.receiptRevision!==r.receiptRevision||!equalXY(latest.position,r.position)||Date.now()>row.real_ms+2000||Date.now()<row.real_ms)return null;
   const proof=Object.freeze({kind:'test-street-motion-receipt-v1',scope:'approved-test-only',uid,cid:a.cid,generation:a.generation,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,processedMs:q.processedMs,worldMs:again.worldMs,topologyHash:q.topologyHash,staticMapRevision:q.staticMapRevision??null,room:'street',position:Object.freeze([...r.position]),city:r.city,receiptRevision:r.receiptRevision,receiptId:r.receiptId,receiptKind:row.receipt_kind,receiptRealMs:row.real_ms,expiresAt:row.real_ms+2000,arrivalVerified:false,ownerLeaseHeld:false,formalMutationEligible:false});
   issued.set(proof,{db:env.XILE_DB,payload:row.payload_hash,release:JSON.stringify(q.staticMotionFence??null)});
   return proof;
  }catch{return null}
 };
 async function verifyEvidence(proof,request,env){
  const old=issued.get(proof);if(!old||old.db!==env?.XILE_DB||Date.now()>proof.expiresAt)return false;
  const current=await read(request,env),p=current&&issued.get(current);
  return !!p&&p.payload===old.payload&&p.release===old.release&&['uid','cid','generation','epochId','epochAt','worldVersion','processedMs','topologyHash','staticMapRevision','receiptId','receiptRevision','receiptRealMs'].every(k=>current[k]===proof[k])&&equalXY(current.position,proof.position);
 }
 // A production arrival/role-write owner is not installed in this adapter.
 // No SQL guard is exported, because a new transaction requires real owner
 // lease and static/dynamic fence in the target authority, not a read receipt.
 return Object.freeze({readOwnStreetEvidence:read,verifyEvidence});
}

// Production composition (still test-scope and read-only). Use the actual
// scene runtime's capability, not client headers or a supplied point/room.
export function createFormalSceneEvidenceReaderFromOwners({motionRuntime,sceneModule,authorize,readAuthority}){
 const scene=typeof sceneModule?.createFormalLocalSceneRuntime==='function'?sceneModule.createFormalLocalSceneRuntime():sceneModule;
 if(typeof scene?.readFormalMotionContext!=='function'||typeof scene.formalMotionContextAuthority!=='symbol'||typeof readAuthority!=='function')throw Error('existing formal scene owner required');
 return createFormalSceneEvidenceReader({motionRuntime,authorize,readMotionContext:async(env,uid)=>scene.readFormalMotionContext(env,uid,await readAuthority(env,uid),scene.formalMotionContextAuthority)});
}
