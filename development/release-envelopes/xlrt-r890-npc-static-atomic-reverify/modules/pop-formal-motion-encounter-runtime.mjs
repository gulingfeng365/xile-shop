import {createHistoricalNpcStaticReverifyOwner,npcStaticReverifyFlag} from './xlrt-npc-static-reverify-owner.mjs';
// Exact independent motion/encounter factory; reuses shared population and scene symbols.
export function createFormalMotionEncounterRuntime(pop,c38,sceneModule,{authorize,readAuthority}){
 const scene=typeof sceneModule?.createFormalLocalSceneRuntime==='function'?sceneModule.createFormalLocalSceneRuntime():sceneModule;
 if(typeof authorize!=='function'||typeof readAuthority!=='function'||typeof scene?.readFormalMotionContext!=='function'||typeof scene?.footGait!=='function'||typeof c38?.ensureC38GeneratedMember!=='function'||typeof pop?.appendFormalPopEvent!=='function')throw Error('verified formal runtime dependencies unavailable');
const motion=(()=>{const {readGeneratedAdmission,generatedAdmissionAuthority,commitSavedGreetingLife,formalPopEventProofDescriptor,formalPopDurableAuthority,appendFormalPopEvent}=pop;
const {readFormalC38Bridge,ensureC38GeneratedMember,c38IdentityLifecycleAuthority,identityBridgeAuthority,ageFromC38Birth}=c38;
const {footGait,blocker,pedestrianRoadPlace}=scene;
const staticMotionReleaseRuntime=scene.staticMotionReleaseRuntime,checkStaticMotionFence=(db,q)=>staticMotionReleaseRuntime.check(db,q);
// Server-owned formal street motion and first genuine generated-NPC greeting.
// Never consumes society_presence / browser coordinates as authoritative.
// Default-off HTTP wiring must supply a trusted existing identity/clock/map
// owner and a separately approved legitimate anchor. No synthetic business.
const formalMotionEncounterAuthority=Symbol('verified formal server motion and encounter owner');
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s,H=s=>/^[0-9a-f]{64}$/.test(s),xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger),no=code=>({ok:false,code});
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),run=(db,s,...a)=>db.prepare(s).bind(...a).run();
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1";
const headSql="SELECT h.* FROM world63_formal_motion_heads h WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=?";
const receiptSql="SELECT * FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? AND request_id=?";
const encSql="SELECT * FROM world63_formal_encounter_receipts WHERE epoch_id=? AND epoch_at=? AND request_id=?";
const insertMotion="INSERT INTO world63_formal_motion_receipts(epoch_id,epoch_at,subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,topology_hash,x0,y0,x,y,source_receipt,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
const getHead=(db,q,kind,id)=>get(db,headSql,q.epochId,q.epochAt,kind,id);
const exactRequest=(q,allowed)=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).every(k=>allowed.includes(k));
function scopeOk(q){return q&&S(q.epochId)&&N(q.epochAt)&&q.epochAt>0&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&q.worldMs>=q.epochAt&&N(q.processedMs)&&q.processedMs>=q.epochAt&&q.processedMs<=q.worldMs&&N(q.nowMs)&&H(q.topologyHash)&&q.map?.at&&q.clockRunning===true}
function sameScope(q,h){return h?.epoch_id===q.epochId&&h.epoch_at===q.epochAt&&h.topology_hash===q.topologyHash}
function legalPoint(map,p){if(!xy(p))return false;const t=map.at(...p);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)!=='road'}
function legalSegment(map,a,b){if(!legalPoint(map,a)||!legalPoint(map,b))return false;const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let i=1;i<n;i++){const p=[Math.round(a[0]+(b[0]-a[0])*i/n),Math.round(a[1]+(b[1]-a[1])*i/n)];if(!legalPoint(map,p))return false}return true}
async function livePlayer(db,uid,q,monotonicWorld=false){if(!S(uid)||!scopeOk(q)||!await checkStaticMotionFence(db,q))return null;const p=await get(db,`SELECT u.id uid,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation,json_extract(e.body,'$.armory.case.stage') legal,json_extract(e.body,'$.incident.stage') incident,json_extract(e.body,'$.tram') tram,json_extract(e.body,'$.railJourney') rail,json_extract(e.body,'$.suspended') suspended,json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.lifeStatus') life,w.version,json_extract(w.body,'$.now') processedMs,ep.request_id epochId,ep.world_ms epochAt FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id CROSS JOIN society_world w CROSS JOIN (${epochSQL}) ep WHERE u.id=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2`,uid);return p&&S(p.cid)&&N(p.generation)&&p.generation>0&&(monotonicWorld?p.version>=q.worldVersion&&p.processedMs>=q.processedMs:p.version===q.worldVersion&&p.processedMs===q.processedMs)&&p.epochId===q.epochId&&p.epochAt===q.epochAt&&!p.suspended&&!p.deceased&&p.life!=='deceased'&&!['dead','driving','intercept'].includes(p.incident)&&!['custody','criminalHold','sentence'].includes(p.legal)&&!p.tram&&!p.rail?p:null}
const response=h=>h?{seq:h.seq,position:[h.x,h.y],worldVersion:h.world_version,worldMs:h.world_ms,topologyHash:h.topology_hash,lastRequest:h.last_request}:null;
async function commitMotion(db,q,p){
 const k=[q.epochId,q.epochAt,p.kind,p.id],fingerprint=await hash([q.epochId,q.epochAt,p.kind,p.id,p.cid,p.generation,p.requestId,p.expectedSeq,p.operation,p.sourceReceipt,p.from,p.to,q.topologyHash]);
 const prior=await get(db,receiptSql,...k,p.requestId);
 if(prior)return prior.payload_hash===fingerprint?{ok:true,replayed:true,head:response(await getHead(db,q,p.kind,p.id))}:no('request-conflict');
 try{await run(db,insertMotion,...k,p.cid,p.generation,p.requestId,p.expectedSeq,p.operation,q.worldVersion,q.worldMs,q.nowMs,q.topologyHash,...p.from,...p.to,p.sourceReceipt,fingerprint)}
 catch{/* exact replay below proves or fails closed */}
 const saved=await get(db,receiptSql,...k,p.requestId);return saved?.payload_hash===fingerprint?{ok:true,replayed:false,head:response(await getHead(db,q,p.kind,p.id))}:no('motion-CAS-conflict');
}
// Only an internal explicitly authorized owner may initialize a player anchor.
// 'approved-test-anchor' is a test start, never evidence of completed travel.
async function initializeFormalPlayerMotion(env,{uid,requestId},q,{readApprovedAnchor,refreshMotionContext},authority){
 if(authority!==formalMotionEncounterAuthority||!S(requestId)||!scopeOk(q)||typeof readApprovedAnchor!=='function')return no('owner-required');
 const db=env.XILE_DB,p=await livePlayer(db,uid,q);if(!p)return no('player-scope');
 const prior=await getHead(db,q,'player',uid);if(prior&&(prior.cid!==p.cid||prior.generation!==p.generation))return no('prior-identity-conflict');
 if(prior&&sameScope(q,prior))return {ok:true,replayed:true,head:response(prior)};
 if(prior&&q.source!=='formal-motion-context-v2')return no('prior-identity-conflict');
 const a=await readApprovedAnchor({uid,cid:p.cid,generation:p.generation,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion});
 if(!a||!['approved-test-anchor','verified-arrival-anchor'].includes(a.kind)||!S(a.receiptId)||a.uid!==uid||a.cid!==p.cid||a.generation!==p.generation||a.epochId!==q.epochId||a.epochAt!==q.epochAt||a.worldVersion!==q.worldVersion||a.topologyHash!==q.topologyHash)return no('no-trusted-anchor');
 if(prior){const r=await staticMotionReleaseRuntime.reanchor(env,uid,prior.seq,requestId,q,refreshMotionContext);if(!r.ok)return r;const next=await getHead(db,q,'player',uid);return sameScope(q,next)&&next.cid===p.cid&&next.generation===p.generation?{ok:true,replayed:r.replayed,head:response(next),reanchored:true,actualPositionChanged:false}:no('reanchor-receipt-unconfirmed')}
 if(!legalPoint(q.map,a.position))return no('no-trusted-anchor');
 return commitMotion(db,q,{kind:'player',id:uid,cid:p.cid,generation:p.generation,requestId,expectedSeq:-1,operation:a.kind,sourceReceipt:a.receiptId,from:a.position,to:a.position});
}
// Direction only. Endpoint, pace, time and map are derived server-side.
// Real elapsed gaps >2s require a stationary hold; never fast-forward.
async function stepFormalPlayerMotion(env,uid,input,q,authority){
 if(authority!==formalMotionEncounterAuthority||!exactRequest(input,['requestId','expectedSeq','direction'])||!S(input.requestId)||!N(input.expectedSeq)||!['north','south','east','west','hold'].includes(input.direction)||!scopeOk(q))return no('invalid-motion');
 const db=env.XILE_DB,p=await livePlayer(db,uid,q),h=await getHead(db,q,'player',uid);if(!p||!sameScope(q,h)||p.cid!==h.cid||p.generation!==h.generation)return no('motion-identity');
 const previous=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,input.requestId);if(previous)return (q.source!=='formal-motion-context-v2'||previous.topology_hash===q.topologyHash)&&previous.expected_seq===input.expectedSeq&&previous.source_receipt==='direction:'+input.direction?{ok:true,replayed:true,head:response(h)}:no('request-conflict');
 if(h.seq!==input.expectedSeq||q.nowMs<=h.real_ms||q.worldMs<h.world_ms)return no('stale-motion');
 const from=[h.x,h.y],delta=q.nowMs-h.real_ms,hold=input.direction==='hold';if(!hold&&(delta<100||delta>2000))return no('hold-required');
 const d={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0],hold:[0,0]}[input.direction],pace=footGait({formal:true,outside:true}).walking,dist=hold?0:Math.floor(pace*delta/1000),to=[from[0]+d[0]*dist,from[1]+d[1]*dist];
 if(!legalSegment(q.map,from,to))return no('illegal-foot-route');
 return commitMotion(db,q,{kind:'player',id:uid,cid:p.cid,generation:p.generation,requestId:input.requestId,expectedSeq:h.seq,operation:hold?'hold':'walk',sourceReceipt:'direction:'+input.direction,from,to});
}
/** A cardinal click is a bounded explicit action, not replay of stale elapsed
 * wall time. The actual accepted/finished input interval is immutable source
 * evidence, distinct from the D1 commit timestamps. Existing motion triggers
 * still require a fresh, strictly ordered stationary check and walk. */
