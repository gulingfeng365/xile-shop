import {createWorld63PrivateSwimQualificationReader,prospectiveWorld63SwimQualificationRead}
 from './world63-private-swim-qualification.mjs';

// Installed by trusted server composition only. No URL/JSON/env-string flag
// opens it and the default Worker installs no authority or course.
export const world63SwimAdapterPolicy=Object.freeze({mode:'internal-authoritative-swim-read-adapter'});
const configured=new WeakMap();
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&!/\s/.test(x);
const unknown=Object.freeze({qualification:'unknown',swimTrained:false});
const identity=(a,b)=>a?.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const era=(a,b)=>a?.id===b.id&&a.at===b.at;
const seal=(a,b)=>!!a&&!!b&&identity(a.actor,b.actor)&&era(a.epoch,b.epoch)&&
 a.sessionBinding===b.sessionBinding&&a.visualReturnScope===b.visualReturnScope&&a.expectedVersion===b.expectedVersion;
const sameFrame=(first,next)=>seal(first,next)&&first.clock.revision===next.clock.revision&&first.clock.worldMs<=next.clock.worldMs;
function bound(raw){
 const {actor,epoch,clock,sessionBinding,visualReturnScope,expectedVersion}=raw??{};
 if(!id(actor?.uid)||!id(actor.cid)||!positive(actor.generation)||!id(epoch?.id)||!natural(epoch.at)||
    !natural(clock?.revision)||!natural(clock.worldMs)||clock.worldMs<epoch.at||
    !hex(sessionBinding)||!hex(visualReturnScope)||!positive(expectedVersion))return null;
 return Object.freeze({actor:Object.freeze({uid:actor.uid,cid:actor.cid,generation:actor.generation}),
  epoch:Object.freeze({id:epoch.id,at:epoch.at}),clock:Object.freeze({revision:clock.revision,worldMs:clock.worldMs}),
  sessionBinding,visualReturnScope,expectedVersion});
}

export function createWorld63SwimQualificationAdapter({policy,approvedSources=[],readFence,readOutcome}={}){
 if(policy!==world63SwimAdapterPolicy||typeof readFence!=='function'||typeof readOutcome!=='function'||
    !Array.isArray(approvedSources))throw Error('explicit trusted read-only swim source required');
 const sources=Object.freeze(approvedSources.map(s=>Object.freeze({stageId:s?.stageId,issuerId:s?.issuerId})));
 const adapter=Object.freeze({});
 configured.set(adapter,Object.freeze({approvedSources:sources,readFence,readOutcome}));
 return adapter;
}
export const hasWorld63SwimQualificationAdapter=adapter=>configured.has(adapter);

export async function readWorld63SwimQualificationAdapter(adapter,initial,readCurrentRole){
 const source=configured.get(adapter),expected=bound(initial);
 if(!source||!expected||typeof readCurrentRole!=='function')return unknown;
 const {approvedSources}=source;
 const readCurrent=createWorld63PrivateSwimQualificationReader({
  policy:prospectiveWorld63SwimQualificationRead,approvedSources,
  async readBoundRole(){
   const current=bound(await readCurrentRole());
   if(!sameFrame(expected,current))return null;
   const fence=await source.readFence(current);
   if(!seal(current,fence)||!natural(fence.qualificationRevision))return null;
   return {ok:true,...current,qualificationRevision:fence.qualificationRevision};
  },
  async lookupCurrentOutcome(pin){
   // Never use the public visual-return scope as a login-session identity.
   // The proof store sees only a server-private opaque session binding
   // and the exact active role; its response never reaches the public view.
   const privatePin=Object.freeze({...pin,sessionBinding:expected.sessionBinding});
   const outcome=await source.readOutcome(privatePin);
   return outcome?.sessionBinding===privatePin.sessionBinding?outcome:null;
  }
 });
 return readCurrent();
}
