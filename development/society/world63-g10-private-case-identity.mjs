// Candidate only: an existing authorized reducer must call this after its
// real new-case transition, and commit the returned private root alongside
// that same existing receipt and state CAS. Never pass its result to clients.
export const privateCaseIdentityAuthority=Symbol('private visual case transition');
const schema='world63-private-visual-case-v1';
const own=(o,k)=>Object.hasOwn(o,k);
const record=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const identifier=x=>typeof x==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(x);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const version=n=>Number.isSafeInteger(n)&&n>=0;
const unknown=()=>({status:'unknown',privateOnly:true});
const scope=(p,cid,generation)=>record(p)&&p.cid===cid&&p.generation===generation;
const hasProof=(c,r)=>record(c)&&Array.isArray(c.offences)&&c.offences.some(o=>o.evidence===r.evidence&&o.law===r.law&&o.occurredAt===r.occurredAt&&o.revision===r.evidenceRevision);
function privateRoot(p){
 return own(p,'privatePoliceService')?record(p.privatePoliceService)?p.privatePoliceService:null:{};
}
export function readPrivateVisualCaseIdentity(person,{worldKey,subjectUid,cid,generation}={},authority){
 if(authority!==privateCaseIdentityAuthority||!identifier(worldKey)||!identifier(subjectUid)||!identifier(cid)||!positive(generation)||!scope(person,cid,generation))return unknown();
 const root=privateRoot(person),r=root?.visualCaseIdentity;
 if(!record(r)||r.schema!==schema||r.worldKey!==worldKey||r.subjectUid!==subjectUid||r.cid!==cid||r.generation!==generation||
    !positive(r.evidence)||!version(r.occurredAt)||!version(r.evidenceRevision)||!positive(r.receiptVersion)||typeof r.eventId!=='string'||!/^case-v1-[a-f0-9]{64}$/.test(r.eventId)||
    !hasProof(person.armory?.case,r))return unknown();
 return {status:'known',privateOnly:true,eventId:r.eventId};
}

export async function preparePrivateVisualCaseIdentity(input,authority){
 if(authority!==privateCaseIdentityAuthority||!record(input))return unknown();
 const {worldKey,subjectUid,cid,generation,before,after,priorEvent,acceptedEvent,priorVersion,receipt}=input;
 if(!identifier(worldKey)||!identifier(subjectUid)||!identifier(cid)||!positive(generation)||!scope(before,cid,generation)||!scope(after,cid,generation)||!version(priorVersion)||
    before.armory?.case!=null||!record(after.armory?.case)||!record(receipt)||receipt.newlyAccepted!==true||
    receipt.version!==priorVersion+1||!positive(receipt.version)||receipt.delta!==0||!identifier(receipt.actor)||receipt.actor===subjectUid||!identifier(receipt.request))return unknown();
 // Only the established legal-report transition whose original accepted
 // evidence is proven in BOTH state snapshots is supported. A raw receipt,
 // old frame, fabricated or missing proof does not admit a case.
 const a=priorEvent,b=acceptedEvent,c=receipt.command,created=after.armory.case;
 if(!record(a)||!record(b)||!record(c)||!positive(a.number)||a.reported||b.reported!=='player'||
    a.actor!==subjectUid||b.actor!==subjectUid||a.number!==b.number||!identifier(a.law)||a.law!==b.law||
    !version(a.at)||a.at!==b.at||!version(a.revision)||a.revision!==b.revision||
    c.type!=='legal'||c.op!=='report'||c.number!==a.number||c.request!==receipt.request||
    created.stage!=='dispatch'||!Array.isArray(created.offences)||created.offences.length!==1)return unknown();
 const priorRoot=privateRoot(before),root=privateRoot(after);
 if(!priorRoot||!root||own(priorRoot,'visualCaseIdentity')||own(root,'visualCaseIdentity'))return unknown();
 const proof={evidence:a.number,law:a.law,occurredAt:a.at,evidenceRevision:a.revision};
 if(!hasProof(created,proof))return unknown();
 // Capture the private metadata before the asynchronous digest. This
 // unmounted internal helper is not an authentication or authorization API.
 try{
  const kept=structuredClone(root),parts=[schema,worldKey,subjectUid,cid,generation,a.number,receipt.actor,receipt.request,receipt.version];
  const bytes=new TextEncoder().encode(JSON.stringify(parts));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const eventId='case-v1-'+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  kept.visualCaseIdentity={schema,worldKey,subjectUid,cid,generation,...proof,receiptVersion:receipt.version,eventId};
  return {status:'prepared',privateOnly:true,privatePoliceService:kept};
 }catch{return unknown()}
}
