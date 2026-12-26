// Formal fixed public-service source -> actual appointment -> schedule intent ->
// committed authoritative scene receipt -> durable POP attendance event.
// Internal owner ONLY. No public handler, generated CID, payroll, dispatch,
// assumed residence or synthetic position source. No schema beyond national
// registry's existing durable/event/authority-proof tables is introduced.
import {readLegacyNpcRegistryIdentity,legacyNpcRegistryAuthority} from './world63-pop-formal-legacy-registry.mjs';
import {readFormalPopMember,formalPopEventProofDescriptor,appendFormalPopEvent,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {address,jobAt,fixedWorkers} from '../../site/city2d-jobs.js';
import {identity,routinePhase,delayAt,second} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceSceneMap} from './world63-workplace-space.mjs';
import {blocker} from '../../site/city2d-geometry.js';

export const formalPublicDutyAuthority=Symbol('formal public occupation owner: actual unit and scene evidence');
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const pos=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const samePoint=(a,b)=>pos(a)&&pos(b)&&a[0]===b[0]&&a[1]===b[1];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),x=>x.toString(16).padStart(2,'0')).join('');
const no=code=>({ok:false,code,writes:0,attendanceConfirmed:false,authorizesPay:false,authorizesDispatch:false});
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const roles={0:new Set([1,2]),1:new Set([0,2])};
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const scope=q=>q&&nat(q.index)&&q.index<fixedWorkers&&q.index!==32&&key(q.epochId)&&nat(q.epochAt)&&positive(q.expectedWorldVersion)&&nat(q.worldMs)&&q.worldMs>=q.epochAt;
const active=n=>n&&typeof n==='object'&&!n.deceased&&!['deceased','incapacitated'].includes(n.lifeStatus)&&!n.incident&&
 !['custody','criminalHold','sentence'].includes(n.armory?.case?.stage);
const staffSQL=`SELECT count(*) AS conflicts FROM json_each(?) j LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=j.value
 WHERE j.type<>'text' OR p.entity_id IS NULL OR json_type(p.body,'$.role') IS NOT 'integer' OR json_extract(p.body,'$.role')=?`;
const readSourceSQL=`SELECT w.version,w.body worldBody,n.entity_id sourceKey,n.revision sourceRevision,n.body npcBody,
 f.entity_id firmKey,f.revision firmRevision,f.body firmBody,e.request_id epochId,e.world_ms epochAt
 FROM society_world w JOIN society_entities n ON n.kind='npcs' AND n.entity_id=?
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=? CROSS JOIN (${epochSQL}) e
 WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?
 AND e.request_id=? AND e.world_ms=? AND n.revision BETWEEN 0 AND w.version AND f.revision BETWEEN 0 AND w.version`;

