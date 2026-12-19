// Review-only private read boundary; not imported by the Worker, a route,
// movement, purchase, equipment, or injury path. It never creates a character,
// receipt, training record, entitlement, database connection, or public value.
export const isolatedSwimQualificationRead=Object.freeze({mode:'isolated-practice-private-read'});
export const prospectiveWorld63SwimQualificationRead=Object.freeze({mode:'prospective-role-private-read'});
const unknown=Object.freeze({qualification:'unknown',swimTrained:false});
const trained=Object.freeze({qualification:'trained',swimTrained:true});
const schema='world63-private-swim-qualification-v1';
const practiceIssuer='isolated-practice-engine',practiceStage='lake-practice-switches';
const id=(v,max=128)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/\s/.test(v);
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const sameActor=(a,b)=>a?.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const sameEpoch=(a,b)=>a?.id===b.id&&a.at===b.at;
const sameRegistry=(a,b)=>a?.stageId===b.stageId&&a.issuerId===b.issuerId;
const safeScope=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
function bind(raw){
 const {actor,epoch,clock,expectedVersion,qualificationRevision,visualReturnScope}=raw??{};
 if(raw?.ok!==true||!id(actor?.uid)||!id(actor.cid)||!integer(actor.generation,1)||
    !id(epoch?.id)||!integer(epoch.at)||!integer(clock?.worldMs,epoch.at)||!integer(clock.revision)||
    !integer(expectedVersion,1)||!integer(qualificationRevision)||!safeScope(visualReturnScope))return null;
 return Object.freeze({actor:Object.freeze({uid:actor.uid,cid:actor.cid,generation:actor.generation}),
  epoch:Object.freeze({id:epoch.id,at:epoch.at}),clock:Object.freeze({worldMs:clock.worldMs,revision:clock.revision}),
  expectedVersion,qualificationRevision,visualReturnScope});
}
const sameRead=(a,b)=>!!a&&!!b&&sameActor(a.actor,b.actor)&&sameEpoch(a.epoch,b.epoch)&&
 a.expectedVersion===b.expectedVersion&&a.qualificationRevision===b.qualificationRevision&&
 a.visualReturnScope===b.visualReturnScope&&a.clock.revision===b.clock.revision&&a.clock.worldMs<=b.clock.worldMs;
const fakeSource=x=>x.issuerId===practiceIssuer||x.stageId===practiceStage;

export function createWorld63PrivateSwimQualificationReader({policy,approvedSources=[],readBoundRole,lookupCurrentOutcome}={}){
 const fixture=policy===isolatedSwimQualificationRead;
 if(!fixture&&policy!==prospectiveWorld63SwimQualificationRead||
    typeof readBoundRole!=='function'||typeof lookupCurrentOutcome!=='function'||
    !Array.isArray(approvedSources))throw Error('bound internal qualification reader required');
 const provenance=fixture?'isolated-practice':'approved-game-qualification';
 const sources=approvedSources.filter(s=>id(s?.stageId)&&id(s.issuerId)&&
  (fixture||!fakeSource(s))).map(s=>Object.freeze({stageId:s.stageId,issuerId:s.issuerId}));

 // Arguments cannot supply a UID, slot, receipt, or client declaration.
 // The existing authenticated current-role owner supplies readBoundRole.
 return async function readCurrent(){
  if(!sources.length)return unknown;
  try{
   const first=bind(await readBoundRole());
   if(!first)return unknown;
   if(!fixture&&first.actor.uid.startsWith('practice-account-'))return unknown;
   const evidence=await lookupCurrentOutcome(first);
   const r=evidence?.receipt;
   if(evidence?.schema!==schema||evidence.provenance!==provenance||evidence.status!=='active'||
      evidence.visualReturnScope!==first.visualReturnScope||evidence.expectedVersion!==first.expectedVersion||
      evidence.qualificationRevision!==first.qualificationRevision||r?.op!=='swim-training-result'||
      r.outcome!=='passed'||!id(r.receiptId,256)||!id(r.eventId)||!id(r.stageId)||!id(r.issuerId)||
      r.actor?.key!==first.actor.uid||r.actor.cid!==first.actor.cid||r.actor.generation!==first.actor.generation||
      !sameEpoch(r.epoch,first.epoch)||!integer(r.completedAt,first.epoch.at,first.clock.worldMs)||
      !sources.some(allowed=>sameRegistry(allowed,r)))return unknown;
   // A fresh read races account/session/epoch and revocation updates. A
   // revocation writer must advance qualificationRevision in the same store.
   const after=bind(await readBoundRole());
   if(!sameRead(first,after))return unknown;
   return trained;
  }catch{return unknown}
 };
}