async function stepExplicitFormalDirection(env,uid,input,q,authority){
 if(authority!==formalMotionEncounterAuthority||!exactRequest(input,['requestId','expectedSeq','direction'])||!S(input.requestId)||!N(input.expectedSeq)||!['north','south','east','west'].includes(input.direction)||!scopeOk(q))return no('invalid-motion');
 const db=env.XILE_DB,p=await livePlayer(db,uid,q,true),h=await getHead(db,q,'player',uid);if(!p||!sameScope(q,h)||p.cid!==q.actorCid||p.generation!==q.actorGeneration||p.cid!==h.cid||p.generation!==h.generation)return no('motion-identity');
 const prior=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,input.requestId),prefix='direction-intent-v1:'+input.direction+':';
 const holdId='direction-atomic-hold:'+await hash([q.epochId,q.epochAt,uid,h.cid,h.generation,input.expectedSeq,input.requestId,input.direction]);
 if(prior){
  if(prior.kind!=='walk'||prior.expected_seq!==input.expectedSeq+1||!prior.source_receipt.startsWith(prefix)||q.source==='formal-motion-context-v2'&&prior.topology_hash!==q.topologyHash)return no('request-conflict');
  const held=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,holdId);
  return held?.kind==='hold'&&(q.source!=='formal-motion-context-v2'||held.topology_hash===q.topologyHash)&&held.expected_seq===input.expectedSeq&&held.source_receipt===prior.source_receipt&&held.x===prior.x0&&held.y===prior.y0&&prior.real_ms>=held.real_ms&&prior.real_ms-held.real_ms<=2000?{ok:true,replayed:true,head:response(h)}:no('request-conflict');
 }
 if(h.seq!==input.expectedSeq||q.worldMs<h.world_ms)return no('stale-motion');
 const duration=800,pace=footGait({formal:true,outside:true}).walking,dist=Math.floor(pace*duration/1000);
 if(!Number.isFinite(pace)||pace<=0||!N(dist)||dist<1||dist>80)return no('movement-pace-unavailable');
 const d={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}[input.direction],from=[h.x,h.y],to=[from[0]+d[0]*dist,from[1]+d[1]*dist];
 if(!legalSegment(q.map,from,to))return no('illegal-foot-route');
 const fence=await readAtomicTopologyFence(db,q,true);if(!fence)return no('interaction-topology-changed');
 // The user requested one direction now. Only the fixed duration counts;
 // neither network delay before acceptance nor time after completion adds distance.
 const accepted=Date.now();await new Promise(resolve=>setTimeout(resolve,duration));
 // Worker scheduler and Date.now can disagree by a small amount. Preserve
 // the full measured owner interval, bounded by the original expiry.
 for(let waitRetry=0;waitRetry<2;waitRetry++){const elapsed=Date.now()-accepted;if(elapsed<0||elapsed>=duration)break;await new Promise(resolve=>setTimeout(resolve,duration-elapsed+16))}
 const finished=Date.now();
 if(!N(accepted)||!N(finished)||finished-accepted<duration||finished-accepted>2000||finished-q.nowMs>8000)return no('motion-action-expired');
 const source=prefix+[accepted,finished,duration,pace].join(':');
 const guard=dbEpochMs+" BETWEEN ? AND ? AND ?-? BETWEEN ? AND 2000 AND ?=CAST(?*?/1000 AS INTEGER) AND "+actorGateSQL+" AND "+headGateSQL()+" AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version>=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')>=? AND json_extract(w.body,'$.works') IS ? AND json_extract(w.body,'$.development') IS ? AND "+frontsFenceSQL+" IS ?)";
 const args=[finished,q.nowMs+8000,finished,accepted,duration,dist,pace,duration,uid,h.cid,h.generation,...gateHeadArgs(q,uid,h,h.seq,h.last_request),fence.version,fence.processed,fence.works,fence.development,fence.fronts];
 const hold=await atomicMotionStatement(db,q,{kind:'player',id:uid,cid:h.cid,generation:h.generation,requestId:holdId,expectedSeq:h.seq,operation:'hold',sourceReceipt:source,from,to:from},guard,args,true);
 const walkGuard=headGateSQL(true)+" AND "+actorGateSQL+" AND EXISTS(SELECT 1 FROM world63_formal_motion_receipts r WHERE r.epoch_id=? AND r.epoch_at=? AND r.subject_kind='player' AND r.subject_key=? AND r.request_id=? AND r.kind='hold' AND r.payload_hash=? AND r.source_receipt=? AND "+dbEpochMs+" >= r.real_ms AND "+dbEpochMs+"-r.real_ms<=2000)";
 const walkArgs=[...gateHeadArgs(q,uid,h,h.seq+1,holdId),uid,h.cid,h.generation,q.epochId,q.epochAt,uid,holdId,hold.fingerprint,source];
 const walk=await atomicMotionStatement(db,q,{kind:'player',id:uid,cid:h.cid,generation:h.generation,requestId:input.requestId,expectedSeq:h.seq+1,operation:'walk',sourceReceipt:source,from,to},walkGuard,walkArgs,true);
 for(let attempt=0;attempt<2;attempt++){
  let committed=false;try{const results=await db.batch([hold.statement,walk.statement]);committed=results.every(x=>x.success!==false)}catch{}
  try{const hr=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,holdId),wr=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,input.requestId);
   if(hr?.payload_hash===hold.fingerprint&&wr?.payload_hash===walk.fingerprint&&wr.real_ms>=hr.real_ms&&wr.real_ms-hr.real_ms<=2000)return {ok:true,replayed:!committed,head:response(await getHead(db,q,'player',uid))};
   if(hr||wr||committed)return {...no('motion-action-receipt-unverified'),recoverable:true};
   // Only retry an entirely absent atomic pair within this same actual action.
   if(Date.now()>q.nowMs+8000)break;
  }catch{return {...no('motion-action-receipt-unavailable'),recoverable:true}}
 }
 return no('atomic-motion-conflict');
}

