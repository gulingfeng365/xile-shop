// Read-only civic duty view, no new ledger, no NPC generation/assignment.
// Bounded: exactly two actual fixed municipal staff source slots + indexed
// national registry counters. National ordinal identity read remains its owner.
import {readFormalPublicDutyPlan,readFormalPublicDutyStatus,formalPublicDutyAuthority} from './world63-formal-public-duty.mjs';
import {readLegacyNpcRegistryIdentity,legacyNpcRegistryAuthority} from './world63-pop-formal-legacy-registry.mjs';
import {readFormalPopMember,readFormalPopDurableCounts,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readGeneratedAdmissionCounts,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {towns} from '../../site/city2d-jobs.js';
export const municipalDutyReadAuthority=Symbol('formal municipal bounded server read');
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0,key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=128;
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),x=>x.toString(16).padStart(2,'0')).join('');
const actualRole=a=>a&&key(a.employerId)&&nat(a.sector)&&a.sector<12&&key(a.roleKey)&&key(a.assignmentId);
export function municipalDutyRequest(url){
 const xs=url.searchParams.getAll('city'),s=xs[0];
 if(xs.length!==1||!/^(?:0|[1-9]\d?)$/.test(s)||+s>=towns.length||[...url.searchParams.keys()].some(k=>!['feed','city'].includes(k)))return null;
 return {city:+s};
}
// This consumes only a verified owner projection. A compact approved/generated
// range is identity admission, never appointment, attendance or unemployment.
export function projectMunicipalMemberState(p){
 const unknown={identity:'unverified',employment:'unknown',attendance:'unknown',confirmedOnDuty:null};
 if(!p||p.formalRangeAdmitted!==true&&p.materialized!==true||!key(p.registeredCid)||!positive(p.registeredGeneration))return unknown;
 let result={identity:p.materialized===true?'materialized':'range-admitted',employment:'no-verified-appointment',attendance:'unknown',confirmedOnDuty:null};
 if(p.materialized!==true)return result;
 const a=p.current?.occupation,d=p.current?.attendance;
 if(a===null){result.employment='not-appointed';return result}
 if(!actualRole(a))return result;
 result={...result,employment:'appointed',sector:a.sector,roleKey:a.roleKey,attendance:'no-attendance-receipt'};
 if(!d||d.assignmentId!==a.assignmentId||!key(d.siteId)||!key(d.proofReceipt)||!positive(d.revision)||!nat(d.worldMs))return result;
 if(d.duty==='on-duty')result.attendance='recorded-on-duty-location-unknown';
 else if(d.duty==='off-duty')result.attendance='recorded-off-duty';
 return result;
}
async function sourceSlot(db,q,roleKey,title,{readLatestMotionReceiptId,readVerifiedMotion}){
 const index=q.city*60+(roleKey==='base:1'?1:2),slot={roleKey,title,existingFixedSource:index,identity:'unverified',employment:'unknown',attendance:'unknown',confirmedOnDuty:null};
 const l=await readLegacyNpcRegistryIdentity(db,{epochId:q.epochId,epochAt:q.epochAt,index},legacyNpcRegistryAuthority);
 if(!l?.formalIdentityVerified)return slot;
 const m=await get(db,`SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='legacy-npc' AND source_key=? AND cid=? AND generation=?`,q.epochId,q.epochAt,String(index),l.registeredCid,l.registeredGeneration);
 const planQ={epochId:q.epochId,epochAt:q.epochAt,index,expectedWorldVersion:q.worldVersion,worldMs:q.processedMs};
 const hasCurrentMotionOwner=typeof readLatestMotionReceiptId==='function'&&typeof readVerifiedMotion==='function';
 const plan=hasCurrentMotionOwner?await readFormalPublicDutyPlan(db,planQ,formalPublicDutyAuthority):{ok:false};
 if(!m)return {...slot,identity:'legacy-source-registered',employment:'ordinal-unassociated',mappedWorksite:plan.ok===true};
 const member=await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:m.ordinal},formalPopDurableAuthority);
 if(!member||member.registeredCid!==l.registeredCid||member.registeredGeneration!==l.registeredGeneration)return {...slot,identity:'legacy-source-registered',employment:'identity-member-unverified'};
 const status=projectMunicipalMemberState(member);
 const {sector:privateSector,...safeStatus}=status;let out={...slot,...safeStatus,roleKey,title,mappedWorksite:plan.ok===true};
 const employerId='formal-unit:'+await hash([q.epochId,q.epochAt,String(q.city*12)]);
 const assignmentId='formal-fixed-job:'+await hash([q.epochId,q.epochAt,String(index),l.registeredCid,l.registeredGeneration,employerId,roleKey]);
 const a=member.current?.occupation,d=member.current?.attendance,expectedSite='district-'+q.city+'-0:1/base-'+(roleKey==='base:1'?1:2);
 if(status.employment==='appointed'&&(!a||a.employerId!==employerId||a.assignmentId!==assignmentId||a.roleKey!==roleKey||a.sector!==0||d&&d.siteId!==expectedSite))return {...out,employment:'assignment-not-this-verified-slot',attendance:'unknown'};
 // Only a real internal motion owner can locate an actual latest receipt.
 // No callback/receipt means no call, not a guessed receipt or fake zero.
 if(plan.ok&&plan.appointmentVerified&&status.attendance==='recorded-on-duty-location-unknown'&&
  typeof readLatestMotionReceiptId==='function'&&typeof readVerifiedMotion==='function'){
  let receipt=null;try{receipt=await readLatestMotionReceiptId({epochId:q.epochId,epochAt:q.epochAt,populationReference:member.populationReference,
   cid:member.registeredCid,generation:member.registeredGeneration,assignmentId:plan.assignmentId,siteId:plan.siteId,worldVersion:q.worldVersion,worldMs:q.processedMs})}catch{}
  if(key(receipt)){
   const d=await readFormalPublicDutyStatus(db,{...planQ,motionReceiptId:receipt},{readVerifiedMotion},formalPublicDutyAuthority);
   if(d.confirmedOnDuty===true)out={...out,attendance:'confirmed-at-workstation',confirmedOnDuty:true};
  }
 }
 // Public response contains statuses only. Do not expose member CID, ordinal,
 // scene coordinates, proof receipt, private employer data or work authority.
 return out;
}
const actorAt=(db,q)=>get(db,`SELECT 1 ok FROM society_world w JOIN society_entities p ON p.kind='people' AND p.entity_id=? JOIN users u ON u.id=p.entity_id
 WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?`,q.uid,q.worldVersion,q.processedMs);
