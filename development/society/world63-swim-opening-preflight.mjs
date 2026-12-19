// Future release preflight; no route, session, clock, source or writer is
// installed here. These readers are capabilities of trusted server
// composition, not JSON/URL options or an authorization from the browser.
export const world63SwimOpeningPreflightPolicy=Object.freeze({mode:'internal-swim-opening-preflight-v1'});
export const world63SwimCoursePermission='world63:swim:verified-completion:issue';
const key=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(s);
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const privateSession=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const nop=reason=>Object.freeze({ready:false,reason,mayOfferPractice:false,mayIssue:false,readOnly:true});
const ok=Object.freeze({ready:true,reason:'qualified-source-and-current-shore',mayOfferPractice:true,mayIssue:false,readOnly:true});
const courseFields=['courseId','stageId','issuerId','lakeId','venueId'];
const same=(a,b,fields)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
const sameActor=(a,b)=>same(a,b,['uid','cid','generation']);
const sameEpoch=(a,b)=>same(a,b,['id','at']);
// Fixture receipts must never become recognized through a change in
// configuration. Their real proof remains available only in the isolated reader.
const fixtureWord=s=>/^(isolated|practice|fixture)(?:[-_.:]|$)/i.test(s)||s==='lake-practice-switches';
function approved(raw){
 if(!raw||!courseFields.every(k=>key(raw[k])&&!fixtureWord(raw[k])))return null;
 return Object.freeze(Object.fromEntries(courseFields.map(k=>[k,raw[k]])));
}
function role(raw){
 const {actor,epoch,clock,expectedVersion,sessionBinding,subjectStatus}=raw??{};
 if(subjectStatus!=='active-persisted-role'||!key(actor?.uid)||fixtureWord(actor.uid)||
    !key(actor.cid)||fixtureWord(actor.cid)||!int(actor.generation,1)||!key(epoch?.id)||fixtureWord(epoch.id)||!int(epoch.at)||
    clock?.protocol!=='world63-dual-phase-v1'||clock.paused!==false||!int(clock.revision)||!int(clock.worldMs,epoch.at)||
    !int(clock.motionMs)||!int(expectedVersion,1)||!privateSession(sessionBinding))return null;
 return Object.freeze({actor:Object.freeze({uid:actor.uid,cid:actor.cid,generation:actor.generation}),
  epoch:Object.freeze({id:epoch.id,at:epoch.at}),
  clock:Object.freeze({protocol:clock.protocol,paused:false,revision:clock.revision,worldMs:clock.worldMs,motionMs:clock.motionMs}),
  expectedVersion,sessionBinding});
}
const sameRole=(a,b)=>!!a&&!!b&&sameActor(a.actor,b.actor)&&sameEpoch(a.epoch,b.epoch)&&
 a.expectedVersion===b.expectedVersion&&a.sessionBinding===b.sessionBinding&&a.clock.revision===b.clock.revision&&
 a.clock.worldMs<=b.clock.worldMs&&a.clock.motionMs<=b.clock.motionMs;
const ownership=(r,p)=>sameActor(r?.actor,p.actor)&&sameEpoch(r?.epoch,p.epoch)&&
 r.sessionBinding===p.sessionBinding&&r.expectedVersion===p.expectedVersion;
const shoreFields=['commitId','topologyVersion','frameRevision','blockerRevision','lakeId','venueId'];
function shore(raw,pin,course){
 if(raw?.source!=='server-current-committed-foot'||raw.committed!==true||raw.restoredHistory!==false||
    raw.room!=='street'||raw.mode!=='foot'||raw.region!=='shore'||
    !ownership(raw,pin)||raw.lakeId!==course.lakeId||raw.venueId!==course.venueId||
    !key(raw.commitId)||!key(raw.topologyVersion)||!int(raw.frameRevision,1)||!int(raw.blockerRevision,1)||
    raw.clock?.revision!==pin.clock.revision||!int(raw.clock.motionMs)||!int(raw.clock.worldMs,pin.epoch.at)||
    raw.clock.motionMs>pin.clock.motionMs||pin.clock.motionMs-raw.clock.motionMs>250||
    raw.clock.worldMs>pin.clock.worldMs)return null;
 return Object.freeze({...Object.fromEntries(shoreFields.map(k=>[k,raw[k]])),
  motionMs:raw.clock.motionMs,worldMs:raw.clock.worldMs});
}
const grantFields=['approvalId','courseRevision','permissionRevision','notBefore','expiresAt'];
function grant(raw,pin,course,foot){
 if(raw?.source!=='approved-server-course'||raw.status!=='open'||raw.permission!==world63SwimCoursePermission||
    raw.maySignVerifiedCompletion!==true||!same(raw,course,courseFields)||!ownership(raw,pin)||
    raw.footCommitId!==foot.commitId||!key(raw.approvalId)||fixtureWord(raw.approvalId)||
    !int(raw.courseRevision,1)||!int(raw.permissionRevision,1)||!int(raw.notBefore,pin.epoch.at)||
    !int(raw.expiresAt)||raw.notBefore>pin.clock.worldMs||raw.expiresAt<=pin.clock.worldMs)return null;
 return Object.freeze(Object.fromEntries(grantFields.map(k=>[k,raw[k]])));
}

// Explicit configuration only. Input-free preflight; no caller-supplied
// coordinates, approvals, sessions, course references or completion claims.
export function createWorld63SwimOpeningPreflight({policy,enabled=false,approvedCourse,readRole,readCurrentShore,readIssuerPermission}={}){
 const course=approved(approvedCourse);
 if(enabled!==true||policy!==world63SwimOpeningPreflightPolicy)return async()=>nop('opening-disabled');
 if(!course||[readRole,readCurrentShore,readIssuerPermission].some(f=>typeof f!=='function'))
  return async()=>nop('opening-sources-missing');
 return async function check(){
  try{
   const firstRole=role(await readRole());
   if(!firstRole)return nop('live-role-unconfirmed');
   const firstFoot=shore(await readCurrentShore(firstRole,course),firstRole,course);
   if(!firstFoot)return nop('current-eligible-shore-unconfirmed');
   const firstGrant=grant(await readIssuerPermission(firstRole,course,firstFoot),firstRole,course,firstFoot);
   if(!firstGrant)return nop('issuer-not-authorized');
   const current=role(await readRole());
   if(!sameRole(firstRole,current))return nop('role-or-phase-changed');
   const currentFoot=shore(await readCurrentShore(current,course),current,course);
   if(!same(firstFoot,currentFoot,shoreFields)||firstFoot.motionMs>currentFoot.motionMs||
      firstFoot.worldMs>currentFoot.worldMs)return nop('shore-changed');
   const currentGrant=grant(await readIssuerPermission(current,course,currentFoot),current,course,currentFoot);
   if(!same(firstGrant,currentGrant,grantFields))return nop('issuer-grant-changed');
   const finalRole=role(await readRole());
   if(!sameRole(current,finalRole)||currentGrant.expiresAt<=finalRole.clock.worldMs||
      finalRole.clock.motionMs-currentFoot.motionMs>250)return nop('opening-evidence-expired');
   return ok;
  }catch{return nop('opening-source-failed')}
 };
}
