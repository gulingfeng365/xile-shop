import {createWorld63SwimQualificationAdapter,world63SwimAdapterPolicy} from './world63-private-swim-adapter.mjs';
import {createWorld63SwimOpeningPreflight,world63SwimOpeningPreflightPolicy,world63SwimCoursePermission}
 from './world63-swim-opening-preflight.mjs';

// Worker-safe composition, not an entry point, deployment, course approval,
// route, migration, or D1 writer. No host installs this capability by default.
export const world63SwimWorkerRegistrationPolicy=Object.freeze({mode:'world63-internal-course-registration-v1'});
const sources=new WeakMap(),key=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(s);
const num=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const session=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fixture=s=>typeof s==='string'&&(/^(isolated|practice|fixture)(?:[-_.:]|$)/i.test(s)||s==='lake-practice-switches');
const fields=['courseId','stageId','issuerId','lakeId','venueId'];
const ops=['readRole','readCurrentShore','readIssuerPermission','readQualificationFence','readQualificationOutcome',
 'readVerifiedCompletion','commitCompletionAtomically'];
const same=(x,y,keys)=>!!x&&!!y&&keys.every(k=>x[k]===y[k]);
const shut=Object.freeze({ready:false,reason:'course-service-not-configured',mayOfferPractice:false,mayIssue:false,readOnly:true});
const decline=Object.freeze({saved:false,reason:'course-service-not-configured'});
const offOptions=Object.freeze({privateSwimQualification:null,privateSwimQualificationEnabled:false});
const off=Object.freeze({enabled:false,authOptions:offOptions,checkOpening:async()=>shut,
 issueVerifiedCompletion:async()=>decline});
const block=reason=>Object.freeze({saved:false,reason});
const own=(a,b)=>same(a,b,['uid','cid','generation']);
const sameWorld=(a,b)=>same(a,b,['id','at']);
function authorised(p){
 return p?.subjectStatus==='active-persisted-role'&&key(p.actor?.uid)&&!fixture(p.actor.uid)&&
  key(p.actor.cid)&&!fixture(p.actor.cid)&&num(p.actor.generation,1)&&key(p.epoch?.id)&&!fixture(p.epoch.id)&&
  num(p.epoch.at)&&session(p.sessionBinding)&&num(p.expectedVersion,1)&&p.clock?.paused===false&&
  num(p.clock.worldMs,p.epoch.at)&&num(p.clock.revision);
}
function captureRole(p){
 if(!authorised(p))return null;
 const {actor,epoch,sessionBinding,expectedVersion,clock,subjectStatus}=p;
 return Object.freeze({actor:Object.freeze({uid:actor.uid,cid:actor.cid,generation:actor.generation}),
  epoch:Object.freeze({id:epoch.id,at:epoch.at}),sessionBinding,expectedVersion,subjectStatus,
  clock:Object.freeze({paused:false,worldMs:clock.worldMs,revision:clock.revision})});
}
const sameRole=(a,b)=>authorised(a)&&authorised(b)&&own(a.actor,b.actor)&&sameWorld(a.epoch,b.epoch)&&
 a.sessionBinding===b.sessionBinding&&a.expectedVersion===b.expectedVersion&&
 a.clock.revision===b.clock.revision&&a.clock.worldMs<=b.clock.worldMs;