// Explicit server spawn of one already-approved generated identity into a
// lawful model-initial location. No claim it was previously present or at work.
// Actual scene position persists independently from the read-only visual feed.
async function confirmStationaryForInteraction(env,uid,q,head,requestId){
 if(!sameScope(q,head)||q.nowMs<head.real_ms)return null;
 if(q.nowMs-head.real_ms<=2000)return head;
 // The current server-owned pose is unchanged; explicitly requested
 // interaction may renew it without adding distance or using visual presence.
 const request='interaction-hold:'+await hash([q.epochId,q.epochAt,uid,head.cid,head.generation,head.seq,requestId]);
 const held=await stepFormalPlayerMotion(env,uid,{requestId:request,expectedSeq:head.seq,direction:'hold'},q,formalMotionEncounterAuthority);
 return held.ok?await getHead(env.XILE_DB,q,'player',uid):null;
}
// Potentially slow C38 source verification is completed before taking the
// real movement context used for a mutation. Never reuse a pre-RPC clock,
// scene capability or stale player pose. A concurrent movement/life/world
// change fails closed; an already-saved encounter can recover independently.
async function refreshedInteractionContext(env,uid,prior,head,manifestId,refreshMotionContext,monotonicWorld=false){
 if(typeof refreshMotionContext!=='function'||!S(manifestId))return null;
 const q=await refreshMotionContext(env,uid);
 if(!scopeOk(q)||q.uid!==uid||q.epochId!==prior.epochId||q.epochAt!==prior.epochAt||(monotonicWorld?q.worldVersion<prior.worldVersion||q.processedMs<prior.processedMs:q.worldVersion!==prior.worldVersion)||q.topologyHash!==prior.topologyHash||q.actorCid!==prior.actorCid||q.actorGeneration!==prior.actorGeneration)return null;
 const db=env.XILE_DB,p=await livePlayer(db,uid,q,monotonicWorld),active=await get(db,"SELECT 1 ok FROM world63_c38_allocation_manifest m WHERE m.manifest_id=? AND m.epoch_id=? AND m.epoch_at=? AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)",manifestId,q.epochId,q.epochAt);
 if(!p||p.cid!==q.actorCid||p.generation!==q.actorGeneration||active?.ok!==1)return null;
 const h=head?await getHead(db,q,'player',uid):null;
 if(head&&(!sameScope(q,h)||h.cid!==head.cid||h.generation!==head.generation||h.seq!==head.seq||h.x!==head.x||h.y!==head.y||h.last_request!==head.last_request))return null;
 return {q,p,h};
}
// No pre-write movement: complete remote proof and map computation first.
// D1 stamps the actual zero-displacement receipt inside its transaction.
// Its companion write must join that exact new receipt, in the same batch.
// The original world/geometry/head and C38 manifest are checked again by SQL.
const dbEpochMs="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const frontsFenceSQL="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
const stableGeometry=x=>Array.isArray(x)?x.map(stableGeometry):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stableGeometry(x[k])])):x;
async function readAtomicTopologyFence(db,q,monotonicWorld=false){
 if(!await checkStaticMotionFence(db,q))return null;
 const f=await get(db,"SELECT version,json_extract(body,'$.now') processed,json_extract(body,'$.works') works,json_extract(body,'$.development') development,"+frontsFenceSQL+" fronts FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2");
 if(!f||!(monotonicWorld?f.version>=q.worldVersion&&f.processed>=q.processedMs:f.version===q.worldVersion&&f.processed===q.processedMs))return null;
 try{const fronts=JSON.parse(f.fronts);if(!Array.isArray(fronts))return null;const works=f.works?JSON.parse(f.works):{},development=f.development?JSON.parse(f.development):{};
  const topology=q.source==='formal-motion-context-v2'?(await staticMotionReleaseRuntime.topology({staticMapRevision:q.staticMapRevision,epochId:q.epochId,epochAt:q.epochAt,works,development,fronts}))?.topologyHash:await hash(stableGeometry(['formal-motion-topology-v1',q.epochId,q.epochAt,works,development,fronts.sort((a,b)=>a.firm-b.firm)]));
  return topology===q.topologyHash?f:null}catch{return null}
}
function unchangedInteractionContext(q,prior,uid){return scopeOk(q)&&q.uid===uid&&q.epochId===prior.epochId&&q.epochAt===prior.epochAt&&q.worldVersion===prior.worldVersion&&q.processedMs===prior.processedMs&&q.topologyHash===prior.topologyHash&&q.actorCid===prior.actorCid&&q.actorGeneration===prior.actorGeneration}
const actorGateSQL="EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=? AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND COALESCE(json_extract(e.body,'$.tram'),0)=0 AND COALESCE(json_extract(e.body,'$.railJourney'),0)=0)";
const manifestGateSQL="EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m WHERE m.manifest_id=? AND m.epoch_id=? AND m.epoch_at=? AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id))";
function headGateSQL(fresh=false){return "EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.seq=? AND h.x=? AND h.y=? AND h.topology_hash=? AND h.last_request=?"+(fresh?" AND "+dbEpochMs+"-h.real_ms BETWEEN 0 AND 2000":"")+")"}
const gateHeadArgs=(q,uid,h,seq,request)=>[q.epochId,q.epochAt,uid,h.cid,h.generation,seq,h.x,h.y,q.topologyHash,request];
async function atomicMotionStatement(db,q,p,guard,guardArgs,monotonicWorld=false){
 const fingerprint=await hash([q.epochId,q.epochAt,p.kind,p.id,p.cid,p.generation,p.requestId,p.expectedSeq,p.operation,p.sourceReceipt,p.from,p.to,q.topologyHash]);
 const worldFields=monotonicWorld?"MAX(?,(SELECT version FROM society_world WHERE singleton=1)),MAX(?,(SELECT json_extract(body,'$.now') FROM society_world WHERE singleton=1))":"?,?";
 const sql=insertMotion.replace(/VALUES\([^)]*\)$/,"VALUES(?,?,?,?,?,?,?,?,?,"+worldFields+","+dbEpochMs+",?,?,?,?,?,CASE WHEN "+guard+" THEN ? ELSE NULL END,?)");
 return {statement:db.prepare(sql).bind(q.epochId,q.epochAt,p.kind,p.id,p.cid,p.generation,p.requestId,p.expectedSeq,p.operation,q.worldVersion,q.worldMs,q.topologyHash,...p.from,...p.to,...guardArgs,p.sourceReceipt,fingerprint),fingerprint};
}
async function prepareAtomicHold(db,q,uid,head,fence,manifestId,action,requestId){
 const holdId='interaction-atomic-hold:'+await hash([action,q.epochId,q.epochAt,uid,head.cid,head.generation,head.seq,requestId]),point=[head.x,head.y];
 const guard=dbEpochMs+" BETWEEN ? AND ? AND "+actorGateSQL+" AND "+headGateSQL()+" AND "+manifestGateSQL+" AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.works') IS ? AND json_extract(w.body,'$.development') IS ? AND "+frontsFenceSQL+" IS ?)";
 const args=[q.nowMs,q.nowMs+8000,uid,head.cid,head.generation,...gateHeadArgs(q,uid,head,head.seq,head.last_request),manifestId,q.epochId,q.epochAt,q.worldVersion,q.processedMs,fence.works,fence.development,fence.fronts];
 const h=await atomicMotionStatement(db,q,{kind:'player',id:uid,cid:head.cid,generation:head.generation,requestId:holdId,expectedSeq:head.seq,operation:'hold',sourceReceipt:'direction:hold',from:point,to:point},guard,args);
 return {...h,holdId};
}
const knownAtomicReceipt=async(db,q,uid,hold)=>{const h=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,hold.holdId);return h?.payload_hash===hold.fingerprint?h:null};
async function initializeFormalNpcScene(env,uid,input,q,{readFixedInitialSceneCandidate,refreshMotionContext,atomicReverify=false},authority){
 if(authority!==formalMotionEncounterAuthority||!exactRequest(input,atomicReverify?['ordinal','requestId','expectedSeq']:['ordinal','requestId'])||atomicReverify&&!N(input.expectedSeq)||!N(input.ordinal)||!S(input.requestId)||!scopeOk(q)||typeof readFixedInitialSceneCandidate!=='function'||typeof q.resolveDistrict!=='function'||typeof refreshMotionContext!=='function')return no('owner-required');
 const db=env.XILE_DB,p=await livePlayer(db,uid,q),initial=await getHead(db,q,'player',uid);if(!p||!sameScope(q,initial)||initial.cid!==p.cid||initial.generation!==p.generation)return no('authoritative-player-position-required');
 const a=await readGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:input.ordinal},generatedAdmissionAuthority),bridge=await readFormalC38Bridge(env);if(!a?.formalRangeAdmitted||!bridge)return no('approved-id-required');
 const old=await getHead(db,q,'generated-npc',String(input.ordinal));if(old){
  if(!atomicReverify&&old.cid===a.registeredCid&&old.generation===1&&sameScope(q,old))return {ok:true,replayed:true,head:response(old)};
  if(q.source==='formal-motion-context-v2'&&env.WORLD63_STATIC_NPC_REVERIFY_ACTIVE===npcStaticReverifyFlag){
   const owner=createHistoricalNpcStaticReverifyOwner({readContext:refreshMotionContext,verifyIdentity:async(env2,q2,o)=>{const d=env2.XILE_DB,ad=await readGeneratedAdmission(d,{epochId:q2.epochId,epochAt:q2.epochAt,ordinal:o},generatedAdmissionAuthority),bound=await readFormalC38Bridge(env2);if(ad?.formalRangeAdmitted!==true||ad.materialized!==true||!bound)return null;const identity=await bound.bridge.lookup({formalOrdinal:o},identityBridgeAuthority);return identity?.admitted&&identity.formalCid===ad.registeredCid?{ordinal:o,cid:ad.registeredCid,generation:ad.registeredGeneration??1,manifestId:bound.manifestId,originDistrict:ad.originDistrict}:null},readObserver:(d,u,c)=>readVerifiedFormalObserver(d,u,c,formalMotionEncounterAuthority,false),readPreviewObserver:(d,u,c)=>readVerifiedFormalObserver(d,u,c,formalMotionEncounterAuthority,true),prepareHold:async(env2,u,c,h,manifestId,requestId)=>{const fence=await readAtomicTopologyFence(env2.XILE_DB,c);if(!fence)return null;const final=await refreshMotionContext(env2,u);if(!unchangedInteractionContext(final,c,u))return null;const pack=await prepareAtomicHold(env2.XILE_DB,final,u,h,fence,manifestId,'npc-static-reverify',requestId);return {...pack,context:final}},checkFence:checkStaticMotionFence,legalPoint});
   return atomicReverify?owner.reverifyAtomic(env,uid,input,q):owner.reverify(env,uid,input,q)
  }
  return no(q.source==='formal-motion-context-v2'?'npc-static-position-reverification-required':'npc-position-conflict')
 }
 if(atomicReverify||a.materialized)return no('materialized-position-owner-required');
 const historical=await bridge.bridge.lookup({formalOrdinal:input.ordinal},identityBridgeAuthority);if(!historical?.admitted||historical.formalCid!==a.registeredCid)return no('historical-identity-unverified');
 const fresh=await refreshedInteractionContext(env,uid,q,initial,bridge.manifestId,refreshMotionContext);if(!fresh)return no('interaction-context-changed');q=fresh.q;
 const head=fresh.h,observer=await readVerifiedFormalObserver(db,uid,q,formalMotionEncounterAuthority,true);if(!observer)return no('authoritative-player-position-required');
 const c=await readFixedInitialSceneCandidate({context:q,ordinal:input.ordinal,observer,previewOnly:true});
 if(!c||c.previewOnly!==true||c.actualPresence!==false||c.ordinal!==input.ordinal||c.cid!==a.registeredCid||c.generation!==1||c.epochId!==q.epochId||c.epochAt!==q.epochAt||c.worldVersion!==q.worldVersion||c.topologyHash!==q.topologyHash||!legalPoint(q.map,c.position)||q.resolveDistrict(c.position)!==a.originDistrict||Math.hypot(c.position[0]-head.x,c.position[1]-head.y)>420)return no('no-legal-scene-initialization');
 const fence=await readAtomicTopologyFence(db,q);if(!fence)return no('interaction-topology-changed');
 const final=await refreshMotionContext(env,uid);if(!unchangedInteractionContext(final,q,uid))return no('interaction-context-changed');q=final;
 const hold=await prepareAtomicHold(db,q,uid,head,fence,bridge.manifestId,'place',input.requestId);
 const candidateReceipt='candidate:'+await hash(['explicit-new-generated-scene-spawn-candidate-v1',q.epochId,q.epochAt,q.worldVersion,q.topologyHash,uid,head.cid,head.generation,hold.holdId,head.seq+1,input.ordinal,a.registeredCid,1,c.position]);
 const guard=headGateSQL(true)+" AND "+actorGateSQL+" AND "+manifestGateSQL+" AND NOT EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=? AND z.epoch_at=? AND (z.ordinal=? OR z.cid=?)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity z WHERE z.epoch_id=? AND z.epoch_at=? AND z.cid=?) AND NOT EXISTS(SELECT 1 FROM society_entities z WHERE z.kind IN ('npcs','people') AND json_type(z.body,'$.cid')='text' AND json_extract(z.body,'$.cid')=?)";
 const args=[...gateHeadArgs(q,uid,head,head.seq+1,hold.holdId),uid,head.cid,head.generation,bridge.manifestId,q.epochId,q.epochAt,q.epochId,q.epochAt,input.ordinal,a.registeredCid,q.epochId,q.epochAt,a.registeredCid,a.registeredCid];
 const target=await atomicMotionStatement(db,q,{kind:'generated-npc',id:String(input.ordinal),cid:a.registeredCid,generation:1,requestId:input.requestId,expectedSeq:-1,operation:'generated-scene-anchor',sourceReceipt:candidateReceipt,from:c.position,to:c.position},guard,args);
 let committed=false;try{const results=await db.batch([hold.statement,target.statement]);committed=results.every(x=>x.success!==false)}catch{}
 try{const hr=await knownAtomicReceipt(db,q,uid,hold),nr=await get(db,receiptSql,q.epochId,q.epochAt,'generated-npc',String(input.ordinal),input.requestId);
 if(hr&&nr?.payload_hash===target.fingerprint&&nr.real_ms>=hr.real_ms&&nr.real_ms-hr.real_ms<=2000)return {ok:true,replayed:!committed,head:response(await getHead(db,q,'generated-npc',String(input.ordinal)))};
 if(!hr&&!nr&&!committed)return no('atomic-placement-conflict');
 return {...no('atomic-placement-receipt-unverified'),recoverable:true};
 }catch{return {...no('atomic-placement-receipt-unavailable'),recoverable:true}}

}
async function readFormalScenePosition(db,q,kind,id,authority){if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||!['player','generated-npc'].includes(kind)||!await checkStaticMotionFence(db,q))return null;const h=await getHead(db,q,kind,String(id));if(!sameScope(q,h))return null;
 if(q.source==='formal-motion-context-v2'){const r=await get(db,receiptSql,q.epochId,q.epochAt,kind,String(id),h.last_request);if(!r||r.cid!==h.cid||r.generation!==h.generation||r.expected_seq+1!==h.seq||r.x!==h.x||r.y!==h.y||r.topology_hash!==q.topologyHash||!legalPoint(q.map,[h.x,h.y]))return null;}
 return {...response(h),source:'authoritative-scene-read',formalPresence:true,cid:h.cid,generation:h.generation,positionAuthority:'formal-motion-owner'}}
