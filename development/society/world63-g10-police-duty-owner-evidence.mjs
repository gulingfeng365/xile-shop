// Police-specific consumer of the canonical authenticated role frame and the
// shared scene reader. Source-only; no route, new role, movement write or grant.
import {policeReturnV2Authority} from './world63-g10-police-return-v2.mjs';
export const policeDutyOwnerEnabled=false;
export const policeDutyOwnerAuthority=Symbol('existing authenticated police owner');
const schema='world63-police-duty-v1',dutyKey='activeDutyV1';
const n=x=>Number.isSafeInteger(x)&&x>=0,p=x=>n(x)&&x>0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&!/\s/.test(x);
const req=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const root=x=>x?.privatePoliceService===undefined?{}:obj(x.privatePoliceService)?x.privatePoliceService:null;
const actor=(s,id)=>Object.hasOwn(s?.people??{},id)?s.people[id]:null;
const deny=code=>({ok:false,code,attendanceConfirmed:false,authorizesDispatch:false});
const authority=a=>a===policeDutyOwnerAuthority;
const eq=(a,b)=>a?.uid===b?.uid&&a?.cid===b?.cid&&a?.generation===b?.generation;
const epochKey=e=>key(e?.id)&&n(e.at)?e.id+':'+e.at:null;
const clockOK=c=>c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&n(c.worldMs)&&n(c.motionMs)&&n(c.revision);
const frameOK=f=>f?.ok===true&&key(f.actor?.uid)&&key(f.actor?.cid)&&p(f.actor?.generation)&&
 p(f.expectedVersion)&&epochKey(f.epoch)&&clockOK(f.clock)&&f.clock.worldMs>=f.epoch.at;
const actorOK=(x,f,id)=>obj(x)&&eq({uid:id,cid:x.cid,generation:x.generation},f.actor);
const frameAt=(f,s,id,version,clock)=>frameOK(f)&&f.actor.uid===id&&f.expectedVersion===version&&
 actorOK(actor(s,id),f,id)&&s.now===clock?.worldMs&&clockOK(clock)&&f.clock.worldMs===clock.worldMs&&
 f.clock.motionMs===clock.motionMs&&f.clock.revision===clock.revision;
const sameFrame=(a,b)=>frameOK(a)&&frameOK(b)&&eq(a.actor,b.actor)&&epochKey(a.epoch)===epochKey(b.epoch)&&
 a.expectedVersion===b.expectedVersion&&a.clock.revision===b.clock.revision&&a.clock.rate===b.clock.rate&&
 b.clock.worldMs>=a.clock.worldMs&&b.clock.motionMs>=a.clock.motionMs;
const role=(x,f)=>x.firm===f.firm&&x.role===f.role;
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const point=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isSafeInteger);
const stageRooms={departCall:'street',arriveCall:'street',resolveCall:'street',returnStreet:'street',reviewCall:'desk',dispatchCall:'desk',returnComplete:'desk'};
const scopeMatches=(d,f,id,x)=>d?.schema===schema&&d.uid===id&&d.cid===f.actor.cid&&d.generation===f.actor.generation&&
 d.epochId===f.epoch.id&&d.epochAt===f.epoch.at&&role(x,d)&&req(d.startRequest)&&p(d.startVersion)&&n(d.startedAt)&&
 d.startedAt>=d.epochAt&&d.startVersion<=f.expectedVersion&&n(x.work?.last)&&x.work.last>=d.startedAt;

