// Worker-compatible adapter for a dedicated private D1 pilot. No node imports,
// schema creation, fallback database, HTTP routes, or formal data writes.
// The owner supplies independent, protected readers, not client claims.
// Important: any source mutation (identity, attendance entitlement, unit,
// location or clock) MUST invalidate/advance the persisted pilot head before
// it is externally visible. The gateway must serialize owner publication;
// otherwise D1 CAS cannot fence changes in other services.
import {multiSceneVersion,roleWorkstation,readMultiSceneConfig} from './world63-occupation-pilot-scene-v2.mjs';
import {readDutySceneMember,civicWorksite} from './world63-occupation-duty-scene.mjs';
import {readOccupationServiceEvent} from './world63-occupation-service-event.mjs';
import {blocker} from '../../site/city2d-geometry.js';
export const dutyD1Scope='private-pop-duty-d1-v1';
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=x=>typeof x==='string'&&x.length>0&&x.length<=180;
const exact=(a,b,keys)=>!!(a&&b&&keys.every(k=>a[k]===b[k]));
const subject=['id','cid','generation'],stamp=['epochId','worldVersion','sceneRevision','worldMs','motionMs'];
const no=code=>({ok:false,code,formal:false});
const headCols='epoch_id AS epochId,scope,world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs';
const bindingCols='actor_index AS actorIndex,actor_id AS id,cid,generation,identity_rev AS identityRevision,assignment_id AS assignmentId,assignment_rev AS assignmentRevision,employer_id AS employerId,employer_rev AS employerRevision,role_key AS roleKey,shift_group AS shiftGroup,origin';
const receiptCols='request_id AS requestId,actor_index AS actorIndex,cid,generation,assignment_id AS assignmentId,assignment_rev AS assignmentRevision,employer_id AS employerId,employer_rev AS employerRevision,role_key AS roleKey,shift_start AS shiftStart,kind,reference_key AS referenceKey,proof_key AS proofKey,performed_at AS performedAt';
const bkeys=['actorIndex','id','cid','generation','identityRevision','assignmentId','assignmentRevision','employerId','employerRevision','roleKey','shiftGroup','origin'];
const rkeys=['requestId','actorIndex','cid','generation','assignmentId','assignmentRevision','employerId','employerRevision','roleKey','shiftStart','kind','referenceKey','proofKey','performedAt'];
const guard='EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND scope=? AND world_version=? AND scene_rev=? AND world_ms=? AND motion_ms=?) AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE (SELECT count(*) FROM pop_pilot_meta)=1 AND pilot_id=? AND epoch=? AND mode=\'isolated-nonplayer-v1\') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type=\'table\' AND lower(name) IN (\'society_world\',\'society_entities\',\'society_receipts\',\'users\',\'bank_accounts\',\'sessions\'))';
const headArgs=h=>[h.epochId,dutyD1Scope,h.worldVersion,h.sceneRevision,h.worldMs,h.motionMs];
const headValid=h=>h?.scope===dutyD1Scope&&S(h.epochId)&&h.epochId.startsWith('synthetic.')&&N(h.worldVersion,1)&&N(h.sceneRevision,1)&&N(h.worldMs)&&N(h.motionMs);
const fullHead=(v,h)=>headValid(v)&&exact(v,h,stamp)&&v.paused===false;
const scenePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function openD1DutyPilot({authorization,db,scope,epochId,pilotId,map,readers,workplaceVersion='v1'}={}){
 if(authorization!==dutyD1Scope||scope!==dutyD1Scope||!db||typeof db.prepare!=='function'||typeof db.batch!=='function'||!S(pilotId)||!S(epochId)||!epochId.startsWith('synthetic.')||typeof map?.at!=='function'||
 ['readClock','readIdentity','readAssignment','readEmployer','readPresence','readCheckInEvidence','readHead'].some(k=>typeof readers?.[k]!=='function'))throw Error('explicit private D1 pilot binding and protected sources required');
 const first=(sql,...v)=>db.prepare(sql).bind(...v).first();
 const metaArgs=[pilotId,epochId],argsFor=h=>[...headArgs(h),...metaArgs];
 const meta="EXISTS(SELECT 1 FROM pop_pilot_meta WHERE (SELECT count(*) FROM pop_pilot_meta)=1 AND pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
 const readHead=()=>first('SELECT '+headCols+' FROM pop_pilot_duty_head WHERE epoch_id=? AND scope=? AND '+meta,epochId,dutyD1Scope,...metaArgs);
 const findBinding=i=>first('SELECT '+bindingCols+' FROM pop_pilot_duty_binding WHERE epoch_id=? AND actor_index=? AND '+meta,epochId,i,...metaArgs);
 const current=async()=>{const h=await readHead();return headValid(h)&&fullHead(await readers.readClock(),h)&&fullHead(await readers.readHead(),h)?h:null;};
 const currentAgain=async h=>exact(await current(),h,stamp);
 // Only the protected actual clock + scene owner may move the pilot head.
 // Refusing backward world or motion clocks prevents old observations being
 // relabeled as present; epoch change needs a separate explicit initialization.
 async function advanceHead(){
  try{
   const prior=await readHead(),q=await readers.readClock();
   if(!headValid(prior)||!headValid(q)||q.epochId!==epochId||q.paused!==false||!fullHead(await readers.readHead(),q)||
     q.worldVersion<prior.worldVersion||q.sceneRevision<prior.sceneRevision||q.worldMs<prior.worldMs||q.motionMs<prior.motionMs)return no('clock-or-scene-unverified');
   if(exact(q,prior,stamp))return {ok:true,replayed:true,formal:false};
   const next=await first('UPDATE pop_pilot_duty_head SET world_version=?,scene_rev=?,world_ms=?,motion_ms=? WHERE epoch_id=? AND scope=? AND world_version=? AND scene_rev=? AND world_ms=? AND motion_ms=? AND '+meta+' RETURNING '+headCols,q.worldVersion,q.sceneRevision,q.worldMs,q.motionMs,...argsFor(prior));
   return next&&exact(next,q,stamp)?{ok:true,formal:false}:no('snapshot-changed');
  }catch{return no('pilot-unavailable')}
 }
 async function resolve(i,h){
  if(!h||!N(i))return null;
  const q={index:i,epochId,expectedVersion:h.worldVersion,worldMs:h.worldMs};
  const id=await readers.readIdentity(i,q);
  if(id?.scope!==dutyD1Scope||id.synthetic!==true||id.formal!==false||id.principalKind!=='npc'||id.ok!==true||id.index!==i||id.epochId!==epochId||id.worldVersion!==h.worldVersion||!S(id.id)||!S(id.cid)||!id.cid.startsWith('npc-pilot:')||!N(id.generation,1)||!N(id.revision,1)||
    !(id.blocked===false||Array.isArray(id.blocked)&&!id.blocked.length))return null;
  const a=await readers.readAssignment(id,q);
  if(a?.scope!==dutyD1Scope||!exact(a,id,subject)||!exact(a,id,['epochId','worldVersion'])||a.confirmed!==true||a.active!==true||a.qualificationVerified!==true||a.identityRevision!==id.revision||!S(a.assignmentId)||!N(a.revision,1)||!S(a.employerId)||!N(a.employerRevision,1)||!N(a.shiftGroup)||!S(a.roleKey)||!['reserved-fixed-seat','authorized-local-placement'].includes(a.origin))return null;
  const e=await readers.readEmployer(a.employerId,q);
  if(e?.scope!==dutyD1Scope||!exact(e,id,['epochId','worldVersion'])||e.id!==a.employerId||e.revision!==a.employerRevision||e.open!==true||e.city!==a.city||e.sector!==a.sector||!Array.isArray(e.roles)||!e.roles.includes(a.roleKey))return null;
  if(a.origin==='reserved-fixed-seat'){
   if(i>=3780||id.id!=='civic-'+i||e.firmId!==Math.floor(i/5)||e.city!==Math.floor(i/60)||e.sector!==e.firmId%12||a.roleKey!=='base:'+i%5||e.reservedSeats!==5)return null;
  }else if(!id.id.startsWith('local-')||e.placementVerified!==true||a.seatCommitted!==true)return null;
  const site=civicWorksite(map,e.site);if(!site||site.city!==e.city||site.sector!==e.sector)return null;
  return {q,id,a,e,site,b:{actorIndex:i,...Object.fromEntries(subject.map(k=>[k,id[k]])),identityRevision:id.revision,assignmentId:a.assignmentId,assignmentRevision:a.revision,employerId:e.id,employerRevision:e.revision,roleKey:a.roleKey,shiftGroup:a.shiftGroup,origin:a.origin}};
 }
 async function bind(i){
  try{
   const h=await current(),k=await resolve(i,h);if(!k||!await currentAgain(h))return no('no-confirmed-assignment');
   const old=await findBinding(i);if(old)return exact(k.b,old,bkeys)&&await currentAgain(h)?{ok:true,replayed:true,formal:false,newJobs:0}:no('assignment-changed');
   const args=[epochId,...bkeys.map(key=>k.b[key])];
   const got=await first('INSERT OR IGNORE INTO pop_pilot_duty_binding SELECT '+args.map(()=>'?').join(',')+' WHERE '+guard+' RETURNING '+bindingCols,...args,...argsFor(h));
   if(got)return {ok:true,replayed:false,formal:false,newJobs:0};
   return exact(await findBinding(i),k.b,bkeys)&&await currentAgain(h)?{ok:true,replayed:true,formal:false,newJobs:0}:no('snapshot-or-binding-conflict');
  }catch{return no('pilot-unavailable')}
 }
 async function checkInReceipt(k,shiftStart){
  if(!N(shiftStart))return null;
  const r=await first('SELECT '+receiptCols+' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND shift_start=? AND kind=? AND '+meta,epochId,k.b.actorIndex,k.b.cid,k.b.generation,k.b.assignmentId,k.b.assignmentRevision,k.b.employerId,k.b.employerRevision,k.b.roleKey,shiftStart,'checkin',...metaArgs);
  return r;
 }
 async function projected(k,h,withAttendance){
  const p=await readers.readPresence(k.id,k.q);
  if(p?.scope!==dutyD1Scope||p.sceneRevision!==h.sceneRevision||p.motionMs!==h.motionMs)return no('presence-unverified');
  const get=rec=>readDutySceneMember(map,k.q,{readIdentity:()=>k.id,readAssignment:()=>k.a,readEmployer:()=>k.e,readPresence:()=>p,readAttendance:()=>rec});
  const bare=get(null);
  if(!bare.ok)return bare;
  if(!withAttendance||bare.state!=='arrived-not-checked-in'||!N(bare.shiftStart))return bare;
  const r=await checkInReceipt(k,bare.shiftStart);
  return !r?bare:get({epochId,worldVersion:h.worldVersion,id:k.b.id,cid:r.cid,generation:r.generation,source:'employer-attendance',active:true,employerId:r.employerId,assignmentRevision:r.assignmentRevision,employerRevision:r.employerRevision,shiftStart:r.shiftStart,checkedInAt:r.performedAt});
 }
 async function state(i){
  const h=await current(),k=await resolve(i,h);return k&&exact(await findBinding(i),k.b,bkeys)?{h,k}:null;
 }
 async function view(i){
  try{
   const p=await state(i);if(!p)return no('no-bound-assignment');
   const v=await projected(p.k,p.h,true);return await currentAgain(p.h)?{...v,formal:false,paid:0,payable:false,dispatchEligible:false}:no('snapshot-changed');
  }catch{return no('pilot-unavailable')}
 }
 const rid=x=>S(x)&&/^[a-zA-Z0-9_.:@/-]+$/.test(x);
 function makeReceipt(k,v,{requestId,proofKey,referenceKey,performedAt,kind}){
  return {requestId,actorIndex:k.b.actorIndex,cid:k.b.cid,generation:k.b.generation,assignmentId:k.b.assignmentId,assignmentRevision:k.b.assignmentRevision,employerId:k.b.employerId,employerRevision:k.b.employerRevision,roleKey:k.b.roleKey,shiftStart:v.shiftStart,kind,referenceKey,proofKey,performedAt};
 }
 async function save(h,k,r){
  if(!await currentAgain(h))return no('snapshot-changed');
  const row=await first('SELECT '+receiptCols+' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND request_id=? AND '+meta,epochId,r.requestId,...metaArgs);
  if(row)return exact(row,r,rkeys)&&await currentAgain(h)?{ok:true,replayed:true,formal:false,payable:false,dispatchEligible:false}:no('request-conflict');
  const args=[epochId,...rkeys.map(key=>r[key])];
  const statement=db.prepare('INSERT OR IGNORE INTO pop_pilot_duty_receipt SELECT '+args.map(()=>'?').join(',')+' WHERE '+guard+' AND EXISTS(SELECT 1 FROM pop_pilot_duty_binding WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=?) RETURNING request_id').bind(...args,...argsFor(h),epochId,k.b.actorIndex,k.b.cid,k.b.generation,k.b.assignmentId,k.b.assignmentRevision,k.b.employerId,k.b.employerRevision,k.b.roleKey);
  // One conditional write and matching receipt read in a single D1 atomic batch.
  const batch=await db.batch([statement,db.prepare('SELECT '+receiptCols+' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND request_id=? AND '+meta).bind(epochId,r.requestId,...metaArgs)]);
  const wrote=batch?.[0]?.results?.length===1,persisted=batch?.[1]?.results?.[0];
  return exact(persisted,r,rkeys)?{ok:true,replayed:!wrote,formal:false,payable:false,dispatchEligible:false}:no('snapshot-or-receipt-conflict');
 }
 async function persistedReplay(k,h,requestId,kind,domain){
  const old=await first('SELECT '+receiptCols+' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND request_id=? AND '+meta,epochId,requestId,...metaArgs);
  if(!old)return null;
  if(!exact(old,k.b,['actorIndex','cid','generation','assignmentId','assignmentRevision','employerId','employerRevision','roleKey'])||old.kind!==kind||domain&&!old.referenceKey.startsWith(domain+':')||!await currentAgain(h))return no('request-conflict');
  return {ok:true,replayed:true,formal:false,payable:false,dispatchEligible:false};
 }
 async function checkIn(i,requestId){
  if(!rid(requestId))return no('invalid-request');
  try{
   const p=await state(i);if(!p)return no('no-bound-assignment');const {h,k}=p;const replay=await persistedReplay(k,h,requestId,'checkin');if(replay)return replay;const v=await projected(k,h,false),r=await readers.readCheckInEvidence(k.id,k.q),m=r?.movement;
   const oldDesk=workplaceVersion==='v1'&&k.e.desk?.source==='mapped-default-service-point'&&k.e.desk.position?.[0]===420&&k.e.desk.position?.[1]===250;
   const cfg=workplaceVersion===multiSceneVersion?await readMultiSceneConfig(db,{pilotId,epoch:epochId,mode:'isolated-nonplayer-v1'}):null;
   const desk=cfg?.employerId===k.e.id?roleWorkstation(map,k.e.site,k.a.roleKey):null;
   const newDesk=desk&&k.e.desk?.source===desk.source&&scenePoint(k.e.desk.position)&&k.e.desk.position.every((x,i)=>x===desk.position[i]);
   if(v.state!=='arrived-not-checked-in'||r?.scope!==dutyD1Scope||r.source!=='protected-pilot-desk'||!exact(r,k.id,subject)||!exact(r,h,stamp)||r.assignmentId!==k.b.assignmentId||r.assignmentRevision!==k.b.assignmentRevision||r.employerId!==k.b.employerId||r.employerRevision!==k.b.employerRevision||r.shiftStart!==v.shiftStart||!rid(r.proofKey)||!scenePoint(r.position)||r.room!==v.room||r.city!==v.city||r.position[0]!==v.x||r.position[1]!==v.y||r.performedAt!==h.worldMs||
     (!oldDesk&&!newDesk)||k.e.desk.room!==v.room||Math.hypot(v.x-k.e.desk.position[0],v.y-k.e.desk.position[1])>(newDesk?4:28)||blocker(v.room,v.x,v.y,map,true)||
     m?.source!=='protected-scene-motion'||m.scope!==dutyD1Scope||!exact(m,k.id,subject)||!exact(m,h,stamp)||m.assignmentId!==k.b.assignmentId||m.assignmentRevision!==k.b.assignmentRevision||!rid(m.receiptId)||!['verified-interior-entry','verified-continuous-interior-presence'].includes(m.kind)||m.noTeleport!==true||m.room!==v.room||m.city!==v.city||!scenePoint(m.position)||m.position[0]!==v.x||m.position[1]!==v.y)return no('actual-desk-motion-unverified');
   return await save(h,k,makeReceipt(k,v,{requestId,proofKey:r.proofKey,referenceKey:'desk',performedAt:h.worldMs,kind:'checkin'}));
  }catch{return no('pilot-unavailable')}
 }
 async function service(i,kind,requestId){
  if(!rid(requestId)||typeof readers.readServiceProof!=='function'||typeof readers.readServiceRecord!=='function')return no('invalid-service-request');
  try{
   const p=await state(i);if(!p)return no('no-bound-assignment');const {h,k}=p;const replay=await persistedReplay(k,h,requestId,'service',kind);if(replay)return replay;const v=await projected(k,h,true);
   const receipt=v.ok&&v.intent==='work'?await checkInReceipt(k,v.shiftStart):null;
   if(!receipt||receipt.performedAt>h.worldMs||(!['police-case','bus-run'].includes(kind)&&!v.confirmedOnDuty))return no('no-confirmed-attendance');
   const proof=await readers.readServiceProof(kind,v),attributed=await readOccupationServiceEvent(v,kind,{readHead:readers.readHead,readPerformer:()=>proof,readEvent:readers.readServiceRecord});
   if(!attributed.ok||!rid(proof?.receiptId)||!rid(proof?.reference))return no('actual-service-unverified');
   return await save(h,k,makeReceipt(k,v,{requestId,proofKey:proof.receiptId,referenceKey:kind+':'+proof.reference,performedAt:attributed.performedAt,kind:'service'}));
  }catch{return no('pilot-unavailable')}
 }
 async function observations(i,limit=24){
  if(!N(limit,1)||limit>48)return [];
  try{
   const p=await state(i);if(!p)return [];const {h,k}=p;
   const r=await db.prepare('SELECT '+receiptCols+' FROM pop_pilot_duty_receipt WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND '+meta+' ORDER BY shift_start DESC,performed_at DESC LIMIT ?').bind(epochId,i,k.b.cid,k.b.generation,k.b.assignmentId,k.b.assignmentRevision,k.b.employerId,k.b.employerRevision,k.b.roleKey,...metaArgs,limit).all();
   return await currentAgain(h)?r.results.map(x=>({...x,epoch:epochId,scope:dutyD1Scope,formal:false,confirmedOnDuty:false,confirmedOnDutyAtCheckIn:x.kind==='checkin',checkedInAt:x.kind==='checkin'?x.performedAt:null,scheduledOnly:false,completedShift:false,payable:false})):[];
  }catch{return []}
 }
 return Object.freeze({advanceHead,bind,view,checkIn,service,observations});
}