// Existing authorized target only: expose a historical-blocked label, never
// its saved CID/position nor a replacement candidate.
async function readHistoricalGeneratedSceneStatus(db,q,ordinal,authority){if(authority!==formalMotionEncounterAuthority||q?.source!=='formal-motion-context-v2'||!scopeOk(q)||!N(ordinal)||ordinal<1||!await checkStaticMotionFence(db,q))return null;const h=await getHead(db,q,'generated-npc',String(ordinal));if(!h||sameScope(q,h))return null;const r=await get(db,receiptSql,q.epochId,q.epochAt,'generated-npc',String(ordinal),h.last_request);return r&&r.cid===h.cid&&r.generation===h.generation&&r.expected_seq+1===h.seq&&r.topology_hash===h.topology_hash&&r.x===h.x&&r.y===h.y?{status:'historical-position-reverification-required',historicalOnly:true,formalPresence:false,authorizesMotion:false}:null}
const insertEncounter="INSERT INTO world63_formal_encounter_receipts(epoch_id,epoch_at,request_id,actor_uid,actor_cid,actor_generation,ordinal,npc_cid,npc_generation,player_motion_request,npc_motion_request,world_version,world_ms,real_ms,manifest_id,source_birth_ms,observed_age,proof_id,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
async function greetFormalNpc(env,uid,input,q,authority,{refreshMotionContext}={}){
 if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||!exactRequest(input,['ordinal','requestId'])||!N(input.ordinal)||!S(input.requestId))return no('owner-required');
 const db=env.XILE_DB;let r=await get(db,encSql,q.epochId,q.epochAt,input.requestId);const priorSaved=!!r,p=await livePlayer(db,uid,q,priorSaved),a=await readGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:input.ordinal},generatedAdmissionAuthority);if(!p||!a?.formalRangeAdmitted)return no('identity-unverified');
 const first=await get(db,'SELECT request_id FROM world63_formal_encounter_receipts WHERE epoch_id=? AND epoch_at=? AND actor_uid=? AND ordinal=?',q.epochId,q.epochAt,uid,input.ordinal);if(first&&first.request_id!==input.requestId)return no('encounter-already-recorded');if(r&&(r.actor_uid!==uid||r.actor_cid!==p.cid||r.actor_generation!==p.generation||r.ordinal!==input.ordinal||r.npc_cid!==a.registeredCid))return no('request-conflict');
 const beforeHead=r?null:await getHead(db,q,'player',uid);if(!r&&(!sameScope(q,beforeHead)||beforeHead.cid!==p.cid||beforeHead.generation!==p.generation))return no('actual-nearby-proof-required');
 const bound=await readFormalC38Bridge(env),history=!priorSaved&&bound&&await bound.bridge.lookup({formalOrdinal:input.ordinal},identityBridgeAuthority);if(!bound||(!priorSaved&&(!history?.admitted||history.formalCid!==a.registeredCid))||priorSaved&&r.manifest_id!==bound.manifestId)return no('historical-identity-unverified');
 const fresh=await refreshedInteractionContext(env,uid,q,beforeHead,bound.manifestId,refreshMotionContext,priorSaved);if(!fresh)return r?{...no('encounter-saved-context-changed'),receiptSaved:true,recoverable:true}:no('interaction-context-changed');q=fresh.q;
 if(!r){
  const nh=await getHead(db,q,'generated-npc',String(input.ordinal)),ph=fresh.h;
  if(!sameScope(q,ph)||!sameScope(q,nh)||ph.cid!==p.cid||ph.generation!==p.generation||nh.cid!==a.registeredCid||nh.generation!==1||Math.hypot(ph.x-nh.x,ph.y-nh.y)>72||!legalSegment(q.map,[ph.x,ph.y],[nh.x,nh.y]))return no('actual-nearby-proof-required');
  const actualWalk=await get(db,"SELECT x0,y0,x,y,real_ms,world_ms,request_id,expected_seq,topology_hash FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=? AND cid=? AND generation=? AND kind='walk' AND (x<>x0 OR y<>y0) ORDER BY expected_seq DESC LIMIT 1",q.epochId,q.epochAt,uid,p.cid,p.generation);
  const approachBefore=actualWalk&&((actualWalk.x0-nh.x)**2+(actualWalk.y0-nh.y)**2),approachAfter=actualWalk&&((actualWalk.x-nh.x)**2+(actualWalk.y-nh.y)**2);
  if(!actualWalk||actualWalk.x!==ph.x||actualWalk.y!==ph.y||actualWalk.real_ms<=nh.real_ms||actualWalk.world_ms<nh.world_ms||actualWalk.topology_hash!==q.topologyHash||!S(actualWalk.request_id)||!(approachAfter<approachBefore))return no('actual-walking-approach-required');
  const fence=await readAtomicTopologyFence(db,q);if(!fence)return no('interaction-topology-changed');const final=await refreshMotionContext(env,uid);if(!unchangedInteractionContext(final,q,uid))return no('interaction-context-changed');q=final;
  const age=ageFromC38Birth(history.sourceBirthMs,q.worldMs);if(!N(age)||age>130)return no('age-unverified');
  const hold=await prepareAtomicHold(db,q,uid,ph,fence,bound.manifestId,'greet',input.requestId);
  const proofId='greet:'+await hash([q.epochId,q.epochAt,input.ordinal,uid,p.cid,p.generation,hold.holdId,nh.last_request,q.worldVersion,q.worldMs,history.sourceBirthMs,input.requestId]),payloadHash=await hash([proofId,a.registeredCid,bound.manifestId,age]);
  const guard=headGateSQL(true)+" AND "+actorGateSQL+" AND "+manifestGateSQL+" AND EXISTS(SELECT 1 FROM world63_formal_motion_heads n WHERE n.epoch_id=? AND n.epoch_at=? AND n.subject_kind='generated-npc' AND n.subject_key=? AND n.cid=? AND n.generation=1 AND n.seq=? AND n.x=? AND n.y=? AND n.topology_hash=? AND n.last_request=? AND n.real_ms=? AND n.world_ms=?) AND EXISTS(SELECT 1 FROM (SELECT x0,y0,x,y,request_id,expected_seq,real_ms,world_ms,topology_hash FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=? AND cid=? AND generation=? AND kind='walk' AND (x<>x0 OR y<>y0) ORDER BY expected_seq DESC LIMIT 1) aw WHERE aw.x=? AND aw.y=? AND aw.x0=? AND aw.y0=? AND aw.request_id=? AND aw.expected_seq=? AND aw.real_ms=? AND aw.world_ms=? AND aw.topology_hash=? AND aw.real_ms>? AND aw.world_ms>=? AND ((aw.x0-?)*(aw.x0-?)+(aw.y0-?)*(aw.y0-?))>((aw.x-?)*(aw.x-?)+(aw.y-?)*(aw.y-?)))";
  const args=[...gateHeadArgs(q,uid,ph,ph.seq+1,hold.holdId),uid,ph.cid,ph.generation,bound.manifestId,q.epochId,q.epochAt,q.epochId,q.epochAt,String(input.ordinal),nh.cid,nh.seq,nh.x,nh.y,q.topologyHash,nh.last_request,nh.real_ms,nh.world_ms,q.epochId,q.epochAt,uid,p.cid,p.generation,ph.x,ph.y,actualWalk.x0,actualWalk.y0,actualWalk.request_id,actualWalk.expected_seq,actualWalk.real_ms,actualWalk.world_ms,actualWalk.topology_hash,nh.real_ms,nh.world_ms,nh.x,nh.x,nh.y,nh.y,nh.x,nh.x,nh.y,nh.y];
  const sql=insertEncounter.replace(/VALUES\([^)]*\)$/,"VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,"+dbEpochMs+",?,?,?,CASE WHEN "+guard+" THEN ? ELSE NULL END,?)");
  const enc=db.prepare(sql).bind(q.epochId,q.epochAt,input.requestId,uid,p.cid,p.generation,input.ordinal,a.registeredCid,1,hold.holdId,nh.last_request,q.worldVersion,q.worldMs,bound.manifestId,history.sourceBirthMs,age,...args,proofId,payloadHash);
  let committed=false;try{const results=await db.batch([hold.statement,enc]);committed=results.every(x=>x.success!==false)}catch{}
  try{const hr=await knownAtomicReceipt(db,q,uid,hold);r=await get(db,encSql,q.epochId,q.epochAt,input.requestId);
   if(!hr||r?.payload_hash!==payloadHash||r.real_ms<hr.real_ms||r.real_ms-hr.real_ms>2000){if(!hr&&!r&&!committed)return no('atomic-encounter-conflict');return {...no('atomic-encounter-receipt-unverified'),recoverable:true};}
  }catch{return {...no('atomic-encounter-receipt-unavailable'),recoverable:true}}
 }
 // A successful real greeting receipt can recover after response loss; an
 // unobserved model can never create life-state. Do not overwrite existing
 // injury/attendance/occupation or report a stale identity as a new event.
 if(q.processedMs<r.world_ms)return {...no('encounter-saved-world-processing-pending'),receiptSaved:true,recoverable:true};
 const recoveryRefresh=async(receipt,historical)=>{
  if(!priorSaved||receipt.payload_hash!==r.payload_hash||receipt.actor_uid!==uid||receipt.actor_cid!==q.actorCid||receipt.actor_generation!==q.actorGeneration||receipt.npc_cid!==a.registeredCid||receipt.npc_generation!==1||receipt.source_birth_ms!==historical.sourceBirthMs||receipt.observed_age!==r.observed_age)return null;
  const next=await refreshedInteractionContext(env,uid,q,null,bound.manifestId,refreshMotionContext,true);
  if(!next||next.q.processedMs<r.world_ms||ageFromC38Birth(receipt.source_birth_ms,next.q.worldMs)!==r.observed_age)return null;
  q=next.q;return {worldVersion:q.worldVersion,processedMs:q.processedMs};
 };
 let identity=await ensureC38GeneratedMember(env,{epochId:q.epochId,epochAt:q.epochAt,ordinal:input.ordinal,worldVersion:q.worldVersion,rangeApprovalId:a.rangeApprovalId},c38IdentityLifecycleAuthority,priorSaved?{requestId:r.request_id,actorUid:uid,npcCid:r.npc_cid,refresh:recoveryRefresh}:undefined);
 if(!identity.ok)return {...no('encounter-saved-member-pending'),receiptSaved:true,recoverable:true};
 if(priorSaved&&identity.recoveryAliasReady){
  // Only the same saved physical greeting and already verified immutable
  // C38 alias can enter this bounded transaction. Ordinary owners unchanged.
  // A current harmless world tick may win CAS; never fabricate past time.
  if(a.admissionSource==='append-only-tranche-v1')return {...no('encounter-saved-member-pending'),receiptSaved:true,recoverable:true};
  let atomic=null;
  for(let attempt=0;attempt<2;attempt++){
   if(!await recoveryRefresh(r,identity.historical))break;
   const fence=await readAtomicTopologyFence(db,q,true);if(!fence||fence.processed>q.worldMs||fence.processed<r.world_ms||ageFromC38Birth(r.source_birth_ms,fence.processed)!==r.observed_age)continue;
   q={...q,worldVersion:fence.version,processedMs:fence.processed};
   atomic=await commitSavedGreetingLife(db,{epochId:r.epoch_id,epochAt:r.epoch_at,ordinal:r.ordinal,populationReference:a.populationReference,cid:r.npc_cid,generation:1,worldVersion:q.worldVersion,rangeApprovalId:a.rangeApprovalId,rangeHash:a.rangeId.split(':')[0],requestId:r.request_id,encounterProof:r.proof_id,actorUid:uid,actorCid:r.actor_cid,actorGeneration:r.actor_generation,manifestId:r.manifest_id,sourceBirthMs:r.source_birth_ms,observedAge:r.observed_age,encounterWorldMs:r.world_ms},formalPopDurableAuthority);
   if(atomic.ok)return {...atomic,interaction:'greeting',ordinal:r.ordinal};
   if(atomic.member){identity={ok:true,member:atomic.member};break}
  }
  if(!identity.member)return {...no('encounter-saved-atomic-member-pending'),receiptSaved:true,recoverable:true};
 }
 const member=identity.member;if(member.registeredCid!==r.npc_cid||member.registeredGeneration!==1)return no('registered-identity-conflict');
 const prior=await get(db,"SELECT 1 ok FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=?",q.epochId,q.epochAt,'life:'+r.proof_id);
 if(prior?.ok===1)return {ok:true,replayed:true,interaction:'greeting',lifeEventCommitted:true,ordinal:input.ordinal,revision:member.overlayRevision};
 if(member.current?.lifeState!==null&&member.current?.lifeState!==undefined)return {ok:true,interaction:'greeting',lifeEventCommitted:false,priorLifeStatePreserved:true,ordinal:input.ordinal,revision:member.overlayRevision};
 if(priorSaved&&!await recoveryRefresh(r,{sourceBirthMs:r.source_birth_ms}))return {...no('encounter-saved-event-fence'),receiptSaved:true,recoverable:true};
 const ev={epochId:r.epoch_id,epochAt:r.epoch_at,ordinal:r.ordinal,populationReference:member.populationReference,cid:r.npc_cid,generation:1,requestId:'life:'+r.proof_id,proofId:'life-proof:'+await hash([r.proof_id,q.worldVersion,member.overlayRevision]),expectedRevision:member.overlayRevision,worldMs:r.world_ms,worldVersion:q.worldVersion,type:'life-state',data:{lifeState:'active',age:r.observed_age}};
 const proof=await formalPopEventProofDescriptor(ev,formalPopDurableAuthority);if(!proof)return no('life-proof-invalid');
 try{await run(db,"INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM world63_formal_encounter_receipts WHERE epoch_id=? AND epoch_at=? AND proof_id=? AND npc_cid=?) ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING",proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain,r.epoch_id,r.epoch_at,r.proof_id,r.npc_cid)}catch{}
 const event=await appendFormalPopEvent(db,ev,formalPopDurableAuthority);return event.ok?{ok:true,interaction:'greeting',lifeEventCommitted:true,replayed:event.replayed===true,ordinal:input.ordinal,revision:event.member?.overlayRevision??member.overlayRevision+1}: {...no('encounter-saved-event-pending'),receiptSaved:true,recoverable:true};
}