export function createPoliceDutyEvidenceOwner({readRoleFrame,policeEmployee,fieldFor,sceneReader,returnVerifier}={}){
 if([readRoleFrame,policeEmployee,fieldFor,sceneReader?.readOwnStreetEvidence,sceneReader?.verifyEvidence,
  returnVerifier?.capture,returnVerifier?.afterResolve,returnVerifier?.attendance,returnVerifier?.prepareCompletion].some(f=>typeof f!=='function'))
  throw TypeError('canonical role, shared scene and existing return verifier required');
 const starts=new WeakMap(),startWrites=new WeakMap();
 // A durable start credential records the ORIGINAL accepted shift. It is
 // not attendance, permission, motion or a dispatch lease. No legacy backfill.
 async function captureStart({request,env,s,id,version,clock,command},a){
  if(!authority(a)||command?.type!=='start'||!req(command.request))return deny('start-authority');
  const f=await readRoleFrame(request,env),x=actor(s,id);
  if(!frameAt(f,s,id,version,clock)||x.work!=null||root(x)===null||
   !n(x.firm)||!n(x.role)||x.role>4)return deny('role-or-existing-shift');
  const duplicate=await env.XILE_DB.prepare('SELECT 1 ok FROM society_receipts WHERE actor=? AND request_id=?')
   .bind(id,command.request).first();
  if(duplicate)return deny('old-receipt');
  const last=await readRoleFrame(request,env);if(!sameFrame(f,last))return deny('role-changed');
  const token={};starts.set(token,{s,x,id,frame:structuredClone(f),command:structuredClone(command),firm:x.firm,role:x.role,
   clock:structuredClone(clock),version,oldRoot:JSON.stringify(root(x))});
  return {ok:true,privateOnly:true,token,attendanceConfirmed:false,authorizesDispatch:false};
 }
 function afterStart({s,id,version,clock,command,token},a){
  if(!authority(a))return deny('start-authority');
  const t=starts.get(token);if(!t)return deny('start-capture');starts.delete(token);
  const x=actor(s,id),city=x&&policeEmployee(s,id,s.now);
  if(t.s!==s||t.x!==x||t.id!==id||version!==t.version||!frameAt(t.frame,s,id,version,clock)||
   JSON.stringify(command)!==JSON.stringify(t.command)||!role(x,t)||city==null||city*12+1!==x.firm||
   !obj(x.work)||x.work.elapsed!==0||x.work.last!==s.now||x.work.done!==false||
   JSON.stringify(root(x))!==t.oldRoot)return deny('original-start-not-accepted');
  const credential={schema,uid:id,cid:t.frame.actor.cid,generation:t.frame.actor.generation,
   epochId:t.frame.epoch.id,epochAt:t.frame.epoch.at,firm:x.firm,role:x.role,city,
   startRequest:command.request,startVersion:version+1,startedAt:s.now};
  const nextPrivate=structuredClone(root(x));nextPrivate[dutyKey]=credential;
  const handle={};startWrites.set(handle,{...t,credential:structuredClone(credential)});
  return {ok:true,privateOnly:true,nextPrivate,handle,attendanceConfirmed:false,authorizesDispatch:false};
 }
 function guardOriginalStartReceipt(db,{s,id,version,clock,command,handle},a){
  if(!authority(a))return null;
  const t=startWrites.get(handle);if(!t)return null;startWrites.delete(handle);
  const d=t.credential,x=actor(s,id);
  if(t.s!==s||t.x!==x||id!==t.id||version!==t.version||!frameAt(t.frame,s,id,version,clock)||
   JSON.stringify(command)!==JSON.stringify(t.command)||!role(x,d)||policeEmployee(s,id,s.now)!==d.city||
   x.work?.elapsed!==0||x.work?.last!==d.startedAt||JSON.stringify(root(x))!==t.oldRoot)return null;
  // This replaces only the original accepted start receipt statement, and
  // belongs in the SAME existing society_guard and writeState transaction.
  // No extra receipt, wages, authorization or independently written anchor.
  return db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN EXISTS(
   SELECT 1 FROM society_world w JOIN society_entities e ON e.kind='people' AND e.entity_id=?
    CROSS JOIN (${epochSQL}) ep
   WHERE w.singleton=1 AND w.version=? AND ep.request_id=? AND ep.world_ms=?
    AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?
    AND json_extract(e.body,'$.firm')=? AND json_extract(e.body,'$.role')=?
    AND (json_type(e.body,'$.work') IS NULL OR json_type(e.body,'$.work')='null')
    AND COALESCE(json_extract(e.body,'$.privatePoliceService'),'{}')=?
   ) THEN ? ELSE 0 END,?)`).bind(id,command.request,JSON.stringify(command),id,version,d.epochId,d.epochAt,
    d.cid,d.generation,d.firm,d.role,t.oldRoot,d.startVersion,d.startedAt);
 }
 async function currentDuty({request,env,s,id,version,clock},a){
  if(!authority(a))return deny('duty-authority');
  const f=await readRoleFrame(request,env),x=actor(s,id),d=root(x)?.[dutyKey];
  if(!frameAt(f,s,id,version,clock)||!scopeMatches(d,f,id,x)||policeEmployee(s,id,s.now)!==d.city||
   d.firm!==d.city*12+1||!n(d.startedAt))return deny('same-duty-unproven');
  const row=await env.XILE_DB.prepare(`SELECT 1 ok FROM society_world w
   JOIN society_entities e ON e.kind='people' AND e.entity_id=?
   JOIN society_receipts r ON r.actor=e.entity_id AND r.request_id=?
   JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(json_extract(e.body,'$.firm') AS TEXT)
   CROSS JOIN (${epochSQL}) ep
   WHERE w.singleton=1 AND w.version=? AND ep.request_id=? AND ep.world_ms=?
    AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?
    AND json_extract(e.body,'$.firm')=? AND json_extract(e.body,'$.role')=?
    AND json_extract(e.body,'$.privatePoliceService.activeDutyV1')=?
    AND json_type(e.body,'$.work')='object' AND json_extract(e.body,'$.work.last')=? AND json_extract(e.body,'$.work.elapsed')=?
    AND json_extract(f.body,'$.sector')=1 AND json_extract(f.body,'$.city')=? AND json_extract(f.body,'$.open')=1
    AND json_extract(f.body,'$.owner') IS NULL AND COALESCE(json_extract(f.body,'$.sealed'),0)=0
    AND COALESCE(json_extract(f.body,'$.publicOffice'),0)=0 AND COALESCE(json_extract(f.body,'$.privateOwner'),0)=0
    AND EXISTS(SELECT 1 FROM json_each(f.body,'$.staff') staff WHERE staff.type='text' AND staff.value=e.entity_id)
    AND r.version=? AND r.world_ms=? AND r.delta=0 AND json_valid(r.command)
    AND json_extract(r.command,'$.type')='start' AND json_extract(r.command,'$.request')=r.request_id
    AND NOT EXISTS(SELECT 1 FROM society_receipts later WHERE later.actor=r.actor AND later.version>r.version
      AND later.version<=w.version AND CASE WHEN json_valid(later.command) THEN
       json_extract(later.command,'$.type') IN ('start','apply','quit') ELSE 0 END)`).bind(id,d.startRequest,version,
     d.epochId,d.epochAt,d.cid,d.generation,d.firm,d.role,JSON.stringify(d),x.work.last,x.work.elapsed,d.city,d.startVersion,d.startedAt).first();
  if(row?.ok!==1)return deny('start-receipt-unproven');
  const final=await readRoleFrame(request,env);if(!sameFrame(f,final))return deny('duty-changed');
  return {ok:true,privateOnly:true,credential:structuredClone(d),worldKey:epochKey(f.epoch),frame:f,
   attendanceConfirmed:false,authorizesDispatch:false};
 }
 async function originalDispatchReceipt(db,duty,s,id,number){
  const f=fieldFor(s,id,s.now),c=f?.call,d=c?.dispatch,x=actor(s,id),q=duty.credential;
  if(!duty.ok||!p(number)||c?.number!==number||d?.actor!==id||!n(d.dispatchAt)||d.dispatchAt<q.startedAt||
   !Array.isArray(d.actorScope)||d.actorScope.length!==2||d.actorScope[0]!==q.generation||d.actorScope[1]!==q.cid||!role(x,q))return null;
  const {results}=await db.prepare(`SELECT request_id,version,world_ms FROM society_receipts
   WHERE actor=? AND delta=0 AND world_ms=? AND version BETWEEN ? AND ?
    AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='legal' AND json_extract(command,'$.op')='dispatchCall'
     AND json_extract(command,'$.number')=? AND json_extract(command,'$.request')=request_id ELSE 0 END LIMIT 2`)
   .bind(id,d.dispatchAt,q.startVersion,duty.frame.expectedVersion,number).all();
  return results.length===1&&req(results[0].request_id)?results[0]:null;
 }
 async function originalResolveReceipt(db,duty,s,id){
  const x=actor(s,id),r=x?.work?.policeReturn,q=duty.credential;
  if(!duty.ok||!obj(r)||r.contract!=='world63-police-return-v2'||r.worldKey!==duty.worldKey||
   r.dutyStartRequest!==q.startRequest||r.dutyStartVersion!==q.startVersion||r.firm!==q.firm||r.role!==q.role||
   !Array.isArray(r.scope)||r.scope.length!==2||r.scope[0]!==q.generation||r.scope[1]!==q.cid||
   !req(r.resolution)||!p(r.number)||!n(r.resolvedAt)||r.resolvedAt<q.startedAt)return null;
  return await db.prepare(`SELECT request_id,version,world_ms FROM society_receipts
   WHERE actor=? AND request_id=? AND delta=0 AND world_ms=? AND version BETWEEN ? AND ?
    AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='legal' AND json_extract(command,'$.op')='resolveCall'
     AND json_extract(command,'$.number')=? AND json_extract(command,'$.request')=request_id ELSE 0 END`)
   .bind(id,r.resolution,r.resolvedAt,q.startVersion,duty.frame.expectedVersion,r.number).first();
 }
 async function stageEvidence(input,op,a){
  if(!authority(a)||!Object.hasOwn(stageRooms,op))return deny('stage-authority');
  const duty=await currentDuty(input,a);if(!duty.ok)return duty;
  const {request,env,s,id,command,spot}=input,room=stageRooms[op];
  if(['departCall','arriveCall','resolveCall'].includes(op)&&
    !await originalDispatchReceipt(env.XILE_DB,duty,s,id,command?.number))return deny('dispatch-receipt-unproven');
  if(['returnStreet','returnComplete'].includes(op)&&
    !await originalResolveReceipt(env.XILE_DB,duty,s,id))return deny('resolve-receipt-unproven');
  // The current shared reader has ONLY an approved-test street read
  // contract; never reinterpret that proof as a formal mutation credential.
  if(room==='desk')return deny('formal-indoor-scene-proof-unavailable');
  const evidence=await sceneReader.readOwnStreetEvidence(request,env);
  if(!evidence||!await sceneReader.verifyEvidence(evidence,request,env))return deny('current-motion-proof-unavailable');
  const f=duty.frame;
  if(evidence.uid!==id||evidence.cid!==f.actor.cid||evidence.generation!==f.actor.generation||
   evidence.epochId!==f.epoch.id||evidence.epochAt!==f.epoch.at||evidence.worldVersion!==f.expectedVersion||
   evidence.room!=='street'||!point(evidence.position)||spot?.room!=='street'||
   evidence.position[0]!==spot.x||evidence.position[1]!==spot.y)return deny('current-motion-scope-mismatch');
  if(evidence.kind==='test-street-motion-receipt-v1'||evidence.scope==='approved-test-only'||
   evidence.formalMutationEligible!==true||evidence.ownerLeaseHeld!==true)return deny('motion-test-only-no-owner-lease');
  // No atomic mutation fence exists in the real shared reader. A future
  // formally approved owner lease/atomic SQL contract is a new prerequisite.
  // Do not guess a method, assemble an alternate movement ledger or enable.
  return deny('formal-motion-atomic-fence-unavailable');
 }
 async function captureReturn(input,a){
  const result=await stageEvidence(input,'resolveCall',a);
  if(!result.ok)return result;
  return returnVerifier.capture({...input,worldKey:result.worldKey},policeReturnV2Authority);
 }
 async function returnStreetAttendance(input,a){
  const result=await stageEvidence(input,'returnStreet',a);
  if(!result.ok)return false;
  return returnVerifier.attendance({...input,worldKey:result.worldKey},policeReturnV2Authority);
 }
 async function completeReturn(input,a){
  const result=await stageEvidence(input,'returnComplete',a);
  if(!result.ok)return result;
  return returnVerifier.prepareCompletion({...input,worldKey:result.worldKey},policeReturnV2Authority);
 }
 // Read-only original field receipt adapters. They do NOT turn either
 // shared scene reader into a formal action grant.
 async function readDispatchEvidence(input,a){
  const duty=await currentDuty(input,a);if(!duty.ok)return duty;
  const receipt=await originalDispatchReceipt(input.env.XILE_DB,duty,input.s,input.id,input.command?.number);
  return receipt?{...duty,receipt,privateOnly:true}:deny('dispatch-receipt-unproven');
 }
 async function readResolveEvidence(input,a){
  const duty=await currentDuty(input,a);if(!duty.ok)return duty;
  const receipt=await originalResolveReceipt(input.env.XILE_DB,duty,input.s,input.id);
  return receipt?{...duty,receipt,privateOnly:true}:deny('resolve-receipt-unproven');
 }
 const closed=fn=>async(...a)=>{try{return await fn(...a)}catch{return deny('owner-evidence-unavailable')}};
 return Object.freeze({captureStart:closed(captureStart),afterStart,guardOriginalStartReceipt,currentDuty:closed(currentDuty),
  readDispatchEvidence:closed(readDispatchEvidence),readResolveEvidence:closed(readResolveEvidence),
  stageEvidence:closed(stageEvidence),captureReturn:closed(captureReturn),returnStreetAttendance:async(...a)=>{try{return await returnStreetAttendance(...a)}catch{return false}},
  completeReturn:closed(completeReturn)});

}
