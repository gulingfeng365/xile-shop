// Server-only reads. No appointment, shift, consent, payroll or migration authority.
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {readFormalPopMember,formalPopDurableAuthority,generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {readFormalC38Bridge,readFormalPopIdentityBatch,verifyFormalPopIdentityBatchReceipt,formalPopIdentityBatchAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {projectC38HistoricalResident} from './world63-c38-lifecycle-view.mjs';

export const nationalEmploymentAuthority=Symbol('internal national employment read');
const flags={writes:0,actualEmploymentAdded:0,authorizesEmployment:false,authorizesAttendance:false,authorizesPay:false};
const no=code=>({ok:false,code,...flags});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=200;
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const validClock=q=>q&&nat(q.worldVersion)&&q.worldVersion>0&&nat(q.epochAt)&&nat(q.worldMs)&&q.worldMs>=q.epochAt;
const stamps=['epochId','epochAt','worldVersion','worldMs'];
const pins=['manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const role=['assignmentId','employerId','roleKey','sector'];
const active=c=>c?.lifeState==='active'&&nat(c.age)&&c.age>=18&&c.age<=130;
const job=j=>key(j?.assignmentId)&&key(j.employerId)&&key(j.roleKey)&&nat(j.sector)&&j.sector<12;
const person=(q,m)=>({epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,
 ordinal:m.ordinal,cid:m.registeredCid,generation:m.registeredGeneration,memberRevision:m.overlayRevision,populationReference:m.populationReference});

// A final SQLite statement pins every member revision and processed clock after
// async owner calls, including absence of an overlay for virtual residents.
const checkpointSQL=`WITH e AS (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1)
 SELECT 1 checked FROM society_world w CROSS JOIN e
 WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2
 AND json_extract(w.body,'$.now') BETWEEN ? AND ? AND e.request_id=? AND e.world_ms=?
 AND NOT EXISTS(SELECT 1 FROM json_each(?) r LEFT JOIN society_pop_members m
 ON m.epoch_id=e.request_id AND m.epoch_at=e.world_ms AND m.ordinal=json_extract(r.value,'$[0]')
 WHERE m.revision IS NOT json_extract(r.value,'$[1]') OR m.cid IS NOT json_extract(r.value,'$[2]')
 OR m.generation IS NOT json_extract(r.value,'$[3]') OR m.last_world_ms>?)`;
const checkpointArgs=(q,versions)=>[q.worldVersion,q.worldMs-300000,q.worldMs,q.epochId,q.epochAt,JSON.stringify(versions),q.worldMs];
async function checkpoint(db,q,versions){
 const x=await db.prepare(checkpointSQL).bind(...checkpointArgs(q,versions)).first();
 return x?.checked===1;
}
function coherent(m){
 const a=m.current.attendance,j=m.current.occupation;
 return (j===null||job(j))&&(a===null||job(j)&&a?.assignmentId===j.assignmentId&&key(a.siteId)&&key(a.proofReceipt)&&
  nat(a.revision)&&a.revision<=m.overlayRevision&&nat(a.worldMs)&&['on-duty','off-duty'].includes(a.duty));
}

// Also supports an existing legacy NPC if its real appointment is already
// recorded by the durable owner. Never map a civic slot index to a POP ordinal.
export async function readEmploymentForWorkday(db,input,authority){
 const q={...input};
 if(authority!==nationalEmploymentAuthority||!validClock(q)||!key(q.assignmentId))return no('workday-scope');
 try{
  const m=await readFormalPopMember(db,q,formalPopDurableAuthority);
  if(!m||!['generated-npc','legacy-npc'].includes(m.sourceKind)||!same(q,person(q,m),['cid','generation','memberRevision'])||
   !active(m.current)||!coherent(m)||m.current.occupation?.assignmentId!==q.assignmentId||
   !await checkpoint(db,q,[[q.ordinal,q.memberRevision,q.cid,q.generation]]))return no('workday-assignment-unverified');
  return {ok:true,...person(q,m),sourceKind:m.sourceKind,assignmentId:q.assignmentId,currentOccupation:m.current.occupation,attendance:m.current.attendance,...flags};
 }catch{return no('workday-source-unavailable')}
}

// Use the established signed identity reader. Detailed archive lookup is
// opt-in, for small drill-downs. Never expose PN, birth or household records.
export function nationalEmploymentReaders(env,readApplicantState,{includeHistory=false}={}){
 return {
  readIdentityBatch:q=>readFormalPopIdentityBatch(env,q,formalPopIdentityBatchAuthority),
  verifyIdentityBatch:(v,q)=>verifyFormalPopIdentityBatchReceipt(v,q,formalPopIdentityBatchAuthority),
  readApplicantState,
  readHistory:includeHistory?async(q,m)=>{
   const bound=await readFormalC38Bridge(env);
   if(!bound||bound.manifestId!==q.manifestId)return null;
   const s=await bound.bridge.readVerifiedManifestSummary(identityBridgeAuthority);
   const row=await bound.bridge.lookupHistoricalAllocation({formalOrdinal:m.ordinal},identityBridgeAuthority);
   if(!s||!row||s.epochId!==q.epochId||s.epochAt!==q.epochAt)return null;
   const v=projectC38HistoricalResident({...row,epochId:q.epochId,epochAt:q.epochAt},{...m,formalRangeAdmitted:true},s,q.worldMs);
   return v?.historicalOccupationBaseline??null;
  }:undefined
 };
}
function willing(p,s,age){
 return s?.source==='formal-npc-applicant-state-owner'&&s.committed===true&&key(s.receiptId)&&
  same(p,s,[...stamps,'ordinal','cid','generation','populationReference'])&&s.age===age&&
  s.memberRevision===p.memberRevision&&s.active===true&&s.currentOccupation===null&&
  s.available===true&&s.seekingEmployment===true&&nat(s.minimumPay)&&Array.isArray(s.preferredSectors)&&
  s.preferredSectors.length<=12&&new Set(s.preferredSectors).size===s.preferredSectors.length&&s.preferredSectors.every(n=>nat(n)&&n<12);
}
// Match the entry owner and vacancy adapter: a selected post is resumed
// by its own owner. Its shift ending does not release that decision. A
// review proposal is also exclusive across campaigns, by either ordinal
// or CID. It is neither an appointment nor a reason to alter an incumbent.
async function reservations(db,q,versions){
 const sql=`WITH verified AS (${checkpointSQL}), holds AS (
  SELECT ordinal,CASE WHEN shift_end>? THEN 1 ELSE 2 END priority
  FROM world63_formal_job_choice_receipts WHERE epoch_id=? AND epoch_at=?
   AND ordinal BETWEEN ? AND ? AND outcome='candidate-selected'
  UNION ALL SELECT d.ordinal,1 FROM world63_formal_entry_actor_decisions d WHERE d.epoch_id=? AND d.epoch_at=?
   AND d.ordinal BETWEEN ? AND ? AND NOT EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts c
    WHERE c.epoch_id=d.epoch_id AND c.epoch_at=d.epoch_at AND c.ordinal=d.ordinal AND c.cid=d.cid
     AND c.generation=d.generation AND c.post_receipt=d.post_receipt)
  UNION ALL SELECT m.ordinal,3 FROM society_pop_members m
   WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal BETWEEN ? AND ?
    AND (EXISTS(SELECT 1 FROM formal_employment_review_proposal p
      WHERE p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal)
     OR EXISTS(SELECT 1 FROM formal_employment_review_proposal p
      WHERE p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.cid=m.cid)))
  SELECT checked,ordinal,min(priority) priority FROM verified LEFT JOIN holds ON 1 GROUP BY checked,ordinal`;
 const args=[q.epochId,q.epochAt,q.firstOrdinal,q.firstOrdinal+q.count-1];
 try{
  const r=await db.prepare(sql).bind(...checkpointArgs(q,versions),q.worldMs,...args,...args,...args).all();
  if(r?.success===false||!Array.isArray(r?.results)||!r.results.length)return null;
  const statuses=[null,'selection-pending','selection-recovery-required','review-pending'];
  const held=new Map();
  for(const row of r.results){
   if(row.checked!==1)return null;
   if(row.ordinal===null&&row.priority===null)continue;
   if(!nat(row.ordinal)||!statuses[row.priority])return null;
   held.set(row.ordinal,statuses[row.priority]);
  }
  return held;
 }catch{return null}
}

export async function readNationalEmployment(db,input,deps,authority){
 const q={...input};
 if(authority!==nationalEmploymentAuthority||!db?.prepare||!validClock(q)||!nat(q.firstOrdinal)||!nat(q.count)||q.count<1||q.count>512||
  !pins.every(k=>hash(q[k])||(k==='appendTrancheId'&&q[k]===null))||
  typeof deps?.readIdentityBatch!=='function'||typeof deps?.verifyIdentityBatch!=='function')return no('employment-scope');
 const first=resolveGeneratedPopulation(q.firstOrdinal,q),last=resolveGeneratedPopulation(q.firstOrdinal+q.count-1,q);
 if(!first||first.baselineCity!==q.city||first.baselineDistrict!==q.originDistrict||last?.baselineDistrict!==q.originDistrict)return no('employment-district');
 try{
  const planned=Object.freeze({...q});
  const batch=await deps.readIdentityBatch(planned),proof=await deps.verifyIdentityBatch(batch,planned);
  if(batch?.ok!==true||batch.contract!=='formal-pop-identity-batch-v1'||batch.writes!==0||batch.actualEmploymentAdded!==0||
   !same(q,batch,['firstOrdinal','count','originDistrict'])||!same(q,batch.scope,['epochId','epochAt',...pins])||
   !validClock(batch.scope)||batch.scope.worldVersion<q.worldVersion||batch.scope.worldMs<q.worldMs||
   !Array.isArray(batch.rows)||batch.rows.length!==q.count||proof?.ok!==true||!hash(proof.batchReceipt)||proof.batchReceipt!==batch.batchReceipt)return no('employment-identity');
  q.worldVersion=batch.scope.worldVersion;q.worldMs=batch.scope.worldMs;
  const rows=[],workers=[],seekers=[],versions=[],available=[];
  for(const [i,r] of batch.rows.entries()){
   const ordinal=q.firstOrdinal+i,base=resolveGeneratedPopulation(ordinal,q);
   if(r.ordinal!==ordinal||r.generation!==1||typeof r.materialized!=='boolean'||!['first-batch-range-v1','append-only-tranche-v1'].includes(r.admissionSource)||
    r.registeredCid!==await generatedFormalCidProposal({...q,ordinal}))return no('employment-person');
   const m=r.materialized?await readFormalPopMember(db,{...q,ordinal},formalPopDurableAuthority):null;
   if(r.materialized?(!m||m.sourceKind!=='generated-npc'||m.registeredCid!==r.registeredCid||m.registeredGeneration!==1||!coherent(m)||
    (m.current.lifeState??'unknown')!==r.lifeState||(m.current.occupation===null?r.currentOccupation!==null:!same(m.current.occupation,r.currentOccupation,role))):
    r.currentOccupation!==null)return no('employment-overlay');
   versions.push([ordinal,m?.overlayRevision??null,m?.registeredCid??null,m?.registeredGeneration??null]);
   const historical=await deps.readHistory?.({...q},{...base,materialized:r.materialized,registeredCid:r.registeredCid,registeredGeneration:1});
   const row={ordinal,initialOccupation:base.initialOccupation,historicalOccupationBaseline:key(historical)?historical:null,
    currentOccupation:m?.current.occupation??null,attendance:m?.current.attendance??null,memberRevision:m?.overlayRevision??null,status:'unmaterialized'};
   rows.push(row);
   if(!m)continue;
   const age=r.adultQualification,eligible=active(m.current)&&age?.source==='verified-c38-current-birth'&&age.adult===true&&age.worldMs===q.worldMs;
   const p=person(q,m);
   if(row.currentOccupation){
    row.status='already-employed';
    if(eligible)workers.push({...p,assignmentId:row.currentOccupation.assignmentId});
   }else if(!eligible)row.status='life-or-age-unverified';
   else{
    row.status='intent-unverified';
    if(typeof deps.readApplicantState==='function'&&willing(p,await deps.readApplicantState({...p}),m.current.age))available.push({p,row});
   }
  }
  const held=available.length?await reservations(db,q,versions):null;
  // Missing selection/review tables preclude new applications. An existing
  // worker can still be read against the durable membership checkpoint.
  if(!held&&!await checkpoint(db,q,versions))return no('employment-snapshot-changed');
  for(const {p,row} of available){
   if(!held)row.status='selection-unverified';
   else if(held.has(p.ordinal))row.status=held.get(p.ordinal);
   else{row.status='seeking';seekers.push(p)}
  }
  return {ok:true,scope:batch.scope,batchReceipt:proof.batchReceipt,rows,workers,seekers,...flags};
 }catch{return no('employment-unavailable')}
}