// The only location list uses the same authoritative own head, not a
// claimant-supplied viewport. Existing scene anchors become renderable but
// never imply work/household/collision authority outside this owner.
async function readNearbyFormalNpcPositions(db,uid,q,authority){
 if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||!await livePlayer(db,uid,q))return [];
 const h=await getHead(db,q,'player',uid);if(!sameScope(q,h))return [];
 const {results}=await db.prepare("SELECT subject_key,cid,generation,x,y,last_request FROM world63_formal_motion_heads INDEXED BY world63_formal_motion_scene_index WHERE epoch_id=? AND epoch_at=? AND subject_kind='generated-npc' AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND topology_hash=? ORDER BY subject_key LIMIT 12").bind(q.epochId,q.epochAt,h.x-1500,h.x+1500,h.y-1500,h.y+1500,q.topologyHash).all();
 return results.filter(x=>Math.hypot(x.x-h.x,x.y-h.y)<=1500&&legalPoint(q.map,[x.x,x.y])).map(x=>({ordinal:Number(x.subject_key),cid:x.cid,generation:x.generation,position:[x.x,x.y],source:'formal-motion-owner',formalPresence:true}));
}

async function readVerifiedFormalObserver(db,uid,q,authority,previewOnly=false){
 if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||typeof q.resolveCity!=='function')return null;
 const p=await livePlayer(db,uid,q),h=await getHead(db,q,'player',uid);if(!p||!sameScope(q,h)||h.cid!==p.cid||h.generation!==p.generation||q.nowMs<h.real_ms||(!previewOnly&&q.nowMs-h.real_ms>2000)||!legalPoint(q.map,[h.x,h.y]))return null;
 const position=[h.x,h.y],city=q.resolveCity(position);if(!N(city)||city>=63)return null;
 const receipt=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,h.last_request);if(!receipt||receipt.cid!==p.cid||receipt.generation!==p.generation||receipt.expected_seq+1!==h.seq||receipt.x!==h.x||receipt.y!==h.y||receipt.topology_hash!==q.topologyHash)return null;
 return {source:previewOnly?'server-owned-motion-preview':'server-owned-motion-receipt',uid,actorCid:p.cid,actorGeneration:p.generation,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,topologyHash:q.topologyHash,room:'street',position,city,receiptRevision:h.seq,receiptId:h.last_request,...(q.staticMotionFence?{staticMotionFence:q.staticMotionFence}:{})};
}

