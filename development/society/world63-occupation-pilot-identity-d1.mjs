// Synthetic non-player identity admission for a positively marked independent
// pilot D1. Do not import this into a formal identity/account-write route.
// Map provenance is independently rechecked; civil/age/qualification evidence
// comes from a server-owned, approved synthetic register, never a caller claim.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {byCity} from '../../site/city2d-employment.js';
export const approvedPilotIdentityBootstrap=Symbol('approved-isolated-pop-identity-proof-bootstrap');
const scope='world63-pop-pilot-local-identity-d1-v1';
const nat=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const slug=(s,max=80)=>typeof s==='string'&&s.length>0&&s.length<=max&&/^[A-Za-z0-9_.:-]+$/.test(s);
const localKey=s=>typeof s==='string'&&s.length<=30&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(s);
const scopeValid=c=>slug(c?.pilotId,32)&&slug(c?.epoch,48)&&!c.pilotId.includes(':')&&!c.epoch.includes(':')&&c.epoch.startsWith('synthetic.');
const fail=code=>({ok:false,code});
const districtExists=(city,districtId)=>typeof districtId==='string'&&byCity[city]?.some(r=>r.id===districtId);
const initialStatuses=['unemployed','employed','retired','otherInactive'];
const marker=`EXISTS(SELECT 1 FROM pop_pilot_meta m WHERE m.pilot_id=?1 AND m.epoch=?2
 AND m.mode='isolated-nonplayer-v1' AND (SELECT count(*) FROM pop_pilot_meta)=1)
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))`;
const proofReadSQL=`SELECT p.* FROM pop_pilot_identity_proofs p WHERE ${marker}
 AND p.pilot_id=?1 AND p.epoch=?2 AND p.local_id=?3`;
const recordReadSQL=`SELECT r.* FROM pop_pilot_identity_attested r WHERE ${marker} AND r.pilot_id=?1 AND r.epoch=?2 AND r.local_id=?3`;
const receiptReadSQL=`SELECT r.* FROM pop_pilot_identity_receipts r WHERE ${marker}
 AND r.pilot_id=?1 AND r.epoch=?2 AND r.request_id=?3`;
const proofInsertSQL=`INSERT INTO pop_pilot_identity_proofs
 (pilot_id,epoch,local_id,proof_id,proof_revision,actor_index,generation,city,district_id,home_plot_id,origin_district_id,qualification_json,employment_status,source)
 SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,'synthetic-independent-civil-register'
 WHERE ${marker} ON CONFLICT DO NOTHING`;
const recordInsertSQL=`INSERT INTO pop_pilot_identity_records
 (pilot_id,epoch,local_id,cid,generation,revision,actor_index,city,district_id,home_plot_id,origin_district_id,
 proof_id,proof_revision,qualification_json,employment_status,active,formal,created_request)
 SELECT p.pilot_id,p.epoch,p.local_id,?4,p.generation,1,p.actor_index,p.city,p.district_id,p.home_plot_id,p.origin_district_id,
 p.proof_id,p.proof_revision,p.qualification_json,p.employment_status,1,0,?5
 FROM pop_pilot_identity_proofs p
 WHERE ${marker} AND p.pilot_id=?1 AND p.epoch=?2 AND p.local_id=?3 AND p.proof_id=?6 AND p.proof_revision=?7
 AND p.generation=?8 AND p.actor_index=?9 AND p.city=?10 AND p.district_id=?11 AND p.home_plot_id=?12
 AND p.origin_district_id IS ?13 AND p.qualification_json=?14 AND p.employment_status=?15 AND ?16=0
 AND NOT EXISTS(SELECT 1 FROM pop_pilot_identity_receipts t WHERE t.pilot_id=?1 AND t.epoch=?2 AND t.request_id=?5)
 ON CONFLICT DO NOTHING`;
const receiptInsertSQL=`INSERT INTO pop_pilot_identity_receipts
 (pilot_id,epoch,request_id,local_id,cid,expected_revision,result_revision,proof_id,proof_revision)
 SELECT r.pilot_id,r.epoch,?5,r.local_id,r.cid,0,r.revision,r.proof_id,r.proof_revision
 FROM pop_pilot_identity_attested r
 WHERE ${marker} AND r.pilot_id=?1 AND r.epoch=?2 AND r.local_id=?3 AND r.cid=?4
 AND r.created_request=?5 AND r.proof_id=?6 AND r.proof_revision=?7 AND r.revision=1
 ON CONFLICT DO NOTHING`;