export async function readAuthorizedMunicipalDutyCoverage(db,q,readers={},authority){
 if(authority!==municipalDutyReadAuthority||!key(q?.uid)||!nat(q.city)||q.city>=towns.length||!positive(q.worldVersion)||!nat(q.processedMs))return null;
 try{
  const epoch=await readWorld63Epoch(db);if(!epoch||q.epochId&&q.epochId!==epoch.request_id||q.epochAt!==undefined&&q.epochAt!==epoch.world_ms||(await actorAt(db,q))?.ok!==1)return null;
  const exact={...q,epochId:epoch.request_id,epochAt:epoch.world_ms};
  const counts=await readFormalPopDurableCounts(db,exact,formalPopDurableAuthority);
  const range=await readGeneratedAdmissionCounts(db,exact,generatedAdmissionAuthority);
  if(range&&counts&&range.generatedStateMaterialized!==counts.generatedMaterialized)return null;
  const slots=await Promise.all([sourceSlot(db,exact,'base:1','政务受理',readers),sourceSlot(db,exact,'base:2','材料审核',readers)]);
  const after=await readWorld63Epoch(db);
  if(after?.request_id!==epoch.request_id||after.world_ms!==epoch.world_ms||(await actorAt(db,q))?.ok!==1)return null;
  return {city:q.city,worldVersion:q.worldVersion,processedMs:q.processedMs,source:'formal-municipal-bounded-role-read-v1',
   slots,verifiedAtWorkstation:slots.filter(s=>s.confirmedOnDuty===true).length,actualNpcOnDuty:null,
   national:{persistedMaterialized:counts?.materialized??null,persistedGenerated:counts?.generatedMaterialized??null,
    rangeAdmitted:range?.generatedRangeAdmitted??null,registeredEmployment:null,registeredAttendance:null},registeredIdentityDoesNotImplyEmployment:true,addedPopulation:0};
 }catch{return null}
}