async function readOwnEncounterRecovery(db,q,uid,ordinal,authority){
 if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||!S(uid)||!N(ordinal))return null;
 const result=await get(db,`SELECT e.request_id,e.ordinal,e.world_ms,EXISTS(SELECT 1 FROM society_pop_events v WHERE v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at AND v.request_id='life:'||e.proof_id AND v.ordinal=e.ordinal AND v.cid=e.npc_cid) complete,EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.ordinal=e.ordinal AND m.cid=e.npc_cid AND m.generation=e.npc_generation AND json_extract(m.current_json,'$.lifeState') IS NOT NULL) prior_state
 FROM world63_formal_encounter_receipts e WHERE e.epoch_id=? AND e.epoch_at=? AND e.actor_uid=? AND e.actor_cid=? AND e.actor_generation=? AND e.ordinal=?`,q.epochId,q.epochAt,uid,q.actorCid,q.actorGeneration,ordinal);
 if(!result||!S(result.request_id)||!N(result.world_ms)||result.ordinal!==ordinal)return null;
 return {requestId:result.request_id,ordinal,receiptSaved:true,committedWorldMs:result.world_ms,lifeEventCommitted:result.complete===1,phase:result.complete===1?'completed':result.prior_state===1?'completed-prior-state':q.processedMs<result.world_ms?'world-processing-pending':'registration-pending'};
}

