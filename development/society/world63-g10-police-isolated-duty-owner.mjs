// Isolated-only consumer of the single original motion ledger and #1271.
// No HTTP route, formal role grant, new motion table or production enablement.
import {policeDutyOwnerAuthority as D} from './world63-g10-police-duty-owner-evidence.mjs';
import {policeReturnV2Authority as R} from './world63-g10-police-return-v2.mjs';
export const isolatedPoliceDutyAuthority=Symbol('private isolated police duty owner');
const MARK='isolated-police-duty-owner-v1',INTERIOR='isolated-formal-interior-owner-v1',T='world63_formal_interior_frame_v1';
const N=v=>Number.isSafeInteger(v)&&v>=0,S=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v,H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),same=(a,b)=>xy(a)&&xy(b)&&a.every((v,i)=>v===b[i]);
const no=code=>({ok:false,code,formalMutationEligible:false}),yes=extra=>({ok:true,formalMutationEligible:false,...extra});
const actor=(s,id)=>Object.hasOwn(s?.people??{},id)?s.people[id]:null;
const rawRoot=p=>p?.privatePoliceService??{},get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const epochSql=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const headSql=`SELECT h.*,r.kind receipt_kind,r.source_receipt,r.payload_hash,r.expected_seq,
 e.revision role_revision,e.body role_body,f.request_id frame_id,f.expected_seq frame_prior,f.operation frame_op,
 f.room_after frame_room,f.static_map_revision frame_static,f.topology_hash frame_topology,
 z.request_id exit_id,z.expected_seq exit_prior,z.plot_id exit_plot,z.world_version exit_version,z.real_ms exit_real,
 a.kind anchor_kind
 FROM world63_formal_motion_heads h
 JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)
 JOIN world63_formal_motion_receipts a ON (a.epoch_id,a.epoch_at,a.subject_kind,a.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key) AND a.expected_seq=-1
 JOIN society_entities e ON e.kind='people' AND e.entity_id=h.subject_key
 JOIN ${T} f ON (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key)
   AND f.expected_seq=(SELECT max(t.expected_seq) FROM ${T} t WHERE (t.epoch_id,t.epoch_at,t.subject_kind,t.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key))
 JOIN ${T} z ON (z.epoch_id,z.epoch_at,z.subject_kind,z.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key)
   AND z.operation='exit' AND z.expected_seq=(SELECT max(t.expected_seq) FROM ${T} t WHERE (t.epoch_id,t.epoch_at,t.subject_kind,t.subject_key)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key) AND t.operation='exit')
 JOIN society_world w ON w.singleton=1 CROSS JOIN (${epochSql}) ep
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=?
  AND h.seq=? AND h.last_request=? AND h.topology_hash=? AND r.expected_seq+1=h.seq
  AND r.cid=h.cid AND r.generation=h.generation AND r.x=h.x AND r.y=h.y AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms
  AND a.cid=h.cid AND a.generation=h.generation AND a.kind='verified-arrival-anchor'
  AND f.room_after='street' AND f.expected_seq<h.seq AND f.static_map_revision=? AND f.topology_hash=h.topology_hash
  AND z.expected_seq<h.seq AND z.room_after='street' AND z.static_map_revision=f.static_map_revision AND z.topology_hash=f.topology_hash
  AND json_extract(e.body,'$.cid')=h.cid AND json_extract(e.body,'$.generation')=h.generation
  AND w.version=? AND json_extract(w.body,'$.now')=? AND ep.request_id=h.epoch_id AND ep.world_ms=h.epoch_at`;
const framesEqual=(a,b)=>['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','staticMapRevision','source'].every(k=>a?.[k]===b?.[k])&&b.clockRunning===true&&b.worldMs>=a.worldMs;
const match=(p,frame,id)=>p?.cid===frame.actor.cid&&p.generation===frame.actor.generation&&frame.actor.uid===id;
const policeSite=(city,role)=>({plot:'district-'+city+'-1',room:'district-'+city+'-1:1',station:'district-'+city+'-1:1/base-'+role});
const eligibleRole=p=>p&&!p.suspended&&!p.incident&&!p.deceased&&p.health!==0&&N(p.firm)&&N(p.role)&&p.role<=4&&p.firm%12===1;
const scopeFence=(f)=>f&&f.scope===INTERIOR&&f.formalMutationEligible===false&&typeof f.sql==='string'&&Array.isArray(f.bind);