const approved=(course,config)=>same(course,config,fields);
function verified(record,ref,pin,course,approvalRef){
 return record?.source==='approved-server-course'&&record?.verification==='verified-completion'&&
  record.outcome==='passed'&&record.eventId===ref&&record.approvalId===approvalRef&&
  key(record.enrollmentId)&&!fixture(record.enrollmentId)&&
  approved(record,course)&&own(record.actor,pin.actor)&&sameWorld(record.epoch,pin.epoch)&&
  record.sessionBinding===pin.sessionBinding&&record.permission===world63SwimCoursePermission&&
  num(record.courseRevision,1)&&num(record.permissionRevision,1)&&num(record.completedAt,pin.epoch.at)&&
  record.completedAt<=pin.clock.worldMs&&num(record.expectedQualificationRevision);
}
// Invoked only by the reviewed server composition that owns the real course,
// its authorization store and its transactional writer. Strings in environment
// settings or possessing a fixture's ledger methods do not register a source.
export function registerWorld63VerifiedCourseSource({policy,course,approvalRef,operations}={}){
 if(policy!==world63SwimWorkerRegistrationPolicy||!key(approvalRef)||fixture(approvalRef)||
    !course||!fields.every(k=>key(course[k])&&!fixture(course[k]))||ops.some(name=>typeof operations?.[name]!=='function'))
  return null;
 const handle=Object.freeze({});
 sources.set(handle,Object.freeze({course:Object.freeze(Object.fromEntries(fields.map(k=>[k,course[k]]))),
  approvalRef,reads:Object.freeze(Object.fromEntries(ops.map(k=>[k,operations[k]])))}));
 return handle;
}

export function composeWorld63SwimWorkerCourse({policy,enable=false,source}={}){
 const installed=sources.get(source);
 if(policy!==world63SwimWorkerRegistrationPolicy||enable!==true||!installed)return off;
 const {course,approvalRef,reads}=installed;
 const checkOpening=createWorld63SwimOpeningPreflight({policy:world63SwimOpeningPreflightPolicy,enabled:true,
  approvedCourse:course,readRole:reads.readRole,readCurrentShore:reads.readCurrentShore,
  async readIssuerPermission(...args){
   const grant=await reads.readIssuerPermission(...args);return grant?.approvalId===approvalRef?grant:null;
  }});
 const adapter=createWorld63SwimQualificationAdapter({policy:world63SwimAdapterPolicy,approvedSources:[course],
  readFence:reads.readQualificationFence,
  async readOutcome(pin){
   const out=await reads.readQualificationOutcome(pin);
   return out?.provenance==='approved-game-qualification'&&same(out.receipt,course,['stageId','issuerId'])?out:null;
  }});
 async function issueVerifiedCompletion(eventRef){
  if(!key(eventRef)||fixture(eventRef))return block('invalid-completion-reference');
  try{
   const first=captureRole(await reads.readRole());if(!first)return block('active-role-required');
   const raw=await reads.readVerifiedCompletion(eventRef,first);
   const event=raw?Object.freeze({...raw,actor:Object.freeze({...raw.actor}),epoch:Object.freeze({...raw.epoch})}):null;
   const live=captureRole(await reads.readRole());
   if(!sameRole(first,live)||!verified(event,eventRef,live,course,approvalRef))return block('authorized-same-role-completion-required');
   // This ONE storage operation owns the atomic compare-and-commit: exact
   // active role/epoch/session/world+course+permission+qualification revision;
   // immutable unique verified result; receipt + qualification revision;
   // reuse the saved acknowledgement on an exact replay, never recertify.
   // No route, provisional certificate, second writes or mutable fallback.
   const command=Object.freeze({eventId:eventRef,course,approvalRef,enrollmentId:event.enrollmentId,
    actor:Object.freeze({...live.actor}),epoch:Object.freeze({...live.epoch}),sessionBinding:live.sessionBinding,
    expectedVersion:live.expectedVersion,clockRevision:live.clock.revision,completedAt:event.completedAt,
    courseRevision:event.courseRevision,permissionRevision:event.permissionRevision,
    expectedQualificationRevision:event.expectedQualificationRevision});
   const result=await reads.commitCompletionAtomically(command);
   if(result?.committed!==true||result?.eventId!==eventRef||typeof result.replay!=='boolean'||!num(result.qualificationRevision,1)||
      (result.replay?result.qualificationRevision>command.expectedQualificationRevision+1:
       result.qualificationRevision!==command.expectedQualificationRevision+1))
    return block('atomic-course-commit-unconfirmed');
   return Object.freeze({saved:!result.replay,replay:result.replay,qualificationRevision:result.qualificationRevision});
  }catch{return block('course-authority-unavailable')}
 }
 return Object.freeze({enabled:true,checkOpening,issueVerifiedCompletion,
  authOptions:Object.freeze({privateSwimQualification:adapter,privateSwimQualificationEnabled:true})});
}
