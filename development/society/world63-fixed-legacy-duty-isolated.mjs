// Isolated fixed legacy NPC duty claim and actual receipt-based arrival.
// Uses the one original motion ledger, canonical registered legacy identity
// and existing public duty/appointment owner. No formal actor or dispatch grant.
import {readFormalPublicDutyPlan,readFormalPublicDutyStatus,issueFormalPublicAttendance,formalPublicDutyAuthority as D} from './world63-formal-public-duty.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {fixedLegacyFixtureAuthority,fixedLegacyMark} from './world63-fixed-legacy-motion-fixture.mjs';
const MARK='isolated-formal-interior-owner-v1',T='world63_formal_interior_frame_v1',C='isolated_fixed_legacy_patrol_v1';
const N=v=>Number.isSafeInteger(v)&&v>=0,S=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v,H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&a.every((v,i)=>v===b[i]);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const deny=code=>({ok:false,code,formalDispatch:false,formalMutationEligible:false});
const fit=(env,db)=>env?.XILE_DB===db&&env.WORLD63_FORMAL_INTERIOR_FIXTURE===MARK&&env.WORLD63_FIXED_LEGACY_FIXTURE===fixedLegacyMark;
const qValid=q=>q&&N(q.index)&&q.index<3780&&Math.floor(q.index/5)%12===1&&[0,2].includes(q.index%5)&&
 S(q.epochId)&&N(q.epochAt)&&N(q.expectedWorldVersion)&&N(q.worldMs);
const planOK=(p,q)=>p?.ok===true&&p.formalSource===true&&p.registeredIdentityVerified===true&&p.membershipAssociated===true&&p.appointmentVerified===true&&
 p.scheduled===true&&p.sector===1&&p.roleKey==='base:'+q.index%5&&p.city===Math.floor(q.index/60)&&
 S(p.registeredCid)&&N(p.registeredGeneration)&&p.registeredGeneration>0&&S(p.assignmentId)&&N(p.shiftStart)&&N(p.shiftEnd)&&p.shiftStart<=q.worldMs&&p.shiftEnd>q.worldMs;