export function createIsolatedPoliceDutyOwner({env,db,authority,authorize,readRoleFrame,readState,writeState,readMotionContext,motionRuntime,interiorOwner,dutyOwner,returnVerifier,policeEmployee,fieldFor,startReducer,reviewReducer,fieldReducer,pulseReducer}={}){
 if(authority!==isolatedPoliceDutyAuthority||env?.WORLD63_ISOLATED_POLICE_DUTY_FIXTURE!==MARK||env.WORLD63_FORMAL_INTERIOR_FIXTURE!==INTERIOR||
  env.XILE_DB!==db||!db?.prepare||!db?.batch||[authorize,readRoleFrame,readState,writeState,readMotionContext,motionRuntime?.readVerifiedFormalObserver,
   interiorOwner?.readOwnEvidence,interiorOwner?.verifyIsolatedEvidence,interiorOwner?.makeIsolatedFence,dutyOwner?.currentDuty,dutyOwner?.readDispatchEvidence,
   dutyOwner?.readResolveEvidence,returnVerifier?.capture,policeEmployee,fieldFor,startReducer,reviewReducer,fieldReducer,pulseReducer].some(f=>typeof f!=='function'))return null;
 const allowed=next=>next===env&&next.XILE_DB===db&&next.WORLD63_ISOLATED_POLICE_DUTY_FIXTURE===MARK&&next.WORLD63_FORMAL_INTERIOR_FIXTURE===INTERIOR;
 const requestOK=c=>S(c?.request)&&/^[A-Za-z0-9-]{8,64}$/.test(c.request)&&
  (c.type==='start'&&Object.keys(c).length===2||c.type==='pulse'&&Object.keys(c).length===2||
   c.type==='legal'&&['reviewCall','dispatchCall','departCall','arriveCall','resolveCall'].includes(c.op)&&N(c.number)&&c.number>0&&Object.keys(c).length===4);
 async function indoor(request,next,frame,p){
  const proof=await interiorOwner.readOwnEvidence(request,next),site=policeSite(Math.floor(p.firm/12),p.role);
  if(!proof||proof.kind!=='isolated-authoritative-interior-lease-v1'||proof.scope!==INTERIOR||proof.formalMutationEligible!==false||
   proof.subjectKind!=='player'||proof.subjectKey!==frame.actor.uid||proof.cid!==frame.actor.cid||proof.generation!==frame.actor.generation||
   proof.epochId!==frame.epoch.id||proof.epochAt!==frame.epoch.at||proof.worldVersion!==frame.expectedVersion||!proof.ownerLeaseHeld||!proof.arrivalVerified||
   proof.plotId!==site.plot||proof.room!==site.room||proof.stationId!==site.station||!await interiorOwner.verifyIsolatedEvidence(proof,next))return null;
  const fence=interiorOwner.makeIsolatedFence(proof,next);if(!scopeFence(fence))return null;
  return {proof,fence,spot:{room:proof.room,x:proof.position[0],y:proof.position[1]},recheck:()=>interiorOwner.verifyIsolatedEvidence(proof,next)};
 }
 async function street(request,next,frame,p){
  const id=frame.actor.uid,q=await readMotionContext(next,id);
  if(!q||q.uid!==id||q.source!=='formal-motion-context-v2'||q.clockRunning!==true||q.actorCid!==p.cid||q.actorGeneration!==p.generation||
   q.epochId!==frame.epoch.id||q.epochAt!==frame.epoch.at||q.worldVersion!==frame.expectedVersion||!H(q.topologyHash)||!H(q.staticMapRevision))return null;
  const verify=async()=>{
   const fresh=await readMotionContext(next,id);if(!framesEqual(q,fresh)||await authorize(request,next)!==id)return null;
   const r=await motionRuntime.readVerifiedFormalObserver(db,id,fresh,motionRuntime.formalMotionEncounterAuthority,false);
   if(!r||r.source!=='server-owned-motion-receipt'||r.room!=='street'||r.uid!==id||r.actorCid!==p.cid||r.actorGeneration!==p.generation||
    r.worldVersion!==q.worldVersion||r.topologyHash!==q.topologyHash||!xy(r.position)||!N(r.receiptRevision)||!S(r.receiptId))return null;
   const params=[q.epochId,q.epochAt,id,p.cid,p.generation,r.receiptRevision,r.receiptId,q.topologyHash,q.staticMapRevision,q.worldVersion,q.processedMs];
   const row=await get(db,headSql,...params);
   if(!row||!H(row.payload_hash)||!['walk','hold'].includes(row.receipt_kind)||!same([row.x,row.y],r.position)||
    row.real_ms>Date.now()||Date.now()-row.real_ms>2000||row.frame_room!=='street')return null;
   return {row,params,r};
  };
  const v=await verify();if(!v)return null;const row=v.row;
  const proof={receiptId:row.last_request,sceneRevision:row.seq,realMs:row.real_ms,worldMs:row.world_ms,topologyHash:q.topologyHash,
   staticMapRevision:q.staticMapRevision,position:v.r.position,exitId:row.exit_id,exitSeq:row.exit_prior+1,exitPlot:row.exit_plot,exitVersion:row.exit_version};
  // No coordinates are written: a private read-only exact current original
  // receipt predicate. The same original transaction checks the unchanged role.
  const fence={scope:INTERIOR,formalMutationEligible:false,sql:`EXISTS(SELECT 1 FROM (${headSql}) q WHERE q.payload_hash=? AND q.role_revision=? AND q.role_body=? AND q.real_ms>=CAST(unixepoch('subsec')*1000 AS INTEGER)-2000)`,
   bind:[...v.params,row.payload_hash,row.role_revision,row.role_body]};
  return {proof,spot:{room:'street',x:row.x,y:row.y},fence,recheck:async()=>{const current=await verify();return current?.row.last_request===row.last_request&&current.row.payload_hash===row.payload_hash&&current.row.role_body===row.role_body}};
 }
 const fieldBound=(x,d,cmd,receipt,stage)=>{const f=rawRoot(x).isolatedFieldV1;
  return f?.number===cmd.number&&f.dutyStartRequest===d.startRequest&&f.dutyStartVersion===d.startVersion&&f.dispatchRequest===receipt.request_id&&f.dispatchVersion===receipt.version&&f.stage===stage?f:null};
 const putField=(x,f)=>{x.privatePoliceService={...rawRoot(x),isolatedFieldV1:f}};
 const stageReceipt=e=>({receiptId:e.proof.receiptId,sceneRevision:e.proof.sceneRevision,realMs:e.proof.realMs,topologyHash:e.proof.topologyHash,staticMapRevision:e.proof.staticMapRevision});
 async function walkedSince(frame,id,prev,next){
  if(next.sceneRevision<=prev.sceneRevision||next.topologyHash!==prev.topologyHash||next.staticMapRevision!==prev.staticMapRevision)return false;
  const row=await get(db,`SELECT count(*) n FROM world63_formal_motion_receipts r LEFT JOIN ${T} f ON (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)=(r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)
   WHERE r.epoch_id=? AND r.epoch_at=? AND r.subject_kind='player' AND r.subject_key=? AND r.cid=? AND r.generation=? AND r.expected_seq>=? AND r.expected_seq<? AND r.topology_hash=?
    AND r.kind='walk' AND (r.x<>r.x0 OR r.y<>r.y0) AND (f.request_id IS NULL OR f.room_before='street' AND f.room_after='street')`,
   frame.epoch.id,frame.epoch.at,id,frame.actor.cid,frame.actor.generation,prev.sceneRevision,next.sceneRevision,next.topologyHash);
  return row?.n>0;
 }
 async function actualReturnTrace(frame,p,lease,clock){
  const a=p.work.policeReturn,first=a?.isolatedResolveMotion;
  if(!obj(first)||a.revision!==clock.revision||first.topologyHash!==lease.proof.topologyHash||first.staticMapRevision!==lease.proof.staticMapRevision||
   !N(first.sceneRevision)||lease.proof.sceneRevision<=first.sceneRevision)return null;
  const id=frame.actor.uid,rows=(await db.prepare(`SELECT r.*,f.operation f_op,f.room_before f_before,f.room_after f_after,f.plot_id f_plot,f.static_map_revision f_static,f.topology_hash f_topo,f.from_x fx0,f.from_y fy0,f.to_x fx,f.to_y fy,f.lease_id f_lease
   FROM world63_formal_motion_receipts r LEFT JOIN ${T} f ON (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)=(r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)
   WHERE r.epoch_id=? AND r.epoch_at=? AND r.subject_kind='player' AND r.subject_key=? AND r.cid=? AND r.generation=?
    AND r.expected_seq>=? AND r.expected_seq<? ORDER BY r.expected_seq LIMIT 257`)
   .bind(frame.epoch.id,frame.epoch.at,id,p.cid,p.generation,first.sceneRevision-1,lease.proof.sceneRevision).all()).results;
  if(rows.length!==lease.proof.sceneRevision-first.sceneRevision+1||rows.length>256||rows[0]?.request_id!==first.receiptId||
   rows[0]?.real_ms!==first.realMs||rows.at(-1)?.request_id!==lease.proof.receiptId||rows.at(-1)?.f_lease!==lease.proof.ownerLeaseId)return null;
  let room='street',prev=rows[0],position=[prev.x,prev.y],entry=null,samples=0,units=0;
  const site=policeSite(a.city,a.role);
  if(!same(position,[a.x,a.y]))return null;
  for(const r of rows.slice(1)){
   if(r.expected_seq!==prev.expected_seq+1||r.real_ms<=prev.real_ms||r.world_ms<prev.world_ms||r.topology_hash!==first.topologyHash||
    r.x0!==prev.x||r.y0!==prev.y||r.f_op&&(r.f_before!==room||r.f_static!==first.staticMapRevision||r.f_topo!==first.topologyHash||!same(position,[r.fx0,r.fy0])))return null;
   if(room==='street'){
    if(r.f_op==='enter'){
     if(entry||r.f_plot!==site.plot||r.f_after!==site.room||r.kind!=='hold'||samples<2||units<18)return null;
     entry=r;room=r.f_after;position=[r.fx,r.fy];
    }else{
     if(r.f_op&&r.f_after!=='street'||!['walk','hold'].includes(r.kind))return null;
     const next=[r.x,r.y],gap=Math.hypot(next[0]-position[0],next[1]-position[1]);
     if(r.kind==='walk'&&gap>=2){samples++;units+=Math.floor(gap)}
     else if(r.kind==='hold'&&gap!==0)return null;
     position=next;
    }
   }else{
    if(!r.f_op||r.f_after!==site.room||r.f_plot!==site.plot||r.kind!=='hold'||r.f_op==='enter'||r.f_op==='exit')return null;
    position=[r.fx,r.fy];
   }
   prev=r;
  }
  if(!entry||room!==lease.proof.room||!same(position,lease.proof.position)||entry.world_ms<=a.resolvedAt||clock.worldMs<prev.world_ms)return null;
  // The isolated clock is bound to the same active real interval, never
  // manufacture a paused or offline displacement. Count exact committed walk.
  const streetMs=entry.real_ms-first.realMs,elapsed=clock.motionMs-a.motionMs;
  if(!N(streetMs)||!N(elapsed)||streetMs>elapsed||elapsed-(prev.real_ms-first.realMs)>5000)return null;
  const trace={number:a.number,resolvedAt:a.resolvedAt,start:a.motionMs,revision:a.revision,room,x:position[0],y:position[1],
   seen:prev.real_ms,worldMs:clock.worldMs,motionMs:clock.motionMs,samples,units,enteredAt:entry.world_ms,streetMs};
  return {room,x:position[0],y:position[1],vehicle:0,seen:prev.real_ms,policeTrace:JSON.stringify(trace)};
 }
 function originalGuard(id,command,version,now,originalBody,proof,extra=null){
  const e=proof.fence;
  return db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN (${e.sql}) AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)${extra?' AND ('+extra.sql+')':''} THEN ? ELSE 0 END,?)`)
   .bind(id,command.request,JSON.stringify(command),...e.bind,id,originalBody,...(extra?.bind??[]),version+1,now);
 }
 // Only the original #1269 start receipt statement may receive the same
 // actual isolated owner lease predicate; no alternative independent receipt.
 function startDb(fence,originalBody,id){
  return {prepare(sql){
   const marker=') THEN ? ELSE 0 END,?)';if(!sql.startsWith('INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN EXISTS(')||sql.split(marker).length!==2)throw Error('start-guard-source-changed');
   const next=sql.replace(marker,') AND ('+fence.sql+') AND EXISTS(SELECT 1 FROM society_entities WHERE kind=\'people\' AND entity_id=? AND body=?) THEN ? ELSE 0 END,?)');
   return {bind(...v){return db.prepare(next).bind(...v.slice(0,-2),...fence.bind,id,originalBody,...v.slice(-2))}};
  }};
 }
 async function act(request,next,command){
  if(!allowed(next)||!requestOK(command))return no('isolated-scope-or-command');
  try{
   const id=await authorize(request,next),frame=await readRoleFrame(request,next),row=await readState(db),s=row.state,x=actor(s,id);
   if(!S(id)||!frame?.ok||frame.expectedVersion!==row.version||!match(x,frame,id)||!eligibleRole(x))return no('role-frame');
   const duplicate=await get(db,'SELECT 1 ok FROM society_receipts WHERE actor=? AND request_id=?',id,command.request);if(duplicate)return no('duplicate-original-receipt');
   const originalBody=row.previous.get('people/'+id);if(typeof originalBody!=='string')return no('durable-role-missing');
   const version=row.version,clock=frame.clock;s.now=clock.worldMs;
   const input={request,env:next,s,id,version,clock,command};let proof,guard,duty;
   const commit=async()=>{
    if(!await proof.recheck()||await authorize(request,next)!==id)return no('proof-changed');
    await db.batch([guard,...writeState(db,s,version+1,row.previous)]);
    return yes({version:version+1,stage:command.op??command.type});
   };
   if(command.type==='start'){
    proof=await indoor(request,next,frame,x);if(!proof)return no('actual-station-lease-required');
    const cap=await dutyOwner.captureStart(input,D);if(!cap.ok)return no(cap.code);
    startReducer(s,id,command,proof.spot);
    const after=dutyOwner.afterStart({...input,token:cap.token},D);if(!after.ok)return no(after.code);
    guard=dutyOwner.guardOriginalStartReceipt(startDb(proof.fence,originalBody,id),{...input,handle:after.handle},D);
    if(!guard)return no('original-start-guard');x.privatePoliceService=after.nextPrivate;return await commit();
   }
   duty=await dutyOwner.currentDuty(input,D);if(!duty.ok)return no(duty.code);
   const d=duty.credential,site=policeSite(d.city,d.role);
   if(command.type==='legal'&&['reviewCall','dispatchCall'].includes(command.op)){
    proof=await indoor(request,next,frame,x);if(!proof)return no('actual-station-lease-required');
    reviewReducer(s,id,command,proof.spot);
    if(command.op==='dispatchCall'){
     const f=fieldFor(s,id,s.now);if(f?.call.number!==command.number)return no('original-dispatch-not-accepted');
     putField(x,{number:command.number,dutyStartRequest:d.startRequest,dutyStartVersion:d.startVersion,dispatchRequest:command.request,
      dispatchVersion:version+1,deskSceneRevision:proof.proof.sceneRevision,stage:'assigned'});
     const older=returnVerifier.supersedeAfterDispatch({...input,worldKey:duty.worldKey},R);if(older.ok)delete x.work.policeReturn;else if(x.work.policeReturn)return no('older-return-not-released');
    }
    guard=originalGuard(id,command,version,s.now,originalBody,proof);return await commit();
   }
   if(command.type==='legal'){
    const dispatch=await dutyOwner.readDispatchEvidence(input,D);if(!dispatch.ok)return no(dispatch.code);
    const stage=command.op==='departCall'?'assigned':command.op==='arriveCall'?'departed':'arrived',f=fieldBound(x,d,command,dispatch.receipt,stage);
    if(!f)return no('durable-field-stage');
    proof=await street(request,next,frame,x);if(!proof)return no('actual-current-street-proof-required');
    if(proof.proof.exitPlot!==site.plot||proof.proof.exitSeq<=f.deskSceneRevision||proof.proof.exitVersion<f.dispatchVersion)return no('actual-after-dispatch-exit-required');
    if(command.op==='arriveCall'&&!await walkedSince(frame,id,f.departure,proof.proof))return no('actual-field-walk-required');
    if(command.op==='resolveCall'&&(proof.proof.sceneRevision<f.arrival.sceneRevision||proof.proof.topologyHash!==f.arrival.topologyHash||proof.proof.staticMapRevision!==f.arrival.staticMapRevision))return no('actual-arrival-required');
    const before={...input,worldKey:duty.worldKey,spot:proof.spot};
    const cap=command.op==='resolveCall'?returnVerifier.capture(before,R):null;
    if(cap&&!cap.ok)return no(cap.code);
    fieldReducer(s,id,command,proof.spot,clock);
    if(command.op==='departCall')putField(x,{...f,stage:'departed',departure:stageReceipt(proof)});
    else if(command.op==='arriveCall')putField(x,{...f,stage:'arrived',arrival:stageReceipt(proof)});
    else {
     const resolved=returnVerifier.afterResolve({...before,token:cap.token},R);if(!resolved.ok)return no(resolved.code);
     x.work.policeReturn={...resolved.anchor,dutyStartRequest:d.startRequest,dutyStartVersion:d.startVersion,isolatedResolveMotion:stageReceipt(proof)};
     putField(x,{...f,stage:'resolved',resolution:command.request});
    }
    guard=originalGuard(id,command,version,s.now,originalBody,proof);return await commit();
   }
   const resolved=await dutyOwner.readResolveEvidence(input,D);if(!resolved.ok)return no(resolved.code);
   proof=await indoor(request,next,frame,x);if(!proof)return no('actual-same-station-return-lease-required');
   const spot=await actualReturnTrace(frame,x,proof,clock);if(!spot)return no('actual-return-walk-chain-required');
   const complete=returnVerifier.prepareCompletion({...input,worldKey:duty.worldKey,spot,realNow:Date.now()},R);
   if(!complete.ok)return no(complete.code);
   pulseReducer(s,id,command,proof.spot);
   delete x.work.policeReturn;x.privatePoliceService=complete.nextPrivate;
   if(x.privatePoliceService.isolatedFieldV1)x.privatePoliceService.isolatedFieldV1={...x.privatePoliceService.isolatedFieldV1,stage:'returned'};
   const extra={sql:`EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=? AND world_ms=? AND delta=0 AND json_extract(command,'$.type')='legal' AND json_extract(command,'$.op')='resolveCall')`,
    bind:[id,resolved.receipt.request_id,resolved.receipt.version,resolved.receipt.world_ms]};
   guard=originalGuard(id,command,version,s.now,originalBody,proof,extra);return await commit();
  }catch{return no('isolated-original-transaction-rejected')}
 }
 return Object.freeze({act});
}
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