function mapFromWorld(world){
 if(!world||typeof world!=='object'||world.format!==2)return null;
 const map=expand(region(simulate(0)),0,()=>{});
 map.syncWorks(world.works??{});map.syncSites(world.development??{});
 return map;
}
async function inspect(db,q){
 if(!scope(q))return null;
 const firmIndex=Math.floor(q.index/5),city=Math.floor(firmIndex/12),sector=firmIndex%12,role=q.index%5;
 if(!roles[sector]?.has(role))return null;
 const r=await get(db,readSourceSQL,String(q.index),String(firmIndex),q.expectedWorldVersion,q.worldMs,q.epochId,q.epochAt);
 const world=parse(r?.worldBody),n=parse(r?.npcBody),f=parse(r?.firmBody);
 if(!r||r.sourceKey!==String(q.index)||r.firmKey!==String(firmIndex)||!nat(r.sourceRevision)||!nat(r.firmRevision)||
  !active(n)||!world||!nat(world.tick)||!f||f.city!==city||f.sector!==sector||f.open!==true||f.sealed||f.publicOffice||
  !Array.isArray(f.staff)||!jobAt(f,role)||n.knockedOutUntil>q.worldMs||n.coverUntil>world.tick&&n.coverRole!==role)return null;
 const occupied=await get(db,staffSQL,JSON.stringify(f.staff),role);
 if(occupied?.conflicts!==0)return null;
 const formal=await readLegacyNpcRegistryIdentity(db,{epochId:q.epochId,epochAt:q.epochAt,index:q.index},legacyNpcRegistryAuthority);
 if(!formal?.formalIdentityVerified||formal.sourceKey!==r.sourceKey||formal.sourceRevision!==r.sourceRevision||formal.addedPopulation!==0)return null;
 const map=mapFromWorld(world),plotId=address(city,sector).id,space=map&&workplaceSpace(map,plotId,1),roleKey='base:'+role;
 // Exactly one actual staff station from existing verified layout; no guessed site id.
 const sites=space?.stations?.filter(s=>s.key==='base-'+role&&s.roles?.includes(roleKey))??[];
 const station=sites[0];
 if(!space||space.city!==city||space.sector!==sector||space.room!==plotId+':1'||sites.length!==1||!key(station.id)||!pos(station.position))return null;
 const actor=identity('civic-'+q.index);
 if(!actor||actor.index!==q.index||actor.firm!==firmIndex||actor.city!==city)return null;
 const schedule=routinePhase(actor,q.worldMs,delayAt(world.routines?.[actor.id],q.worldMs));
 // This is the existing authored roster's time window, not proof of arrival.
 const scheduled=schedule?.index===1,shiftStart=scheduled?Math.round(q.worldMs-(schedule.time-63)*second):null;
 const shiftEnd=scheduled?Math.round(q.worldMs+schedule.remainingMs):null;
 if(scheduled&&(!nat(shiftStart)||!nat(shiftEnd)||shiftStart>q.worldMs||shiftEnd<=q.worldMs))return null;
 const employerId='formal-unit:'+await hash([q.epochId,q.epochAt,r.firmKey]);
 const assignmentId='formal-fixed-job:'+await hash([q.epochId,q.epochAt,r.sourceKey,formal.registeredCid,formal.registeredGeneration,employerId,roleKey]);
 const m=await get(db,`SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='legacy-npc' AND source_key=? AND cid=? AND generation=?`,q.epochId,q.epochAt,r.sourceKey,formal.registeredCid,formal.registeredGeneration);
 const member=positive(m?.ordinal)?await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:m.ordinal},formalPopDurableAuthority):null;
 if(m&&(!member?.materialized||member.sourceKind!=='legacy-npc'||member.registeredCid!==formal.registeredCid||member.registeredGeneration!==formal.registeredGeneration))return null;
 const head=await get(db,`SELECT 1 ok FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND e.request_id=? AND e.world_ms=?`,q.expectedWorldVersion,q.worldMs,q.epochId,q.epochAt);
 if(head?.ok!==1)return null;
 return {map,r,world,formal,member,city,sector,role,roleKey,employerId,assignmentId,siteId:station.id,room:space.room,station:station.position.slice(),plotId,scheduled,shiftStart,shiftEnd};
}
function planView(x){
 return {ok:true,formalSource:true,registeredIdentityVerified:true,membershipAssociated:!!x.member,
  populationReference:x.member?.populationReference??null,ordinal:x.member?.ordinal??null,registeredCid:x.formal.registeredCid,registeredGeneration:x.formal.registeredGeneration,
  employerId:x.employerId,assignmentId:x.assignmentId,city:x.city,sector:x.sector,roleKey:x.roleKey,siteId:x.siteId,room:x.room,station:x.station,
  appointmentVerified:appointmentMatches(x),scheduled:x.scheduled,shiftStart:x.shiftStart,shiftEnd:x.shiftEnd,scheduleSource:'existing-fixed-npc-routine-window',
  attendanceConfirmed:false,authorizesPay:false,authorizesDispatch:false,addedPopulation:0,writes:0};
}
export async function readFormalPublicDutyPlan(db,q,authority){
 if(authority!==formalPublicDutyAuthority)return no('server-authority-required');
 try{const p=await inspect(db,q);return p?planView(p):no('formal-unit-role-identity-or-site-unverified')}catch{return no('formal-duty-read-unavailable')}
}
function appointmentMatches(p){
 const a=p.member?.current?.occupation;
 return a?.employerId===p.employerId&&a.assignmentId===p.assignmentId&&a.roleKey===p.roleKey&&a.sector===p.sector;
}
async function issueProof(db,q,p,event){
 const d=await formalPopEventProofDescriptor(event,formalPopDurableAuthority);
 if(!d)return no('formal-event-descriptor-invalid');
 const sql=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,?
 WHERE EXISTS(SELECT 1 FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND e.request_id=? AND e.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=? AND n.revision=?)
 AND EXISTS(SELECT 1 FROM society_entities f WHERE f.kind='firms' AND f.entity_id=? AND f.revision=?)
 AND EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.source_kind='legacy-npc' AND m.source_key=? AND m.cid=? AND m.generation=? AND m.revision=?)
 ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`;
 const params=[d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain,
 q.expectedWorldVersion,q.worldMs,q.epochId,q.epochAt,p.r.sourceKey,p.r.sourceRevision,p.r.firmKey,p.r.firmRevision,
 q.epochId,q.epochAt,d.ordinal,p.r.sourceKey,d.cid,d.generation,d.expectedRevision];
 let uncertain=false;
 try{const w=await db.prepare(sql).bind(...params).run();if(w?.success===false)uncertain=true}catch{uncertain=true}
 let proof;try{proof=await get(db,`SELECT * FROM society_pop_authority_proofs WHERE epoch_id=? AND epoch_at=? AND proof_id=?`,d.epochId,d.epochAt,d.proofId)}catch{return {...no('proof-receipt-unavailable'),writes:null,receiptCommitUnknown:true}}
 if(!proof||proof.kind!==d.kind||proof.ordinal!==d.ordinal||proof.cid!==d.cid||proof.generation!==d.generation||
  proof.expected_revision!==d.expectedRevision||proof.world_version!==d.worldVersion||proof.payload_hash!==d.payloadHash||proof.authority_domain!==d.authorityDomain||
  (proof.consumed_request!==null&&proof.consumed_request!=='event:'+event.requestId))return no(uncertain?'proof-write-unconfirmed':'formal-proof-cas-or-conflict');
 const result=await appendFormalPopEvent(db,event,formalPopDurableAuthority);
 // A stale unconsumed proof is auditable and cannot authorize a different
 // revision/version/payload. Never delete, replay with changes or report paid.
 if(!result.ok)return {...result,proofPersisted:true,attendanceConfirmed:false,authorizesPay:false,authorizesDispatch:false};
 return {...result,attendanceConfirmed:event.type==='attendance'&&result.member?.current?.attendance?.duty==='on-duty',authorizesPay:false,authorizesDispatch:false,addedPopulation:0};
}
function eventBase(q,p,type,data,requestId,proofId){
 return {epochId:q.epochId,epochAt:q.epochAt,ordinal:p.member.ordinal,populationReference:p.member.populationReference,cid:p.formal.registeredCid,generation:p.formal.registeredGeneration,
  expectedRevision:p.member.overlayRevision,worldVersion:q.expectedWorldVersion,worldMs:q.worldMs,type,data,requestId,proofId};
}
export async function issueFormalPublicAppointment(db,q,authority){
 if(authority!==formalPublicDutyAuthority)return no('server-authority-required');
 try{
  const p=await inspect(db,q);if(!p)return no('formal-unit-role-identity-or-site-unverified');
  if(!p.member)return no('formal-ordinal-membership-unverified');
  if(p.member.current?.occupation)return appointmentMatches(p)?{ok:true,replayed:true,writes:0,member:p.member,attendanceConfirmed:false,authorizesPay:false,authorizesDispatch:false}:no('different-formal-appointment-exists');
  const requestId='duty-appoint:'+await hash([p.assignmentId]),proofId='duty-role:'+await hash([p.assignmentId,p.r.sourceRevision,p.r.firmRevision,q.expectedWorldVersion,p.siteId,p.member.overlayRevision]);
  const event=eventBase(q,p,'appointment',{employerId:p.employerId,sector:p.sector,roleKey:p.roleKey,assignmentId:p.assignmentId},requestId,proofId);
  return await issueProof(db,q,p,event);
 }catch{return no('formal-appointment-unavailable')}
}
function matchMotion(p,q,m,duty){
 if(!m||m.source!=='authoritative-scene'||m.committed!==true||m.pathVerified!==true||m.collisionVerified!==true||m.epochId!==q.epochId||m.epochAt!==q.epochAt||
  m.worldVersion!==q.expectedWorldVersion||m.worldMs!==q.worldMs||!nat(m.fromWorldMs)||m.fromWorldMs>=m.worldMs||m.worldMs-m.fromWorldMs>600000||m.populationReference!==p.member.populationReference||
  m.cid!==p.formal.registeredCid||m.generation!==p.formal.registeredGeneration||m.assignmentId!==p.assignmentId||m.siteId!==p.siteId||
  m.city!==p.city||m.room!==p.room||!key(m.receiptId)||m.receiptId!==q.motionReceiptId||!positive(m.sceneRevision)||
  m.mode!=='walk'||!Array.isArray(m.points)||m.points.length<2||m.points.length>64||!m.points.every(pos)||
  !samePoint(m.position,m.points.at(-1))||!samePoint(m.from,m.points[0]))return false;
 const map=workplaceSceneMap(p.map,p.plotId);
 if(!map)return false;
 let walked=0;
 // Sweep the real currently mapped interior on every short scene receipt edge.
 // The authoritative scene owner separately owns crowd/collision and clock CAS.
 for(let i=0;i<m.points.length;i++){
  const a=m.points[i],b=m.points[i-1]??a,d=dist(a,b);if(!Number.isFinite(d)||d>64)return false;walked+=d;
  const n=Math.max(1,Math.ceil(d/2));for(let k=0;k<=n;k++){const x=b[0]+(a[0]-b[0])*k/n,y=b[1]+(a[1]-b[1])*k/n;if(blocker(p.room,x,y,map,true))return false;}
 }
 if(walked<=0||walked>512||!Number.isFinite(m.walked)||Math.abs(m.walked-walked)>1e-5)return false;
 return duty==='on-duty'?p.scheduled&&dist(m.from,p.station)>1&&samePoint(m.position,p.station):
  !p.scheduled&&samePoint(m.from,p.station)&&dist(m.position,p.station)>=16;
}
// A current on-duty event alone is not an actual visible worker. Combine its
// exact formal receipt with the independent current authoritative scene owner.
// The receipt may be a stationary sample after arrival; unlike issuance, this
// read never creates a movement/attendance receipt or authorizes service/pay.
export async function readFormalPublicDutyStatus(db,q,{readVerifiedMotion}={},authority){
 if(authority!==formalPublicDutyAuthority||typeof readVerifiedMotion!=='function'||!key(q?.motionReceiptId))return no('server-motion-authority-required');
 try{
  const p=await inspect(db,q);
  if(!p||!p.member||!appointmentMatches(p)||p.member.current?.lifeState==='incapacitated')return no('formal-appointment-unverified');
  const a=p.member.current.attendance;
  const inactive=reason=>({...planView(p),reason,confirmedOnDuty:false,dispatchEligible:false});
  if(!p.scheduled||a?.duty!=='on-duty'||a.assignmentId!==p.assignmentId||a.siteId!==p.siteId||
   !key(a.proofReceipt)||!positive(a.revision)||a.revision>p.member.overlayRevision||
   !nat(a.worldMs)||a.worldMs<p.shiftStart||a.worldMs>q.worldMs)return inactive('current-attendance-unverified');
  const m=await readVerifiedMotion({epochId:q.epochId,epochAt:q.epochAt,populationReference:p.member.populationReference,
   cid:p.formal.registeredCid,generation:p.formal.registeredGeneration,assignmentId:p.assignmentId,siteId:p.siteId,receiptId:q.motionReceiptId,expectedWorldVersion:q.expectedWorldVersion,worldMs:q.worldMs});
  if(!m||m.source!=='authoritative-scene'||m.committed!==true||m.collisionVerified!==true||m.epochId!==q.epochId||m.epochAt!==q.epochAt||
   m.worldVersion!==q.expectedWorldVersion||m.worldMs!==q.worldMs||m.populationReference!==p.member.populationReference||
   m.cid!==p.formal.registeredCid||m.generation!==p.formal.registeredGeneration||m.assignmentId!==p.assignmentId||
   m.siteId!==p.siteId||m.city!==p.city||m.room!==p.room||m.receiptId!==q.motionReceiptId||!positive(m.sceneRevision)||!samePoint(m.position,p.station))
   return inactive('current-scene-unverified');
  return {...planView(p),attendanceConfirmed:true,confirmedOnDuty:true,dispatchEligible:false,
   private:true,proofReceipt:a.proofReceipt,attendanceRevision:a.revision,sceneRevision:m.sceneRevision};
 }catch{return no('formal-duty-status-unavailable')}
}
// Read actual committed movement by id through a trusted server motion owner.
// This function does NOT accept client-supplied coordinates, modeled routines,
// test authority grants, caller-created receipts or a browser transport.
export async function issueFormalPublicAttendance(db,q,{readVerifiedMotion}={},authority){
 if(authority!==formalPublicDutyAuthority||typeof readVerifiedMotion!=='function'||!['on-duty','off-duty'].includes(q?.duty)||!key(q?.motionReceiptId))return no('server-motion-authority-required');
 try{
  const p=await inspect(db,q);if(!p||!p.member||!appointmentMatches(p)||p.member.current?.lifeState==='incapacitated')return no('formal-appointment-unverified');
  const m=await readVerifiedMotion({epochId:q.epochId,epochAt:q.epochAt,populationReference:p.member.populationReference,
   cid:p.formal.registeredCid,generation:p.formal.registeredGeneration,assignmentId:p.assignmentId,siteId:p.siteId,receiptId:q.motionReceiptId,expectedWorldVersion:q.expectedWorldVersion,worldMs:q.worldMs});
  if(!matchMotion(p,q,m,q.duty))return no('formal-motion-or-shift-unverified');
  const current=p.member.current.attendance;
  if(current?.assignmentId===p.assignmentId&&current.siteId===p.siteId&&current.duty===q.duty){
   if(q.duty==='on-duty'&&current.worldMs<p.shiftStart)return no('prior-shift-still-open');
   return {ok:true,replayed:true,writes:0,member:p.member,attendanceConfirmed:q.duty==='on-duty',authorizesPay:false,authorizesDispatch:false,addedPopulation:0};
  }
  if(q.duty==='off-duty'&&(current?.assignmentId!==p.assignmentId||current.siteId!==p.siteId||current.duty!=='on-duty'))return no('no-verified-on-duty-to-leave');
  const requestId='duty-attend:'+await hash([p.assignmentId,q.duty,m.receiptId]);
  const proofId='duty-motion:'+await hash([p.assignmentId,p.siteId,q.duty,m.receiptId,m.sceneRevision,m.points,m.worldMs,q.expectedWorldVersion,p.member.overlayRevision]);
  const event=eventBase(q,p,'attendance',{assignmentId:p.assignmentId,siteId:p.siteId,duty:q.duty},requestId,proofId);
  return await issueProof(db,q,p,event);
 }catch{return no('formal-attendance-unavailable')}
}
