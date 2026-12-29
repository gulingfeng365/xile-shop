// Partial read-only actual materialized formal NPC receipt source.
// This is not a population model, scene generator, collision lease, carrier
// owner or actual display authorization. Missing any carrier owner is UNKNOWN.
export const formalNpcPositiveBatchAuthority=Symbol('verified original formal NPC positive read-only batch');
const mode='owner-reviewed-formal-npc-positive-batch-v1',MAX=128,age=2000;
const K=s=>typeof s==='string'&&s.length>0&&s.length<=200&&s.trim()===s,N=(v,m=0)=>Number.isSafeInteger(v)&&v>=m,H=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h),L=x=>typeof x==='string'&&/^[a-zA-Z0-9_.-]{1,88}$/.test(x),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]);
const scopeKeys=['epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'],carrierCategories=['private-commercial-carrier','public-transit-carrier','registered-vehicle-overlay'];
const validBounds=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isSafeInteger)&&b[2]>b[0]&&b[3]>b[1]&&b[2]-b[0]<=840&&b[3]-b[1]<=720;
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(s)))),x=>x.toString(16).padStart(2,'0')).join('');
const unknown=(reason,n=null)=>({source:'formal-npc-current-receipt-positive-batch-v1',available:false,reason,candidateCount:n,visibleCount:null,points:[],complete:false,displayAuthority:false,actualMovementAuthority:false,actualAttendanceAdded:0,writes:0});
// Existing original immutable motion head + receipt, current materialized
// population member. No old anchor, generated model slot or stale receipt.
export const formalNpcCurrentBatchSQL=`SELECT h.subject_key ordinalKey,h.cid,h.generation,h.seq,h.x,h.y,h.world_version worldVersion,h.world_ms worldMs,h.real_ms realMs,h.topology_hash topologyHash,h.last_request receiptId,
 r.kind,r.x0,r.y0,r.payload_hash payloadHash,m.registration_request registrationRequest,m.registration_hash registrationHash,
 m.revision memberRevision,m.state_hash memberStateHash
 FROM world63_formal_motion_heads h INDEXED BY world63_formal_motion_scene_index
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.real_ms=h.real_ms AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.topology_hash=h.topology_hash
 JOIN society_pop_members m ON m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND CAST(m.ordinal AS TEXT)=h.subject_key AND m.source_key=h.subject_key AND m.cid=h.cid AND m.generation=h.generation AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
 WHERE h.subject_kind='generated-npc' AND h.epoch_id=? AND h.epoch_at=? AND h.topology_hash=? AND h.world_version<=? AND h.world_ms<=?
 AND h.x>=? AND h.x<? AND h.y>=? AND h.y<? AND h.real_ms BETWEEN ? AND ? AND r.kind IN('walk','hold')
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version=? AND json_extract(w.body,'$.now')=?)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) ep WHERE ep.request_id=h.epoch_id AND ep.world_ms=h.epoch_at)`;
function validRow(r,q,at,b){return r&&K(r.ordinalKey)&&String(Number(r.ordinalKey))===r.ordinalKey&&N(Number(r.ordinalKey),1)&&N(r.generation,1)&&N(r.seq)&&K(r.cid)&&K(r.receiptId)&&H(r.payloadHash)&&K(r.registrationRequest)&&H(r.registrationHash)&&N(r.memberRevision,1)&&H(r.memberStateHash)&&Number.isSafeInteger(r.x)&&Number.isSafeInteger(r.y)&&Number.isSafeInteger(r.x0)&&Number.isSafeInteger(r.y0)&&r.x>=b[0]&&r.x<b[2]&&r.y>=b[1]&&r.y<b[3]&&r.topologyHash===q.topologyHash&&N(r.worldVersion,1)&&r.worldVersion<=q.worldVersion&&N(r.worldMs,q.epochAt)&&r.worldMs<=q.worldMs&&N(r.realMs,1)&&r.realMs<=at&&at-r.realMs<age&&['walk','hold'].includes(r.kind)}
function carrierProof(p,q,frame,rows,db,at){
 if(!p||p.verified!==true||p.sameTransactionalDatabase!==true||p.db!==db||!same(p.scope,q,scopeKeys)||p.cellKey!==frame.cellKey||!eq(p.bounds,frame.bounds)||!N(p.at)||p.at>at||at-p.at>=age||!eq(p.categories,carrierCategories)||!p.fence||typeof p.fence.sql!=='string'||!Array.isArray(p.fence.bind)||!Array.isArray(p.rows)||p.rows.length!==rows.length)return null;
 const by=new Map();for(const x of p.rows){if(!x||!K(x.cid)||!N(x.generation,1)||!K(x.receiptId)||!['verified-foot','carrier-owned','unknown'].includes(x.state)||!Array.isArray(x.sourceReceipts)||x.sourceReceipts.length!==carrierCategories.length||!x.sourceReceipts.every(H)||by.has(x.cid))return null;by.set(x.cid,x)}
 if(!rows.every(r=>{const x=by.get(r.cid);return x&&x.generation===r.generation&&x.receiptId===r.receiptId}))return null;return by;
}
export function createFormalNpcPositiveBatch({readAuthorizedContext,readCellProof,staticContextFence,legalPoint,readCarrierBatchProof=null,privateAlias,wall=Date.now}={}){
 if([readAuthorizedContext,readCellProof,staticContextFence,legalPoint,privateAlias,wall].some(f=>typeof f!=='function'))throw Error('original verified read-only owners required');
 async function collect(env,request,frame,authority){
  if(authority!==formalNpcPositiveBatchAuthority||env?.WORLD63_REALTIME_FORMAL_NPC_BATCH!==mode||!env?.XILE_DB?.prepare)return unknown('source-disabled');
  const db=env.XILE_DB;try{
   const q=await readAuthorizedContext(env,request,frame);if(!q||q.source!=='formal-motion-context-v2'||q.staticMotionFence?.phase!=='active'||q.clockRunning!==true||!q.map?.at||!K(frame?.cellKey)||!validBounds(frame.bounds)||!same(q,frame.scope,scopeKeys))return unknown('original-context-unavailable');
   const cell=await readCellProof(q,frame);if(!cell||cell.verified!==true||cell.cellKey!==frame.cellKey||!eq(cell.bounds,frame.bounds)||!same(cell.scope,q,scopeKeys))return unknown('original-cell-proof-unavailable');
   const fence=staticContextFence(q);if(!fence||typeof fence.sql!=='string'||!Array.isArray(fence.bind))return unknown('static-fence-unavailable');
   const at=wall(),b=frame.bounds,sql=formalNpcCurrentBatchSQL+' AND ('+fence.sql+') ORDER BY h.subject_key LIMIT '+(MAX+1),args=[q.epochId,q.epochAt,q.topologyHash,q.worldVersion,q.worldMs,b[0],b[2],b[1],b[3],at-age+1,at,q.worldVersion,q.processedMs,...fence.bind];
   const query=async(extra=null)=>{const statement=extra?sql.replace(' ORDER BY h.subject_key LIMIT ',' AND ('+extra.sql+') ORDER BY h.subject_key LIMIT '):sql;const r=await db.prepare(statement).bind(...args,...(extra?.bind??[])).all();return r.results};
   const rows=await query();if(!Array.isArray(rows)||rows.length>MAX||new Set(rows.map(r=>r.cid)).size!==rows.length)return unknown('bounded-source-unavailable');
   if(!rows.every(r=>validRow(r,q,at,b)))return unknown('formal-receipt-mismatch');
   for(const r of rows)if(await legalPoint(q,[r.x,r.y])!==true)return unknown('formal-foot-geometry-unverified');
   if(!rows.length)return unknown('no-current-positive-materialized-receipt',0);
   if(typeof readCarrierBatchProof!=='function')return unknown('generated-npc-carrier-owner-unavailable',rows.length);
   // No inferred absence from a player-only table or missing provider.
   const subjects=rows.map(r=>({ordinal:Number(r.ordinalKey),cid:r.cid,generation:r.generation,receiptId:r.receiptId,seq:r.seq}));
   const proof=await readCarrierBatchProof(env,{scope:frame.scope,cellKey:frame.cellKey,bounds:b,subjects},authority),by=carrierProof(proof,q,frame,rows,db,wall());
   if(!by)return unknown('generated-npc-carrier-proof-incomplete',rows.length);
   const q2=await readAuthorizedContext(env,request,frame);if(!q2||!same(q,q2,scopeKeys)||!eq(q.staticMotionFence,q2.staticMotionFence)||q2.clockRunning!==true)return unknown('observer-scope-changed',rows.length);
   const now=wall(),points=[],seen=new Set();if(now-at>=age)return unknown('receipt-window-expired',rows.length);
   for(const r of rows){if(now-r.realMs>=age||by.get(r.cid).state!=='verified-foot')continue;const alias=await privateAlias(q,frame,r.cid,r.generation);if(!L(alias)||!/^npc-[a-f0-9]{32}$/.test(alias)||alias===r.cid||seen.has(alias))return unknown('private-alias-unavailable',rows.length);seen.add(alias);points.push({alias,kind:'npc',x:r.x,y:r.y,seq:r.seq,vehicle:false,until:r.realMs+age})}
   const final=await query(proof.fence);if(!eq(rows,final))return unknown('receipt-or-carrier-fence-changed',rows.length);
   const current=wall();if(points.some(p=>p.until<=current))return unknown('receipt-window-expired',rows.length);
   return {source:'formal-npc-current-receipt-positive-batch-v1',available:true,reason:null,candidateCount:rows.length,visibleCount:points.length,points,at:current,sourceDigest:await hash([frame.scope,frame.cellKey,rows.map(r=>[r.receiptId,r.payloadHash,r.memberStateHash]),points]),complete:false,displayAuthority:false,actualMovementAuthority:false,actualAttendanceAdded:0,writes:0}
  }catch{return unknown('source-unavailable')}
 }
 return Object.freeze({collect})
}