const point=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isSafeInteger);
const legalStreet=(map,p)=>point(p)&&!!map.at(...p)&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(map.at(...p),...p)!=='road';
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),b=>b.toString(16).padStart(2,'0')).join('');
// Explicit synthetic origin placement of an ALREADY registered/appointed
// fixed member, before actual approach walk. Not evidence of arrival.
export async function seedIsolatedFixedOrigin({env,db,query:q,map,topologyHash,staticMapRevision,requestId,approveIndex},authority){
 if(authority!==fixedLegacyFixtureAuthority||!fit(env,db)||!qValid(q)||approveIndex!==q.index||!H(topologyHash)||!H(staticMapRevision)||!S(requestId))return deny('isolated-origin-authority');
 try{
  const plan=await readFormalPublicDutyPlan(db,q,D);if(!planOK(plan,q))return deny('existing-duty-unverified');
  const space=workplaceSpace(map,'district-'+plan.city+'-1',1),pt=space?.entrance.approach;
  if(!space||space.room!==plan.room||!legalStreet(map,pt)||eq(pt,space.entrance.position))return deny('actual-fixture-origin-unmapped');
  const index=String(q.index),originReceipt='legacy-duty-origin:'+plan.assignmentId;
  const payload=await sha(['isolated-fixed-origin-v1',q.epochId,q.epochAt,index,plan.registeredCid,plan.registeredGeneration,q.expectedWorldVersion,topologyHash,staticMapRevision,pt,originReceipt]);
  const now=Date.now();
  await db.prepare(`INSERT INTO world63_formal_motion_receipts(epoch_id,epoch_at,subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,topology_hash,x0,y0,x,y,source_receipt,payload_hash)
   VALUES(?,?,'legacy-npc',?,?,?,?,-1,'legacy-duty-scene-anchor',?,?,?,?,?,?,?,?,?,?)`).bind(
   q.epochId,q.epochAt,index,plan.registeredCid,plan.registeredGeneration,requestId,q.expectedWorldVersion,q.worldMs,now,topologyHash,...pt,...pt,originReceipt,payload).run();
  return {ok:true,formalArrival:false,formalDispatch:false,formalMutationEligible:false,privateOnly:true,
   subject:{kind:'legacy-npc',key:index,cid:plan.registeredCid,generation:plan.registeredGeneration,originReceipt}};
 }catch{return deny('original-ledger-origin-rejected')}
}
export function createIsolatedFixedPatrol({env,db,authority,schedulerCapability,approvedIndex,interiorOwner}={}){
 if(authority!==fixedLegacyFixtureAuthority||!fit(env,db)||typeof schedulerCapability!=='symbol'||!N(approvedIndex)||
  typeof interiorOwner?.readLegacyNpcEvidence!=='function'||typeof interiorOwner?.verifyIsolatedEvidence!=='function'||typeof interiorOwner?.makeIsolatedFence!=='function')return null;
 const allowed=(cap,next,q)=>cap===schedulerCapability&&next===env&&fit(next,db)&&qValid(q)&&q.index===approvedIndex;
 async function proofFor(q){
  const plan=await readFormalPublicDutyPlan(db,q,D);if(!planOK(plan,q))return null;
  const proof=await interiorOwner.readLegacyNpcEvidence(schedulerCapability,env,String(q.index));
  if(!proof||proof.scope!==MARK||proof.kind!=='isolated-authoritative-interior-lease-v1'||proof.formalMutationEligible!==false||!proof.arrivalVerified||!proof.ownerLeaseHeld||
   proof.subjectKind!=='legacy-npc'||proof.subjectKey!==String(q.index)||proof.cid!==plan.registeredCid||proof.generation!==plan.registeredGeneration||
   proof.epochId!==q.epochId||proof.epochAt!==q.epochAt||proof.worldVersion!==q.expectedWorldVersion||proof.worldMs!==q.worldMs||
   proof.plotId!=='district-'+plan.city+'-1'||proof.room!==plan.room||proof.stationId!==plan.siteId||!eq(proof.position,plan.station)||
   !await interiorOwner.verifyIsolatedEvidence(proof,env))return null;
  const fence=interiorOwner.makeIsolatedFence(proof,env);if(fence?.scope!==MARK||fence.formalMutationEligible!==false)return null;
  return {plan,proof,fence};
 }
 const currentView=(q,v,scene)=>({source:'authoritative-scene',committed:true,collisionVerified:true,epochId:q.epochId,epochAt:q.epochAt,
  worldVersion:q.expectedWorldVersion,worldMs:q.worldMs,populationReference:v.plan.populationReference,cid:v.plan.registeredCid,generation:v.plan.registeredGeneration,
  assignmentId:v.plan.assignmentId,siteId:v.plan.siteId,city:v.plan.city,room:v.plan.room,receiptId:v.proof.receiptId,sceneRevision:v.proof.sceneRevision,position:v.proof.position.slice(),...(scene??{})});
 async function actualArrival(q,v){
  // Only current actual contiguous final room-local movement receipts. All
  // immutable frames were checked by original scene and motion guards.
  const rows=(await db.prepare(`SELECT f.* FROM ${T} f JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)
   WHERE f.epoch_id=? AND f.epoch_at=? AND f.subject_kind='legacy-npc' AND f.subject_key=? AND f.cid=? AND f.generation=? AND f.expected_seq<? AND f.topology_hash=? AND f.static_map_revision=?
    AND r.payload_hash=f.payload_hash ORDER BY f.expected_seq DESC LIMIT 65`).bind(q.epochId,q.epochAt,String(q.index),v.proof.cid,v.proof.generation,v.proof.sceneRevision,v.proof.topologyHash,v.proof.staticMapRevision).all()).results;
  if(rows[0]?.request_id!==v.proof.receiptId||rows[0]?.operation!=='lease'||rows[0]?.lease_id!==v.proof.ownerLeaseId)return null;
  let current=rows[0],walk=[];
  for(const r of rows.slice(1)){
   if(r.expected_seq+1!==current.expected_seq||current.prior_receipt!==r.request_id||r.plot_id!==v.proof.plotId||r.room_after!==v.plan.room||
    r.world_version>q.expectedWorldVersion||r.role_revision!==rows[0].role_revision||r.world_ms>q.worldMs)break;
   if(r.operation==='walk'){
    if(r.room_before!==v.plan.room||r.station_id!==v.plan.siteId||!eq([r.to_x,r.to_y],[current.from_x,current.from_y])||distance([r.from_x,r.from_y],[r.to_x,r.to_y])>64)break;
    walk.unshift(r);
   }else if(r.operation!=='hold'&&r.operation!=='release')break;
   current=r;
   if(walk.length&&distance([walk[0].from_x,walk[0].from_y],v.plan.station)>2)break;
  }
  if(!walk.length||!eq([walk.at(-1).to_x,walk.at(-1).to_y],v.plan.station))return null;
  const points=[[walk[0].from_x,walk[0].from_y],...walk.map(w=>[w.to_x,w.to_y])];
  if(points.length<2||!eq(points.at(-1),v.plan.station))return null;
  const walked=points.slice(1).reduce((l,b,i)=>l+distance(points[i],b),0),fromWorldMs=walk[0].world_ms;
  if(!N(fromWorldMs)||fromWorldMs>=q.worldMs||walked<=1||!await interiorOwner.verifyIsolatedEvidence(v.proof,env))return null;
  return currentView(q,v,{pathVerified:true,mode:'walk',points,from:points[0],walked,fromWorldMs});
 }
 async function attendance(cap,next,q){
  if(!allowed(cap,next,q))return deny('isolated-scheduler');
  const v=await proofFor(q);if(!v)return deny('actual-station-lease-required');
  const motion=await actualArrival(q,v);if(!motion)return deny('actual-indoor-arrival-chain-required');
  // Original public-duty owner independently checks actual route geometry,
  // assignment, schedule and formal durable event proof. Isolated DB ONLY.
  const r=await issueFormalPublicAttendance(db,{...q,duty:'on-duty',motionReceiptId:v.proof.receiptId},{readVerifiedMotion:async target=>
   target.receiptId===v.proof.receiptId&&target.cid===motion.cid&&target.generation===motion.generation&&
   await interiorOwner.verifyIsolatedEvidence(v.proof,env)?motion:null},D);
  return r.ok?{ok:true,attendanceConfirmed:r.attendanceConfirmed===true,formalDispatch:false,formalMutationEligible:false}:deny(r.code??'original-attendance-rejected');
 }
 async function offDuty(cap,next,q){
  if(!allowed(cap,next,q)||typeof interiorOwner.readLegacyDepartureEvidence!=='function'||typeof interiorOwner.verifyLegacyDeparture!=='function')return deny('isolated-scheduler');
  const plan=await readFormalPublicDutyPlan(db,q,D);
  if(!plan?.ok||!plan.formalSource||!plan.appointmentVerified||!plan.registeredIdentityVerified||plan.scheduled!==false||plan.sector!==1||plan.roleKey!=='base:'+q.index%5)return deny('existing-off-shift-appointment-required');
  const proof=await interiorOwner.readLegacyDepartureEvidence(schedulerCapability,env,String(q.index));
  if(!proof||proof.kind!=='isolated-actual-fixed-departure-v1'||proof.formalMutationEligible!==false||proof.ownerLeaseHeld!==false||proof.subjectKind!=='legacy-npc'||proof.subjectKey!==String(q.index)||proof.cid!==plan.registeredCid||proof.generation!==plan.registeredGeneration||proof.epochId!==q.epochId||proof.epochAt!==q.epochAt||proof.worldVersion!==q.expectedWorldVersion||proof.worldMs!==q.worldMs||proof.plotId!=='district-'+plan.city+'-1'||proof.room!==plan.room||proof.stationId!==plan.siteId||distance(proof.position,plan.station)<16||!await interiorOwner.verifyLegacyDeparture(proof,env))return deny('actual-departure-proof-required');
  const rows=(await db.prepare(`SELECT f.* FROM ${T} f JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)
   WHERE f.epoch_id=? AND f.epoch_at=? AND f.subject_kind='legacy-npc' AND f.subject_key=? AND f.cid=? AND f.generation=? AND f.expected_seq<? AND f.topology_hash=? AND f.static_map_revision=? AND r.payload_hash=f.payload_hash ORDER BY f.expected_seq DESC LIMIT 65`).bind(q.epochId,q.epochAt,String(q.index),proof.cid,proof.generation,proof.sceneRevision,proof.topologyHash,proof.staticMapRevision).all()).results;
  if(rows[0]?.request_id!==proof.receiptId)return deny('actual-departure-chain-required');
  let nextFrame=null,walk=[];
  for(const r of rows){
   if(r.plot_id!==proof.plotId||r.room_after!==plan.room||r.room_before!==plan.room||r.world_version>q.expectedWorldVersion||r.role_revision!==rows[0].role_revision||r.world_ms>q.worldMs||nextFrame&&(r.expected_seq+1!==nextFrame.expected_seq||nextFrame.prior_receipt!==r.request_id||!eq([r.to_x,r.to_y],[nextFrame.from_x,nextFrame.from_y])))break;
   if(r.operation==='walk'){
    if(r.station_id!=='exit'||distance([r.from_x,r.from_y],[r.to_x,r.to_y])>64)break;
    walk.unshift(r);
   }else if(r.operation!=='hold'&&r.operation!=='release')break;
   nextFrame=r;
   if(walk.length&&eq([walk[0].from_x,walk[0].from_y],plan.station))break;
  }
  if(!walk.length||!eq([walk[0].from_x,walk[0].from_y],plan.station)||!eq([walk.at(-1).to_x,walk.at(-1).to_y],proof.position))return deny('actual-station-to-exit-path-required');
  const points=[plan.station,...walk.map(r=>[r.to_x,r.to_y])],walked=points.slice(1).reduce((n,b,i)=>n+distance(points[i],b),0),fromWorldMs=walk[0].world_ms;
  if(!N(fromWorldMs)||fromWorldMs>=q.worldMs||!await interiorOwner.verifyLegacyDeparture(proof,env))return deny('departure-frame-stale');
  const motion=currentView(q,{plan,proof},{pathVerified:true,mode:'walk',points,from:points[0],walked,fromWorldMs});
  const result=await issueFormalPublicAttendance(db,{...q,duty:'off-duty',motionReceiptId:proof.receiptId},{readVerifiedMotion:async target=>
   target.receiptId===proof.receiptId&&target.cid===proof.cid&&target.generation===proof.generation&&await interiorOwner.verifyLegacyDeparture(proof,env)?motion:null},D);
  return result.ok?{ok:true,formalDispatch:false,formalMutationEligible:false,offDutyConfirmed:result.member?.current?.attendance?.duty==='off-duty'}:deny(result.code??'original-off-duty-rejected');
 }
 async function dutyStatus(q,v){
  return readFormalPublicDutyStatus(db,{...q,motionReceiptId:v.proof.receiptId},{readVerifiedMotion:async target=>
   target.receiptId===v.proof.receiptId&&await interiorOwner.verifyIsolatedEvidence(v.proof,env)?currentView(q,v):null},D);
 }
 async function claim(cap,next,q,claimId){
  if(!allowed(cap,next,q)||!S(claimId))return deny('isolated-scheduler');
  const v=await proofFor(q);if(!v)return deny('actual-station-lease-required');
  const status=await dutyStatus(q,v);if(!status.confirmedOnDuty||status.dispatchEligible!==false)return deny('actual-existing-duty-unverified');
  const {plan,proof,fence}=v;
  try{
   if(!await interiorOwner.verifyIsolatedEvidence(proof,env))return deny('station-proof-changed');
   const r=await db.prepare(`INSERT INTO ${C}(claim_id,epoch_id,epoch_at,source_key,cid,generation,assignment_id,role_key,city,station_id,shift_start,shift_end,start_receipt,start_scene_revision,active,end_receipt) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,NULL WHERE ${fence.sql}`)
    .bind(claimId,q.epochId,q.epochAt,String(q.index),proof.cid,proof.generation,plan.assignmentId,plan.roleKey,plan.city,plan.siteId,plan.shiftStart,plan.shiftEnd,proof.receiptId,proof.sceneRevision,...fence.bind).run();
   return r?.meta?.changes===1?{ok:true,formalDispatch:false,formalMutationEligible:false}:deny('claim-fence');
  }catch{return deny('exclusive-claim-conflict')}
 }
 async function release(cap,next,q,claimId){
  if(!allowed(cap,next,q)||!S(claimId))return deny('isolated-scheduler');
  const v=await proofFor(q);if(!v)return deny('actual-same-station-lease-required');
  const status=await dutyStatus(q,v);if(!status.confirmedOnDuty)return deny('actual-duty-unverified');
  const c=await get(db,`SELECT * FROM ${C} WHERE claim_id=? AND active=1 AND epoch_id=? AND epoch_at=? AND source_key=? AND cid=? AND generation=?`,claimId,q.epochId,q.epochAt,String(q.index),v.proof.cid,v.proof.generation);
  if(!c||c.assignment_id!==v.plan.assignmentId||c.shift_start!==v.plan.shiftStart||c.shift_end!==v.plan.shiftEnd||c.station_id!==v.plan.siteId||v.proof.sceneRevision<=c.start_scene_revision)return deny('same-patrol-unverified');
  const rows=(await db.prepare(`SELECT f.* FROM ${T} f JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)
   WHERE f.epoch_id=? AND f.epoch_at=? AND f.subject_kind='legacy-npc' AND f.subject_key=? AND f.cid=? AND f.generation=? AND f.expected_seq>=? AND f.expected_seq<? AND f.topology_hash=? AND f.static_map_revision=? AND r.payload_hash=f.payload_hash ORDER BY f.expected_seq LIMIT 257`)
   .bind(q.epochId,q.epochAt,String(q.index),v.proof.cid,v.proof.generation,c.start_scene_revision,v.proof.sceneRevision,v.proof.topologyHash,v.proof.staticMapRevision).all()).results;
  if(rows.length!==v.proof.sceneRevision-c.start_scene_revision||rows.length>256||rows[0]?.prior_receipt!==c.start_receipt||rows.at(-1)?.request_id!==v.proof.receiptId)return deny('immutable-return-chain');
  let exit=false,walks=0,entered=false,prior=c.start_receipt;
  for(const r of rows){
   if(r.prior_receipt!==prior||r.plot_id!==v.proof.plotId)return deny('same-venue-return-chain');prior=r.request_id;
   if(r.operation==='exit'&&!exit&&!entered)exit=true;
   else if(r.operation==='patrol-step'&&exit&&!entered&&r.room_before==='street'&&r.room_after==='street')walks++;
   else if(r.operation==='enter'&&exit&&walks>=2&&!entered)entered=true;
   else if(['enter','exit','patrol-step'].includes(r.operation))return deny('bad-patrol-order');
  }
  if(!exit||walks<2||!entered||!await interiorOwner.verifyIsolatedEvidence(v.proof,env))return deny('actual-patrol-return-required');
  const r=await db.prepare(`UPDATE ${C} SET active=0,end_receipt=? WHERE claim_id=? AND active=1 AND start_receipt=? AND end_receipt IS NULL AND (${v.fence.sql})`)
   .bind(v.proof.receiptId,claimId,c.start_receipt,...v.fence.bind).run();
  return r?.meta?.changes===1?{ok:true,formalDispatch:false,formalMutationEligible:false}:deny('exclusive-release-conflict');
 }
 return Object.freeze({attendance,offDuty,claim,release});
}