return {formalMotionEncounterAuthority,readOwnEncounterRecovery,readHistoricalGeneratedSceneStatus,initializeFormalPlayerMotion,stepFormalPlayerMotion,stepExplicitFormalDirection,initializeFormalNpcScene,greetFormalNpc,readFormalScenePosition,readNearbyFormalNpcPositions,readVerifiedFormalObserver};
})();
const routes=(()=>{const {readOwnEncounterRecovery,readHistoricalGeneratedSceneStatus,initializeFormalPlayerMotion,stepFormalPlayerMotion,stepExplicitFormalDirection,initializeFormalNpcScene,greetFormalNpc,readFormalScenePosition,readNearbyFormalNpcPositions,readVerifiedFormalObserver,formalMotionEncounterAuthority:A}=motion;
// Protected, default-off formal movement/encounter HTTP adapter. Only a
// specifically authorized test scope or a future real arrival owner may start;
// ordinary account/browser coordinates never authorize this owner.
const formalEncounterPath='/api/world/world63/society/formal-encounter';
const H={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const reply=(body,status=200)=>Response.json(body,{status,headers:H});
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const keys=(q,allowed)=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).length===allowed.length&&allowed.every(k=>Object.hasOwn(q,k));
function approvedScope(env){try{const x=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);return keys(x,['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'])&&S(x.approvalId)&&S(x.uid)&&S(x.cid)&&N(x.generation)&&x.generation>0&&S(x.epochId)&&N(x.epochAt)&&Array.isArray(x.anchorPosition)&&x.anchorPosition.length===2&&x.anchorPosition.every(Number.isSafeInteger)&&/^[0-9a-f]{64}$/.test(x.topologyHash)&&N(x.targetOrdinal)&&x.targetOrdinal>0&&x.targetOrdinal<=25000000?x:null}catch{return null}}
const sameReadFrame=(a,b)=>{
 if(!a||!b||a.clockRunning!==true||b.clockRunning!==true||!N(a.worldMs)||!N(b.worldMs)||b.worldMs<a.worldMs||!N(a.nowMs)||!N(b.nowMs)||b.nowMs<a.nowMs)return false;
 const fields=['source','uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
 if(!fields.every(k=>a[k]===b[k]))return false;
 const x=a.staticMotionFence,y=b.staticMotionFence;
 if(x===undefined||y===undefined)return x===undefined&&y===undefined;
 return !!x&&!!y&&['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'].every(k=>x[k]===y[k]);
};
function createFormalEncounterGateway({authorize,readMotionContext,readInitialSceneCandidate,listInitialSceneCandidates=async()=>[],readFixedInitialSceneCandidate=async()=>null}){
 if(typeof authorize!=='function'||typeof readMotionContext!=='function'||typeof readInitialSceneCandidate!=='function')throw Error('formal owner missing');
 return async(request,env)=>{
  const url=new URL(request.url);if(url.pathname!==formalEncounterPath||env.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1')return reply({error:'not-open'},404);
  const allowed=approvedScope(env);if(!allowed||!env.XILE_DB?.prepare)return reply({error:'not-open'},404);
  if(url.search||request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'invalid-scope'},400);
  const uid=await authorize(request,env);if(typeof uid!=='string')return uid;if(uid!==allowed.uid)return reply({error:'not-authorized'},403);
  const q=await readMotionContext(env,uid);if(!q||q.epochId!==allowed.epochId||q.epochAt!==allowed.epochAt||q.topologyHash!==allowed.topologyHash||q.actorCid!==allowed.cid||q.actorGeneration!==allowed.generation)return reply({error:'current-motion-scope-unavailable'},503);
  if(request.method==='GET'){const historicalNpc=await readHistoricalGeneratedSceneStatus(env.XILE_DB,q,allowed.targetOrdinal,A),pos=await readFormalScenePosition(env.XILE_DB,q,'player',uid,A),npcs=pos?(await readNearbyFormalNpcPositions(env.XILE_DB,uid,q,A)).filter(x=>x.ordinal===allowed.targetOrdinal):[],observer=pos?await readVerifiedFormalObserver(env.XILE_DB,uid,q,A,true):null,fixed=observer&&!historicalNpc&&!npcs.some(n=>n.ordinal===allowed.targetOrdinal)?await readFixedInitialSceneCandidate(env,q,{observer,ordinal:allowed.targetOrdinal,previewOnly:true}):null,candidates=fixed?[fixed]:[];const pendingEncounter=await readOwnEncounterRecovery(env.XILE_DB,q,uid,allowed.targetOrdinal,A);let confirmed,session;try{confirmed=await readMotionContext(env,uid);session=await authorize(request,env)}catch{return reply({error:'current-motion-scope-unavailable'},503)}if(session!==uid)return reply({error:'session-changed'},401);if(!sameReadFrame(q,confirmed))return reply({error:'scene-changed'},409);return reply({ok:true,scope:'approved-test-only-formal-motion',position:pos,npcs,candidates:candidates.slice(0,12).filter(x=>x.ordinal===allowed.targetOrdinal&&!npcs.some(n=>n.ordinal===x.ordinal)).map(x=>({ordinal:x.ordinal,position:x.position,originDistrict:x.originDistrict,formalPresence:false})),writes:0,...(historicalNpc?{historicalNpc:{...historicalNpc,...(pos&&env.WORLD63_STATIC_NPC_REVERIFY_ACTIVE===npcStaticReverifyFlag?{canReverify:true,ordinal:allowed.targetOrdinal}:{})}}:{}),pendingEncounter})}
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))||request.headers.get('content-type')!=='application/json')return reply({error:'invalid-origin'},403);
  let input;try{const length=request.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>2048))return reply({error:'request-too-large'},413);const reader=request.body?.getReader();if(!reader)return reply({error:'invalid-body'},400);const chunks=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return reply({error:'request-too-large'},413)}chunks.push(value)}const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength}input=JSON.parse(new TextDecoder().decode(bytes))}catch{return reply({error:'invalid-body'},400)}
  let r;
  if(input?.op==='start'&&keys(input,['op','requestId']))r=await initializeFormalPlayerMotion(env,{uid,requestId:input.requestId},q,{readApprovedAnchor:async a=>a.uid===allowed.uid&&a.cid===allowed.cid&&a.generation===allowed.generation&&a.epochId===allowed.epochId&&a.epochAt===allowed.epochAt?{...a,kind:'approved-test-anchor',receiptId:allowed.approvalId,position:allowed.anchorPosition,topologyHash:allowed.topologyHash}:null,refreshMotionContext:readMotionContext},A);
  else if(input?.op==='step'&&keys(input,['op','requestId','expectedSeq','direction']))r=await (input.direction==='hold'?stepFormalPlayerMotion:stepExplicitFormalDirection)(env,uid,{requestId:input.requestId,expectedSeq:input.expectedSeq,direction:input.direction},q,A);
  else if(input?.op==='reverify-npc'&&input.ordinal===allowed.targetOrdinal&&keys(input,['op','requestId','ordinal','expectedSeq']))r=await initializeFormalNpcScene(env,uid,{requestId:input.requestId,ordinal:input.ordinal,expectedSeq:input.expectedSeq},q,{readFixedInitialSceneCandidate:x=>readFixedInitialSceneCandidate(env,x.context??q,x),refreshMotionContext:readMotionContext,atomicReverify:true},A);
  else if(input?.op==='place-npc'&&input.ordinal===allowed.targetOrdinal&&keys(input,['op','requestId','ordinal']))r=await initializeFormalNpcScene(env,uid,{requestId:input.requestId,ordinal:input.ordinal},q,{readFixedInitialSceneCandidate:x=>readFixedInitialSceneCandidate(env,x.context??q,x),refreshMotionContext:readMotionContext},A);
  else if(input?.op==='greet'&&input.ordinal===allowed.targetOrdinal&&keys(input,['op','requestId','ordinal']))r=await greetFormalNpc(env,uid,{requestId:input.requestId,ordinal:input.ordinal},q,A,{refreshMotionContext:readMotionContext});
  else return reply({error:'invalid-action'},400);
  return reply(r,r.ok?200:r.receiptSaved||r.recoverable?202:409);
 }
}

return {formalEncounterPath,createFormalEncounterGateway};
})();
const cap=scene.formalMotionContextAuthority;
const fetchFormalEncounter=routes.createFormalEncounterGateway({authorize,readMotionContext:async(env,uid)=>scene.readFormalMotionContext(env,uid,await readAuthority(env,uid),cap),readInitialSceneCandidate:(env,q,x)=>scene.readInitialSceneCandidate(env,q,x,cap),listInitialSceneCandidates:(env,q,x)=>scene.listInitialSceneCandidates(env,q,x,cap),readFixedInitialSceneCandidate:(env,q,x)=>scene.readFixedInitialSceneCandidate(env,q,x,cap)});
return {...motion,...routes,fetchFormalEncounter};
}