const select=async (db,sql,args)=>{
 const res=await db.prepare(sql).bind(...args).all();
 return Array.isArray(res?.results)?res.results:[];
};
const single=async(db,sql,args)=>{
 const rows=await select(db,sql,args);return rows.length===1?rows[0]:null;
};
const keyArgs=(c,localId)=>[c.pilotId,c.epoch,localId];
function qualifications(p){
 if(!nat(p?.age,18,120)||!nat(p.education,0,20)||!nat(p.experience)||
 !nat(p.minWage)||!Array.isArray(p.certificates)||p.certificates.length>32||
 p.certificates.some(s=>typeof s!=='string'||!s.trim()||s.length>160)||
 new Set(p.certificates).size!==p.certificates.length||!Array.isArray(p.preferences)||p.preferences.length!==12||
 p.preferences.some(v=>!Number.isSafeInteger(v)||Math.abs(v)>10000))return null;
 return {age:p.age,education:p.education,experience:p.experience,minWage:p.minWage,certificates:[...p.certificates],preferences:[...p.preferences]};
}
function validProof(p){
 if(p?.source!=='synthetic-independent-civil-register'||!localKey(p.localId)||!slug(p.proofId)||
 !nat(p.proofRevision,1)||!nat(p.actorIndex,3780)||!nat(p.generation,1)||!nat(p.city,0,62)||
 !districtExists(p.city,p.districtId)||typeof p.homePlotId!=='string'||p.homePlotId.length>128||
 !initialStatuses.includes(p.employmentStatus)||!qualifications(p))return null;
 if(p.originDistrictId!==null&&p.originDistrictId!==undefined&&
  (typeof p.originDistrictId!=='string'||!byCity.some(rows=>rows.some(r=>r.id===p.originDistrictId))))return null;
 const map=readLocalResidentEvidence({city:p.city,localId:p.localId});
 if(!map.ok||map.mapIdentity.student!==false||map.home.plotId!==p.homePlotId)return null;
 return {map,qualification:qualifications(p)};
}
function fromProof(r){
 try{
  const q=qualifications(JSON.parse(r.qualification_json));
  if(!q||JSON.stringify(q)!==r.qualification_json)return null;
  return {source:r.source??'synthetic-independent-civil-register',localId:r.local_id,
   proofId:r.proof_id,proofRevision:r.proof_revision,actorIndex:r.actor_index,generation:r.generation,
   city:r.city,districtId:r.district_id,homePlotId:r.home_plot_id,originDistrictId:r.origin_district_id,
   employmentStatus:r.employment_status,...q};
 }catch{return null}
}
function cidFor(c,p){
 const cid='npc-pilot:'+c.pilotId+':'+c.epoch+':'+p.localId+':g'+p.generation;
 return slug(cid,128)?cid:null;
}
function exactProof(r,p,q){
 return r?.proof_id===p.proofId&&r.proof_revision===p.proofRevision&&r.actor_index===p.actorIndex&&r.generation===p.generation&&
 r.city===p.city&&r.district_id===p.districtId&&r.home_plot_id===p.homePlotId&&r.origin_district_id===(p.originDistrictId??null)&&
 r.qualification_json===JSON.stringify(q)&&r.employment_status===p.employmentStatus&&r.source==='synthetic-independent-civil-register';
}
// This is a privileged internal-bootstrap-only function. Never expose it as a
// browser command, accept arbitrary source assertions in admission, or create
// marker rows. Same proof receipt is idempotent; changes/conflicts fail closed.
export async function registerApprovedPilotLocalProof(db,c,p,authority){
 if(authority!==approvedPilotIdentityBootstrap||!scopeValid(c))return fail('bootstrap-not-authorized');
 const evidence=validProof(p);if(!evidence||!cidFor(c,p))return fail('invalid-approved-proof');
 try{
  const args=[...keyArgs(c,p.localId),p.proofId,p.proofRevision,p.actorIndex,p.generation,p.city,p.districtId,p.homePlotId,
   p.originDistrictId??null,JSON.stringify(evidence.qualification),p.employmentStatus];
  const result=await db.prepare(proofInsertSQL).bind(...args).run();
  if(result?.success===false)return fail('pilot-store-unavailable');
  const r=await single(db,proofReadSQL,keyArgs(c,p.localId));
  if(!exactProof(r,p,evidence.qualification))return fail('proof-conflict-or-marker-unavailable');
  return {ok:true,scope,synthetic:true,formal:false,localId:p.localId,proofId:p.proofId,proofRevision:p.proofRevision,
   replay:result?.meta?.changes===0};
 }catch{return fail('pilot-store-unavailable')}
}
function output(c,r){
 const p=fromProof(r),evidence=p&&validProof(p);
 if(!evidence||cidFor(c,p)!==r.cid||r.pilot_id!==c.pilotId||r.epoch!==c.epoch||r.local_id!==c.localId||!nat(r.revision,1)||r.active!==1||r.formal!==0)return fail('identity-evidence-unverified');
 return {ok:true,scope,synthetic:true,formal:false,principalKind:'npc',pilotId:c.pilotId,epoch:c.epoch,epochId:c.epoch,
  localId:p.localId,id:p.localId,actorIndex:p.actorIndex,index:p.actorIndex,cid:r.cid,generation:p.generation,revision:r.revision,identityRevision:r.revision,
  city:p.city,districtId:p.districtId,homePlotId:p.homePlotId,originDistrictId:p.originDistrictId,proofId:p.proofId,proofRevision:p.proofRevision,
  ...evidence.qualification,employmentStatus:p.employmentStatus,mapIdentity:evidence.map.mapIdentity,
  proofScope:'approved-synthetic-civil-register-and-existing-map',civilVerifiedForPilot:true,assignmentVerified:false,
  dispatchEligible:false,blocked:p.employmentStatus==='unemployed'?[]:['not-seeking'],addedPopulation:0};
}
export async function readPilotLocalIdentity(db,c={}){
 if(!scopeValid(c)||!localKey(c.localId))return fail('invalid-scope');
 try{
  const r=await single(db,recordReadSQL,keyArgs(c,c.localId));
  return r?output(c,r):fail('identity-unavailable');
 }catch{return fail('pilot-store-unavailable')}
}
export async function activatePilotLocalIdentity(db,c={}){
 if(!scopeValid(c)||!localKey(c.localId)||!slug(c.requestId)||c.expectedRevision!==0||
  !slug(c.proofId)||!nat(c.proofRevision,1))return fail('invalid-scope');
 try{
  const key=keyArgs(c,c.localId),proof=await single(db,proofReadSQL,key);
  if(!proof||proof.proof_id!==c.proofId||proof.proof_revision!==c.proofRevision)return fail('proof-unavailable-or-stale');
  const p=fromProof(proof),evidence=p&&validProof(p),cid=p&&cidFor(c,p);
  if(!evidence||!cid||!exactProof(proof,p,evidence.qualification))return fail('invalid-approved-proof');
  const args=[...key,cid,c.requestId,c.proofId,c.proofRevision];
  const reuse=await single(db,receiptReadSQL,[c.pilotId,c.epoch,c.requestId]);
  if(reuse){
   if(reuse.local_id!==c.localId||reuse.cid!==cid||reuse.proof_id!==c.proofId||reuse.proof_revision!==c.proofRevision||
      reuse.expected_revision!==0||reuse.result_revision!==1)return fail('request-conflict');
   const record=await readPilotLocalIdentity(db,c);return record.ok&&record.cid===cid&&record.revision===1?
    {ok:true,scope,replay:true,record}:fail('identity-unavailable');
  }
  // One D1 batch is one atomic SQLite transaction. Every source field is
  // compared again INSIDE the CAS; no stale proof or moved household can win.
  const results=await db.batch([
   db.prepare(recordInsertSQL).bind(...args,p.generation,p.actorIndex,p.city,p.districtId,p.homePlotId,p.originDistrictId??null,
    proof.qualification_json,p.employmentStatus,0),
   db.prepare(receiptInsertSQL).bind(...args)
  ]);
  if(!Array.isArray(results)||results.length!==2||results.some(r=>r?.success===false))return fail('pilot-store-unavailable');
  const receipt=await single(db,receiptReadSQL,[c.pilotId,c.epoch,c.requestId]);
  if(!receipt||receipt.local_id!==c.localId||receipt.cid!==cid||receipt.proof_id!==c.proofId||
   receipt.proof_revision!==c.proofRevision||receipt.expected_revision!==0||receipt.result_revision!==1)return fail('identity-conflict-or-proof-changed');
  const record=await readPilotLocalIdentity(db,c);
  if(!record.ok||record.cid!==cid||record.revision!==1)return fail('identity-unavailable');
  return {ok:true,scope,replay:results[0]?.meta?.changes===0,record};
 }catch{return fail('pilot-store-unavailable')}
}
