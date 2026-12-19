import {composeWorld63SwimWorkerCourse,registerWorld63VerifiedCourseSource,world63SwimWorkerRegistrationPolicy}
 from './world63-swim-worker-course-registration.mjs';

// Candidate binding only. No live host installs it, no URL/env/body can
// register it, and an offline REVIEW_READY file by itself grants nothing.
export const world63SingleCourseBindingPolicy=Object.freeze({mode:'world63-single-swim-course-binding-v1'});
export const world63SingleSwimShore=Object.freeze({world:'world63-national',cityId:'YD-XL-XLC',i:9338,j:11594,
 regionTileKey:121,nationalBlockKey:241510764,archiveSha:'afc5a7d085476981b0533808cbe2d21cdc81a632',mapProofSha:'b15c33b4b76258c73dfb44544bcde45b528ffac7',
 bankScope:'east-bank-current-committed-shallow'});
const proofFields=['committedShoreRef','roleSessionRef','transactionalReceiptRef','privateQualificationReadRef','revocationAndRollbackRef'];
const courseFields=['courseId','stageId','venueId','lakeId','courseRevision','courseRegistryRef','approvalRef'];
const grantFields=['issuerId','authorityRecordRef','approvalRef','permission','permissionRevision','notBeforeWorldMs','expiresAtWorldMs'];
const ops=['readRole','readCurrentShore','readIssuerPermission','readQualificationFence','readQualificationOutcome',
 'readVerifiedCompletion','commitCompletionAtomically'];
const scopeFields=Object.keys(world63SingleSwimShore);
const fields=(o,keys)=>Object.freeze(Object.fromEntries(keys.map(k=>[k,o[k]])));
const eq=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const string=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{3,128}$/.test(s);
const proof=s=>typeof s==='string'&&/^urn:xile-shop:review:[a-z0-9][a-z0-9_.-]{3,63}$/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>natural(n)&&n>0;
const off=composeWorld63SwimWorkerCourse();
const closed=Object.freeze({enabled:false,refresh:async()=>off});
function reviewInput(m){
 const {gameCourse:c,issuerGrant:g,privateSourceProofs:inputs}=m??{};
 if(m?.kind!=='world63-swim-predeploy-v1'||m.reviewIntent!=='REVIEW_CANDIDATE'||
    c?.kind!=='player-gameplay-course'||!eq(m.mapScope,world63SingleSwimShore,scopeFields)||
    !['courseId','stageId','venueId','lakeId'].every(k=>string(c[k]))||!positive(c.courseRevision)||
    !proof(c.courseRegistryRef)||!proof(c.approvalRef)||!string(g?.issuerId)||!proof(g.authorityRecordRef)||
    g.approvalRef!==c.approvalRef||g.permission!=='world63:swim:verified-completion:issue'||
    !positive(g.permissionRevision)||!natural(g.notBeforeWorldMs)||!natural(g.expiresAtWorldMs)||
    g.notBeforeWorldMs>=g.expiresAtWorldMs||!proofFields.every(k=>proof(inputs?.[k])))return null;
 return Object.freeze({course:fields(c,courseFields),grant:fields(g,grantFields),proofs:fields(inputs,proofFields),
  mapScope:world63SingleSwimShore});
}
function approved(record,cfg){
 if(record?.source!=='project-owner-course-approval'||record?.status!=='approved'||
    record.independentReview!=='REVIEW_READY'||!positive(record.approvalRevision)||
    !eq(record.course,cfg.course,courseFields)||!eq(record.grant,cfg.grant,grantFields)||
    !eq(record.mapScope,cfg.mapScope,scopeFields)||!eq(record.proofs,cfg.proofs,proofFields)||
    !natural(record.checkedWorldMs)||record.checkedWorldMs<cfg.grant.notBeforeWorldMs||
    record.checkedWorldMs>=cfg.grant.expiresAtWorldMs)return null;
 return Object.freeze({revision:record.approvalRevision,worldMs:record.checkedWorldMs});
}

export function createWorld63SingleCourseBinding({policy,enabled=false,manifest,readProjectApproval,operations}={}){
 if(policy!==world63SingleCourseBindingPolicy||enabled!==true)return closed;
 const cfg=reviewInput(manifest);
 if(!cfg||typeof readProjectApproval!=='function'||ops.some(k=>typeof operations?.[k]!=='function'))return closed;
 const work=fields(operations,ops),g=cfg.grant;
 async function current(){
  try{return approved(await readProjectApproval(cfg),cfg)}catch{return null}
 }
 return Object.freeze({enabled:true,async refresh(){
  const start=await current();if(!start)return off;
  async function sameApproval(){
   const p=await current();return !!p&&p.revision===start.revision&&p.worldMs>=start.worldMs;
  }
  const guarded={};
  for(const k of ops)guarded[k]=async(...values)=>{
   if(!(await sameApproval()))return null;
   if(k==='commitCompletionAtomically'){
    // Source must check this owner revision and current issuer grant inside its
    // existing atomic receipt/revision transaction. A stale closure may not win.
    return work[k](Object.freeze({...values[0],ownerApprovalRevision:start.revision,
     authorityRecordRef:g.authorityRecordRef,permissionWindow:Object.freeze({notBeforeWorldMs:g.notBeforeWorldMs,
      expiresAtWorldMs:g.expiresAtWorldMs}),mapScope:cfg.mapScope}));
   }
   const answer=await work[k](...values);
   if(k==='readCurrentShore'&&!eq(answer?.mapScope,cfg.mapScope,scopeFields))return null;
   if(k==='readIssuerPermission'&&(!eq(answer,{approvalId:g.approvalRef,permissionRevision:g.permissionRevision,
      expiresAt:g.expiresAtWorldMs,notBefore:g.notBeforeWorldMs},['approvalId','permissionRevision','expiresAt','notBefore'])||
      answer.courseRevision!==cfg.course.courseRevision))return null;
   // Reads racing withdrawal or a new review never survive.
   return await sameApproval()?answer:null;
  };
  const c=cfg.course;
  const source=registerWorld63VerifiedCourseSource({policy:world63SwimWorkerRegistrationPolicy,approvalRef:c.approvalRef,
   course:{...c,issuerId:g.issuerId},operations:guarded});
  if(!source||!await sameApproval())return off;
  return composeWorld63SwimWorkerCourse({policy:world63SwimWorkerRegistrationPolicy,enable:true,source});
 }});
}
